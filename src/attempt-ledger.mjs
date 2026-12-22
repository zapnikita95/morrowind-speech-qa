import fs from 'node:fs';
import path from 'node:path';
import {sha} from './pronunciation.mjs';
import {digest} from './planner.mjs';

const need=(ok,code)=>{if(!ok)throw Error(code)};
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const once=(p,value)=>fs.writeFileSync(p,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const timestamp=()=>new Date().toISOString();

/** Durable local once-claim and read-only reconciliation, adapted from the
 *  immutable paid attempt + receipt/history join operation. The caller must
 *  supply real provider evidence in an integration; the demo uses fixtures. */
export class AttemptLedger {
  constructor(directory){this.directory=directory;fs.mkdirSync(directory,{recursive:true});}
  paths(id){need(validHash(id),'HOLD_INVALID_REQUEST_IDENTITY');return {claim:path.join(this.directory,id+'.claim.json'),terminal:path.join(this.directory,id+'.terminal.json'),closure:path.join(this.directory,id+'.closure.json')};}
  state(id){const p=this.paths(id);if(fs.existsSync(p.closure))return read(p.closure);if(fs.existsSync(p.terminal))return read(p.terminal);if(fs.existsSync(p.claim))return {...read(p.claim),status:'CLAIMED_UNRESOLVED_NO_RETRY'};return {status:'UNSTARTED'};}
  claim(descriptor,{creditLimit,historyBefore}){
    need(Number.isFinite(creditLimit)&&creditLimit>0,'HOLD_CREDIT_BOUND');
    need(historyBefore?.complete===true&&Array.isArray(historyBefore.items),'HOLD_HISTORY_INCOMPLETE');
    need(typeof descriptor.voice_id==='string'&&descriptor.voice_id&&validHash(descriptor.render_identity),'HOLD_DESCRIPTOR_IDENTITY');
    const request_sha256=digest(descriptor),p=this.paths(request_sha256);
    need(!historyBefore.items.some(x=>x.request_sha256===request_sha256),'HOLD_ALREADY_IN_PROVIDER_HISTORY');
    try{once(p.claim,{request_sha256,descriptor,credit_limit:creditLimit,history_before_sha256:digest(historyBefore),at:timestamp(),status:'CLAIMED'});}catch(e){if(e.code==='EEXIST')throw Error('HOLD_ONCE_ALREADY_CONSUMED_NO_RETRY');throw e;}
    return request_sha256;
  }
  terminal(id,{outcome,provider_request_id=null}){
    const p=this.paths(id);need(fs.existsSync(p.claim),'HOLD_NO_CLAIM');
    need(['RESPONSE_RECEIVED','UNKNOWN_TRANSPORT'].includes(outcome),'HOLD_INVALID_TERMINAL');
    once(p.terminal,{request_sha256:id,status:outcome,provider_request_id,at:timestamp()});
    return this.state(id);
  }
  reconcile(id,{historyBefore,historyAfter,audio}){
    const p=this.paths(id),claim=read(p.claim),terminal=read(p.terminal);
    need(digest(historyBefore)===claim.history_before_sha256&&historyBefore.complete===true&&historyAfter?.complete===true,'HOLD_HISTORY_SNAPSHOT');
    const matches=historyAfter.items.filter(r=>r.request_sha256===id&&r.voice_id===claim.descriptor.voice_id&&(!terminal.provider_request_id||r.provider_request_id===terminal.provider_request_id));
    need(matches.length===1,'HOLD_UNIQUE_PROVIDER_HISTORY');
    const h=matches[0];
    need(typeof h.history_item_id==='string'&&typeof h.provider_request_id==='string'&&!historyBefore.items.some(r=>r.history_item_id===h.history_item_id||r.provider_request_id===h.provider_request_id),'HOLD_HISTORY_NOT_NEW');
    const cost=h.counter_to-h.counter_from;
    need(Number.isFinite(cost)&&cost>=0&&cost<=claim.credit_limit,'HOLD_PROVIDER_CREDIT_BOUND');
    need(Buffer.isBuffer(audio)&&audio.length>0&&sha(audio)===h.audio_sha256,'HOLD_AUDIO_HASH');
    const closure={status:'CONFIRMED_PROVIDER_AUDIO_HISTORY_JOINED',request_sha256:id,provider_request_id:h.provider_request_id,history_item_id:h.history_item_id,audio_sha256:h.audio_sha256,reported_credits:cost,quality_accepted:false,at:timestamp()};
    once(p.closure,closure);return closure;
  }
}
