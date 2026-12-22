import {createSpeakerResolver} from './speaker.mjs';
import {assessQuestionFocus} from './focus.mjs';
import {compileReviewed,sha} from './pronunciation.mjs';
import {validateSourceJoin} from './source-join.mjs';

// Render identity is a physical-voice/context identity. Actor/INFO applicability
// remains a separate mapping, as in the original runtime.
export const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export const digest=value=>sha(JSON.stringify(canonical(value)));

export function createPlanner(registry){
  const router=createSpeakerResolver(registry.contract,registry.family_groups);
  async function plan(request){
    if(typeof request?.text!=='string'||!request.text.trim()||request.text.length>1500)throw Error('INVALID_SPEECH_TEXT');
    if(!request.context||typeof request.context.speech_act!=='string'||!request.context.speech_act.trim())throw Error('MISSING_DIALOGUE_CONTEXT');
    if(typeof request.speaker?.actor_id!=='string'||!request.speaker.actor_id.trim())throw Error('MISSING_SPEAKER');
    const speaker=router.resolveSpeaker(request.speaker),holds=[];
    if(speaker.status!=='EXACT_EXISTING_PROFILE')holds.push({code:speaker.status});
    let source=null;
    try{
      const pin=request.source_binding?.source_evidence;
      if(!registry.source_pins?.some(p=>p.path===pin?.path&&p.sha256===pin?.sha256))throw Error('HOLD_UNREGISTERED_SOURCE');
      source=validateSourceJoin({...request.source_binding,source_text:request.text,actor_id:speaker.actor_id});
    }catch(error){holds.push({code:'HOLD_SOURCE_BINDING',reason:error.message});}
    let pronunciation=null;
    try{
      pronunciation=compileReviewed(request.text,request.annotation);
      if(pronunciation.review_required.length)holds.push({code:'CONTEXT_PRONUNCIATION_REVIEW',items:pronunciation.review_required});
    }catch(error){holds.push({code:'COMPILER_REJECTED',reason:error.message});}
    const phrase_focus=assessQuestionFocus(request.text,request.context);
    if(phrase_focus?.status.startsWith('HOLD_'))holds.push({code:phrase_focus.status,detail:phrase_focus});
    const profile=router.profiles.get(speaker.voice_id);
    const reference=profile?.native_references?.map(r=>r.sha256)??[];
    const context=canonical(request.context);
    const render_identity=digest({source_hash:sha(request.text),pronounced:pronunciation?.output_sha256??null,profile:speaker.voice_id??null,sex:speaker.sex??null,unresolvedSpeaker:speaker.voice_id?null:speaker.actor_id,reference,context,policy_version:registry.policy_version,provider:request.provider??null,model:request.model??null,settings:request.settings??null});
    const expected_request=holds.length?null:{render_identity,voice_id:speaker.voice_id,provider:request.provider??null,body:{text:pronunciation.output,model_id:request.model??null,voice_settings:canonical(request.settings??null)}};
    return {schema:'SPEECH_PLAN_V1',render_identity,source,speaker,pronunciation,phrase_focus,context,expected_request,playback_binding:{turn_id:request.turn_id??null,actor_id:speaker.actor_id,discard_when_turn_changes:true},status:holds.length?'HOLD_NEEDS_EVIDENCE':'PREPARED_TEXT_AND_SPEAKER',holds,dispatch:{allowed:false,code:'PUBLIC_PLANNING_ONLY',paid_calls:0,local_model_calls:0},acoustic_quality:'UNVERIFIED'};
  }
  return {plan,resolveSpeaker:router.resolveSpeaker,counts:router.counts};
}

/** Recheck the actual outgoing payload after text compilation. This public
 *  contract is provider-independent and cannot dispatch paid generation. */
export function assertOutgoing(plan,request){
  if(plan.status!=='PREPARED_TEXT_AND_SPEAKER'||!plan.pronunciation||!plan.source)throw Error('HOLD_PLAN_NOT_QUALIFIED');
  if(digest(request)!==digest(plan.expected_request))throw Error('HOLD_ACTUAL_BODY_PROFILE_BINDING_MISMATCH');
  return {request_sha256:digest(request),compiled_output_sha256:plan.pronunciation.output_sha256,quality_accepted:false,dispatch_allowed:false};
}

export function physicalGroups(plans){
  const groups=new Map();
  for(const plan of plans){
    if(plan.status!=='PREPARED_TEXT_AND_SPEAKER')continue;
    const group=groups.get(plan.render_identity)??{render_identity:plan.render_identity,voice_id:plan.speaker.voice_id,actors:[]};
    if(!group.actors.includes(plan.speaker.actor_id))group.actors.push(plan.speaker.actor_id);
    groups.set(plan.render_identity,group);
  }
  return [...groups.values()];
}
