import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {sha} from '../src/pronunciation.mjs';

const path=fileURLToPath(new URL('./data/source.json',import.meta.url));
const bytes=fs.readFileSync(path),data=JSON.parse(bytes);
const source_evidence={path,sha256:sha(bytes)};
// Entirely synthetic dialogue, actor and voice metadata. No game data.
export const registry={policy_version:'public-demo-1',source_pins:[source_evidence],contract:{profiles:[
  {profile_id:'guard-voice',sex:0,readiness:'FIXTURE_ONLY',native_references:[],npc_mapping:[{actor_id:'guard-north',race:'human',sex:0,authority:'fixture'},{actor_id:'guard-south',race:'human',sex:0,authority:'fixture'}]},
  {profile_id:'scribe-voice',sex:1,readiness:'FIXTURE_ONLY',native_references:[],npc_mapping:[{actor_id:'scribe',race:'human',sex:1,authority:'fixture'}]}
]},family_groups:{groups:{UNBOUND_NATIVE_FAMILY:{ids:['human/m']}}}};

export function requestFor(index){
  const row=data.rows[index];const question=index===3;
  const decisions=question?[{index:0,before:'Какие',marked:'Каки́е'},{index:2,before:'письма',marked:'пи́сьма'}]:[{index:0,before:'Все',marked:'Все'},{index:1,before:'дома',marked:'дома́'},{index:2,before:'готовы',marked:'гото́вы'}];
  return {text:row.text,speaker:{actor_id:row.actor_id,race:'human',sex:index===2?1:0,native_family:index===4?'human/m':null},context:question?{speech_act:'surprise',preceding_text:'A report mentions unexpected letters.'}:{speech_act:'statement',acting_context:'neutral report'},source_binding:{info_id:row.id,source_evidence,source_join:{kind:'SCALAR_SOURCE_ROW',pointer:'/rows/'+index,text_field:'text',actor_field:'actor_id',info_field:'id'}},annotation:{source_sha256:sha(row.text),decisions:decisions.map(d=>({...d,reviewed:true,authority:'synthetic-context-review'}))},provider:'fixture',model:'fixture-speech-1',settings:{pace:1}};
}
