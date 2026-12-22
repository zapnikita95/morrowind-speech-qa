import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPlanner,physicalGroups,assertOutgoing,digest} from '../src/planner.mjs';
import {compileReviewed,restore,sha} from '../src/pronunciation.mjs';
import {assessQuestionFocus} from '../src/focus.mjs';
import {AttemptLedger} from '../src/attempt-ledger.mjs';
import {exactWholeAcceptance,readyQueue,repairRanges,describeQA} from '../src/review.mjs';
import {createPlanServer} from '../src/plan-server.mjs';
import {registry,requestFor} from '../demo/fixtures.mjs';

const planner=createPlanner(registry);
const review=(source,decisions)=>({source_sha256:sha(source),decisions:decisions.map(d=>({...d,reviewed:true,authority:'fixture'}))});
const temp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'speech-qa-test-'));

test('contextual stress, ё and punctuation are reversible',()=>{
  const source='Все дома готовы. Всё хорошо!';
  const result=compileReviewed(source,review(source,[{index:0,before:'Все',marked:'Все'},{index:1,before:'дома',marked:'дома́'},{index:2,before:'готовы',marked:'гото́вы'},{index:4,before:'хорошо',marked:'хорошо́'}]));
  assert.equal(result.output,'Все дома́ гото́вы. Всё хорошо́!');assert.equal(restore(result),source);assert.equal(result.review_required.length,0);
  const yo=compileReviewed('Все готово.',review('Все готово.',[{index:0,before:'Все',marked:'Всё',allow_yo:true},{index:1,before:'готово',marked:'гото́во'}]));
  assert.equal(yo.output,'Всё гото́во.');assert.equal(restore(yo),'Все готово.');
});
test('rejects spelling mutation, unreviewed yo, duplicate and invalid stress decisions',()=>{
  for(const d of [{marked:'Дымы'},{marked:'Дёма'},{marked:'Д́ома'},{marked:'До́ма́'}]){
    assert.throws(()=>compileReviewed('Дома',review('Дома',[{index:0,before:'Дома',...d}])));
  }
  assert.throws(()=>compileReviewed('Дома',review('Дома',[{index:0,before:'Дома',marked:'До́ма'},{index:0,before:'Дома',marked:'Дома́'}])),/OCCURRENCE/);
  assert.throws(()=>compileReviewed('Дома',{source_sha256:sha('Иное')}),/SOURCE_MISMATCH/);
  assert.equal(compileReviewed('Все дома.',review('Все дома.',[])).review_required.length,2);
});
test('source joins and exact voice identity determine deduplicated physical groups',async()=>{
  const plans=await Promise.all([0,1,2,3,4].map(i=>planner.plan(requestFor(i))));
  assert.deepEqual(plans.map(p=>p.status),['PREPARED_TEXT_AND_SPEAKER','PREPARED_TEXT_AND_SPEAKER','PREPARED_TEXT_AND_SPEAKER','HOLD_NEEDS_EVIDENCE','HOLD_NEEDS_EVIDENCE']);
  assert.equal(plans[0].render_identity,plans[1].render_identity);assert.notEqual(plans[0].render_identity,plans[2].render_identity);
  assert.deepEqual(physicalGroups(plans).map(g=>g.actors),[['guard-north','guard-south'],['scribe']]);
  assert.equal(plans[4].speaker.status,'HOLD_UNBOUND_NATIVE_FAMILY');assert.ok(plans.every(p=>!p.dispatch.allowed));
  const wrong=requestFor(0);wrong.source_binding.info_id='other';assert.equal((await planner.plan(wrong)).holds[0].reason,'HOLD_ACTUAL_SOURCE_ACTOR_INFO_TEXT');
  const pathAttack=requestFor(0);pathAttack.source_binding.source_evidence={path:'unregistered.json',sha256:'0'.repeat(64)};assert.equal((await planner.plan(pathAttack)).holds[0].reason,'HOLD_UNREGISTERED_SOURCE');
});
test('source pin and actor/rank-type metadata conflict fail closed',async()=>{
  const wrongSex=requestFor(0);wrongSex.speaker.sex=1;assert.equal((await planner.plan(wrongSex)).speaker.status,'HOLD_SPEAKER_METADATA_CONFLICT');
  const wrongFamily=requestFor(0);wrongFamily.speaker.native_family='human/f';assert.equal((await planner.plan(wrongFamily)).speaker.status,'HOLD_NATIVE_FAMILY_SEX_CONFLICT');
  const badRef=requestFor(0);badRef.speaker.native_reference_sha256='bad';assert.equal((await planner.plan(badRef)).speaker.status,'HOLD_INVALID_NATIVE_REFERENCE');
});
test('prosody: surprise, additive, ambiguous and analogous constructions differ',()=>{
  assert.equal(assessQuestionFocus('Какие ещё письма?',{speech_act:'surprise'}).status,'HOLD_PHRASE_FOCUS_GUIDE_REQUIRED');
  assert.equal(assessQuestionFocus('Какие ещё письма?',{speech_act:'additional',preceding_text:'Уже два.'}).status,'ADDITIVE_CONTEXT_CANDIDATE');
  assert.equal(assessQuestionFocus('Какие ещё письма?').status,'HOLD_PHRASE_FOCUS_CONTEXT_REQUIRED');
  assert.equal(assessQuestionFocus('Что ещё за письмо?').intent,'INCREDULOUS_OBJECT');
  assert.equal(assessQuestionFocus('Что за письмо?',{speech_act:'surprise'}).guide_required,true);
  assert.equal(assessQuestionFocus('Письмо готово.'),null);
});
test('actual final body cannot drop stress or change voice',async()=>{
  const plan=await planner.plan(requestFor(0));const payload=plan.expected_request;
  assert.equal(assertOutgoing(plan,payload).dispatch_allowed,false);
  assert.throws(()=>assertOutgoing(plan,{...payload,body:{text:plan.pronunciation.source}}),/BODY_PROFILE/);
  assert.throws(()=>assertOutgoing(plan,{...payload,voice_id:'other'}),/BODY_PROFILE/);
  assert.throws(()=>assertOutgoing(plan,{...payload,body:{...payload.body,model_id:'other'}}),/BODY_PROFILE/);
  assert.throws(()=>assertOutgoing(plan,{...payload,body:{...payload.body,voice_settings:{pace:2}}}),/BODY_PROFILE/);
  const held=await planner.plan(requestFor(3));assert.throws(()=>assertOutgoing(held,payload),/PLAN_NOT_QUALIFIED/);
});
test('unknown outcome cannot resend; exact before/after history closes original claim',()=>{
  const dir=temp();try{
    const ledger=new AttemptLedger(dir),descriptor={voice_id:'fixture',render_identity:'a'.repeat(64),body:{text:'test'}},before={complete:true,items:[]};
    const id=ledger.claim(descriptor,{creditLimit:50,historyBefore:before});assert.equal(id,digest(descriptor));
    ledger.terminal(id,{outcome:'UNKNOWN_TRANSPORT'});assert.equal(ledger.state(id).status,'UNKNOWN_TRANSPORT');
    assert.throws(()=>ledger.claim(descriptor,{creditLimit:50,historyBefore:before}),/CONSUMED_NO_RETRY/);
    const audio=Buffer.from('fixture'),row={request_sha256:id,voice_id:'fixture',provider_request_id:'r1',history_item_id:'h1',audio_sha256:sha(audio),counter_from:0,counter_to:12};
    assert.throws(()=>ledger.reconcile(id,{historyBefore:before,historyAfter:{complete:true,items:[row,row]},audio}),/UNIQUE_PROVIDER_HISTORY/);
    assert.throws(()=>ledger.reconcile(id,{historyBefore:before,historyAfter:{complete:true,items:[row]},audio:Buffer.from('wrong')}),/AUDIO_HASH/);
    assert.throws(()=>ledger.reconcile(id,{historyBefore:before,historyAfter:{complete:true,items:[{...row,counter_to:80}]},audio}),/CREDIT_BOUND/);
    const done=ledger.reconcile(id,{historyBefore:before,historyAfter:{complete:true,items:[row]},audio});
    assert.equal(done.reported_credits,12);assert.equal(done.quality_accepted,false);assert.equal(ledger.state(id).status,'CONFIRMED_PROVIDER_AUDIO_HISTORY_JOINED');
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('exact audio acceptance, excerpt supersession and bounded sentence ranges',()=>{
  const audio=Buffer.from('fixture'),record={scope:'WHOLE_SOURCE',audio_sha256:sha(audio),request_sha256:'x',holds:[]},decision={scope:'EXACT_AUDIO_ONLY',verdict:'accepted',audio_sha256:sha(audio),request_sha256:'x'};
  assert.ok(exactWholeAcceptance(record,decision,audio));assert.ok(!exactWholeAcceptance(record,decision,Buffer.from('new')));assert.ok(!exactWholeAcceptance({...record,scope:'EXCERPT'},decision,audio));
  const fragment={id:'a',scope:'EXCERPT',status:'READY',parent_id:'parent',actor_id:'guard',voice_id:'v',source_sha256:'x'},full={...fragment,id:'b',scope:'WHOLE_SOURCE'};
  assert.deepEqual(readyQueue([fragment,full]).map(r=>r.id),['b']);assert.equal(readyQueue([fragment,{...full,voice_id:'other'}]).length,2);
  assert.deepEqual(repairRanges(['One.','Two.','Three.','Four.'],[1,2,0]).map(r=>[r.start,r.end]),[[0,2]]);
});
test('ASR lexical match and timing never certify semantic focus',()=>{
  const qa=describeQA('Какие ещё письма?','Какие еще письма?',[{word:'Какие',start:0,end:.4},{word:'ещё',start:.4,end:.58},{word:'письма',start:.58,end:1}]);
  assert.equal(qa.lexical_match,true);assert.equal(qa.particle_shorter_than_neighbors,true);assert.equal(qa.semantic_focus_verified,false);
  assert.equal(describeQA('Все здесь.','Все').lexical_match,false);
});
test('actual HTTP planning boundary accepts bounded JSON and never dispatches',async()=>{
  const server=createPlanServer(planner);await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
    const base=`http://127.0.0.1:${server.address().port}`;
    const health=await (await fetch(base+'/health')).json();assert.equal(health.mode,'planning_only');
    const response=await fetch(base+'/plan',{method:'POST',body:JSON.stringify(requestFor(0))});assert.equal(response.status,200);assert.equal((await response.json()).dispatch.allowed,false);
    assert.equal((await fetch(base+'/plan',{method:'POST',body:'{}'})).status,400);
    assert.equal((await fetch(base+'/generate',{method:'POST',body:'{}'})).status,404);
  }finally{await new Promise(r=>server.close(r));}
});
