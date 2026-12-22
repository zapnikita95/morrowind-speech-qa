import {sha} from './pronunciation.mjs';

/** A whole-source review cannot be inherited by a different exact audio. */
export function exactWholeAcceptance(record,decision,audio){
  return Boolean(record?.scope==='WHOLE_SOURCE'&&!record.holds?.length&&record.audio_sha256===sha(audio)&&decision?.verdict==='accepted'&&decision.scope==='EXACT_AUDIO_ONLY'&&decision.audio_sha256===record.audio_sha256&&decision.request_sha256===record.request_sha256);
}

/** Keep history of all versions, only show the current whole replacement in
 * the ordinary review queue, and never conflate actor bindings with bytes. */
export function readyQueue(records){
  const whole=new Set(records.filter(r=>r.scope==='WHOLE_SOURCE'&&r.status==='READY'&&!r.holds?.length).map(r=>JSON.stringify([r.parent_id,r.actor_id,r.voice_id,r.source_sha256])));
  return records.filter(r=>r.status==='READY'&&!r.holds?.length&&(r.scope!=='EXCERPT'||!whole.has(JSON.stringify([r.parent_id,r.actor_id,r.voice_id,r.source_sha256]))));
}

/** Repair only the indicated sentence ranges. A fragment stays an excerpt
 * until boundary and whole-source verification; this does not splice audio. */
export function repairRanges(sentences,defectIndices){
  const ordered=[...new Set(defectIndices)].sort((a,b)=>a-b);
  const ranges=[];
  for(const i of ordered){
    if(!Number.isInteger(i)||i<0||i>=sentences.length)throw Error('HOLD_INVALID_SENTENCE_INDEX');
    const last=ranges.at(-1);
    if(last&&last.end===i-1){last.end=i;last.text+=' '+sentences[i];}
    else ranges.push({start:i,end:i,text:sentences[i],scope:'EXCERPT',required_checks:['source span','word boundaries','acoustic seam','whole recording']});
  }
  return ranges;
}

// Orthographic ASR and energy/duration are descriptive only. Normalizing ё
// here is deliberately insufficient to prove that the vowel was spoken.
const lex=s=>String(s).normalize('NFC').replaceAll('\u0301','').toLowerCase().replaceAll('ё','е').match(/[а-яa-z0-9]+/gu)?.join(' ')??'';
export function describeQA(expected,transcript,wordRegions=[]){
  const lexicalMatch=lex(expected)===lex(transcript);
  const usable=wordRegions.length===3&&wordRegions.every(w=>Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>w.start)&&lex(wordRegions[1].word)==='еще';
  const duration=usable?wordRegions.map(w=>w.end-w.start):null;
  return {lexical_match:lexicalMatch,particle_duration:duration?.[1]??null,particle_shorter_than_neighbors:duration?duration[1]<Math.min(duration[0],duration[2]):null,semantic_focus_verified:false,acoustic_quality_accepted:false,attention:!lexicalMatch?'LEXICAL_REVIEW':usable?'LISTEN_FOR_FOCUS':'NO_RELIABLE_WORD_ALIGNMENT'};
}
