// Tokenization, acute validation and inverse edit ledger from the source compiler.
import {createHash} from 'node:crypto';
const AC='\u0301',V='аеёиоуыэюя';
export const sha=s=>createHash('sha256').update(s).digest('hex');
export const strip=s=>s.replaceAll(AC,'');
export const tokens=s=>[...s.matchAll(/[А-Яа-яЁё\u0301]+/gu)];
function position(s){let p=[],j=0;for(const c of s){if(c===AC){if(!j||!V.includes(strip(s)[j-1]?.toLowerCase()))throw Error('INVALID_ACUTE');p.push(j-1)}else j++}if(p.length>1)throw Error('MULTIPLE_STRESS');return p[0]??null}
function marked(word,p){return p===null?word:word.slice(0,p+1)+AC+word.slice(p+1)}
export function plusToAcute(raw){return raw.replace(/\+([аеёиоуыэюяАЕЁИОУЫЭЮЯ])/gu,'$1'+AC)}
export function restore(record){let out='',end=0,delta=0;for(const e of record.ledger){const at=e.source_start_utf16+delta;out+=record.output.slice(end,at)+e.before;end=at+e.after.length;delta+=e.after.length-e.before.length;}out+=record.output.slice(end);if(sha(out)!==record.source_sha256)throw Error('RESTORE_HASH_MISMATCH');return out;}
export {AC,V,position,marked};
