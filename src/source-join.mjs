// Exact source/actor/INFO binding extracted from the outgoing guard.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const need=(x,r)=>{if(!x)throw Error(r)};
const read=p=>{const bytes=readFileSync(p.path);need(sha(bytes)===p.sha256,'HOLD_SOURCE_PIN_CHANGED');return JSON.parse(bytes)};
export function validateSourceJoin(row){
 const sourceDoc=read(row.source_evidence),sj=row.source_join;need(sj&&typeof sj.pointer==='string'&&(sj.pointer===''||sj.pointer.startsWith('/')),'HOLD_SOURCE_JOIN_REQUIRED');let node=sourceDoc;for(const part of sj.pointer.split('/').slice(1))node=node?.[part.replaceAll('~1','/').replaceAll('~0','~')];
 if(sj.kind==='CANONICAL_COLLECTOR_INFO_KEYS'){
  need(sj.text_field==='canonical_text'&&sj.actor_field==='actor_id'&&sj.info_keys_field==='source_INFO_keys'&&sj.raw_infos_field==='source_INFOs','HOLD_CANONICAL_COLLECTOR_JOIN_FIELDS');
  need(node&&node.canonical_text===row.source_text&&node.actor_id===row.actor_id&&typeof node.actor_id==='string'&&node.actor_id.length>0,'HOLD_ACTUAL_SOURCE_ACTOR_TEXT');
  const key=sj.info_key;need(Array.isArray(key)&&key.length===3&&Number.isInteger(key[0])&&typeof key[1]==='string'&&typeof key[2]==='string'&&key[2]===String(row.info_id),'HOLD_SOURCE_INFO_KEY');
  need(Array.isArray(node.source_INFO_keys)&&node.source_INFO_keys.filter(k=>same(k,key)).length===1,'HOLD_SOURCE_INFO_TUPLE');
  need(Array.isArray(node.source_INFOs),'HOLD_RAW_INFO_ARRAY');const infos=node.source_INFOs.filter(i=>same([i.type,i.topic,i.info_id],key));need(infos.length===1&&typeof infos[0].text==='string'&&infos[0].text.length>0&&typeof infos[0].actor==='string'&&(!infos[0].actor||infos[0].actor===row.actor_id)&&infos[0].deleted===false,'HOLD_SAME_ROW_RAW_INFO');
  return{kind:sj.kind,actor_id:node.actor_id,info_key:key,raw_text:infos[0].text,source_text:node.canonical_text};
 }
 need(!sj.kind||sj.kind==='SCALAR_SOURCE_ROW','HOLD_SOURCE_JOIN_KIND');need(['text','canonical_text','source_text','original_plaintext'].includes(sj.text_field)&&['actor','actor_id'].includes(sj.actor_field)&&['info_id','id'].includes(sj.info_field),'HOLD_SOURCE_JOIN_REQUIRED');need(node&&node[sj.text_field]===row.source_text&&node[sj.actor_field]===row.actor_id&&String(node[sj.info_field])===String(row.info_id),'HOLD_ACTUAL_SOURCE_ACTOR_INFO_TEXT');return{kind:'SCALAR_SOURCE_ROW'};
}
