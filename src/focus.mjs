// Context gating extracted from the dialogue planner. No acoustic claim.
export function assessQuestionFocus(text, context = {}) {
  const normalized = String(text).normalize('NFD').replace(/\u0301/gu,'').normalize('NFC');
  const questions = [...normalized.matchAll(/[^.!?\n]*\?+/gu)].map(match=>match[0].trim());
  const construction = /^(?:(?:а|ну|и|да)\s+)*(?<questionWord>какой|какая|какое|какие|какую|какого|каких|каким|какими|что|кто|кого|кому|где|куда|откуда|зачем|почему|как)\s+ещ[её](?=\s|[?.,!]|$)/iu;
  const analogous = /^(?:(?:а|ну|и|да)\s+)*(?<questionWord>что|кто|какой|какая|какое|какие|какую|какого|каких|каким|какими)\s+(?:(?:это\s+)?за\s+|так(?:ой|ая|ое|ие|ую|ого|их|им|ими)(?=\s|[?.,!]|$))/iu;
  const matches = questions.flatMap(question=>{const found=question.match(construction);if(found)return [{question,question_word:found.groups.questionWord,particle:'ещё',explicit_what_sort:/(?:^|\s)что\s+ещ[её]\s+за\s+/iu.test(question)}];const similar=question.match(analogous);return similar?[{question,question_word:similar.groups.questionWord,particle:null,explicit_what_sort:false}]:[]});
  if(!matches.length)return null;
  const act=String(context.speech_act??'').toLowerCase();
  const surprise=/surprise|incredul|disbelief|indign|возмущ|удивлен|удивлён|недоумен/u.test(act);
  const additive=/additional|continuation|дополнительн|уточнен|уточнён/u.test(act)&&typeof context.preceding_text==='string'&&!!context.preceding_text.trim();
  if(surprise||matches.some(m=>m.explicit_what_sort))return {status:'HOLD_PHRASE_FOCUS_GUIDE_REQUIRED',intent:'INCREDULOUS_OBJECT',questions:matches,focus_candidates:['question_word','questioned_object'],deemphasized_particle:matches.some(m=>m.particle==='ещё')?'ещё':null,guide_required:true,quiet_natural_delivery:true,guide_authority:null};
  if(additive&&matches.every(m=>m.particle==='ещё'))return {status:'ADDITIVE_CONTEXT_CANDIDATE',intent:'ADDITIONAL_INFORMATION',questions:matches,focus_candidates:['ещё'],guide_required:false,acoustic_quality:'UNVERIFIED'};
  return {status:'HOLD_PHRASE_FOCUS_CONTEXT_REQUIRED',intent:'UNKNOWN',questions:matches,focus_candidates:[],guide_required:null};
}
