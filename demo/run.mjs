import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createPlanner,physicalGroups,assertOutgoing} from '../src/planner.mjs';
import {AttemptLedger} from '../src/attempt-ledger.mjs';
import {sha} from '../src/pronunciation.mjs';
import {describeQA} from '../src/review.mjs';
import {registry,requestFor} from './fixtures.mjs';

const planner=createPlanner(registry);
const plans=await Promise.all([0,1,2,3,4].map(i=>planner.plan(requestFor(i))));
const groups=physicalGroups(plans),first=plans[0];
const descriptor=first.expected_request;
const proof=assertOutgoing(first,descriptor);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'speech-qa-demo-'));
try{
  const ledger=new AttemptLedger(dir),before={complete:true,items:[]};
  const id=ledger.claim(descriptor,{creditLimit:50,historyBefore:before});
  ledger.terminal(id,{outcome:'UNKNOWN_TRANSPORT'});
  let duplicateBlocked=false;
  try{ledger.claim(descriptor,{creditLimit:50,historyBefore:before});}catch(e){duplicateBlocked=e.message==='HOLD_ONCE_ALREADY_CONSUMED_NO_RETRY';}
  // Dummy bytes exercise the integrity contract. They are NOT an audio file.
  const fixtureBytes=Buffer.from('synthetic-provider-artifact');
  const after={complete:true,items:[{request_sha256:id,voice_id:descriptor.voice_id,provider_request_id:'demo-request',history_item_id:'demo-history',audio_sha256:sha(fixtureBytes),counter_from:0,counter_to:12}]};
  const closure=ledger.reconcile(id,{historyBefore:before,historyAfter:after,audio:fixtureBytes});
  const report={mode:'offline_fixture_only',source_rows:plans.length,admitted_actor_rows:plans.filter(p=>p.status==='PREPARED_TEXT_AND_SPEAKER').length,physical_groups:groups,holds:plans.filter(p=>p.holds.length).map(p=>({actor:p.speaker.actor_id,codes:p.holds.map(h=>h.code)})),outgoing_proof:proof,duplicate_blocked:duplicateBlocked,history_recovery:closure,qa:describeQA(first.pronunciation.output,'Все дома готовы.'),actual_provider_calls:0,actual_credits:0};
  console.log(JSON.stringify(report,null,2));
}finally{fs.rmSync(dir,{recursive:true,force:true});}
