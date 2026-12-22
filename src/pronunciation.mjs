import {sha,strip,tokens,position,marked,plusToAcute,restore} from './stress-core.mjs';

const vowels=/[аеёиоуыэюя]/giu;
const equivalentYo=(before,after)=>before.length===after.length&&[...before].every((c,i)=>c===after[i]||((c==='е'&&after[i]==='ё')||(c==='Е'&&after[i]==='Ё')||(c==='ё'&&after[i]==='е')||(c==='Ё'&&after[i]==='Е')));

/** Portable reviewed-context adapter over the active compiler's token primitives.
 *  All proposed lexical decisions are source-hash and occurrence bound. */
export function compileReviewed(source,annotation){
  if(typeof source!=='string'||!source.trim()||/[<>]|\[.*\]/u.test(source))throw Error('HOLD_INVALID_SOURCE_TEXT');
  if(!annotation||annotation.source_sha256!==sha(source))throw Error('HOLD_ANNOTATION_SOURCE_MISMATCH');
  const words=tokens(source), decisions=new Map();
  for(const d of annotation.decisions??[]){
    if(!Number.isInteger(d.index)||d.index<0||d.index>=words.length||decisions.has(d.index)||d.before!==words[d.index][0]||d.reviewed!==true||typeof d.authority!=='string'||!d.authority.trim())throw Error('HOLD_INVALID_OCCURRENCE_DECISION');
    decisions.set(d.index,d);
  }
  let output='',end=0;const ledger=[],rows=[],review_required=[];
  for(let i=0;i<words.length;i++){
    const m=words[i],word=m[0],base=strip(word),d=decisions.get(i);
    let spoken=word,authority='source',hold=null;
    if(d){
      if(typeof d.marked!=='string')throw Error('HOLD_INVALID_MARKED_TOKEN');
      spoken=plusToAcute(d.marked);const after=strip(spoken);
      if(after!==base&&!(d.allow_yo===true&&equivalentYo(base,after)))throw Error('HOLD_UNREVIEWED_SOURCE_REWRITE');
      if(!/^[А-Яа-яЁё\u0301]+$/u.test(spoken))throw Error('HOLD_INVALID_MARKED_TOKEN');
      authority=d.authority;
      if(position(spoken)===null&&!/[ёЁ]/u.test(spoken)&&(after.match(vowels)||[]).length>1&&d.unstressed!==true)hold='HOLD_UNRESOLVED_STRESS';
    }else if(position(word)===null&&!/[ёЁ]/u.test(word)&&(base.match(vowels)||[]).length>1){
      hold='HOLD_UNREVIEWED_MULTISYLLABLE';
    }
    // The pair is homographic even when it contains only one vowel.
    if(/^все$/iu.test(base)&&!d)hold='HOLD_E_YO_CONTEXT';
    output+=source.slice(end,m.index)+spoken;end=m.index+word.length;
    if(spoken!==word)ledger.push({source_start_utf16:m.index,source_end_utf16:end,before:word,after:spoken,authority});
    const row={index:i,source:word,output:spoken,authority,stress_letter_index_utf16:position(spoken),hold};rows.push(row);
    if(hold)review_required.push(row);
  }
  output+=source.slice(end);
  const result={status:review_required.length?'HOLD_NEEDS_EVIDENCE':'TEXT_COMPILED',source,output,ledger,rows,review_required,source_sha256:sha(source),output_sha256:sha(output),quality_accepted:false};
  if(restore(result)!==source)throw Error('HOLD_INVERSE_LEDGER');
  return result;
}
export {restore,sha};
