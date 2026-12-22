// Speaker resolution extracted from the original runtime planner.
const actorKey = value => String(value??'').trim().toLowerCase();
export function createSpeakerResolver(contract, familyGroups) {
  const actorProfiles = new Map();
  for (const profile of contract.profiles) {
    for (const actor of profile.npc_mapping) {
      const key = actorKey(actor.actor_id);
      const previous = actorProfiles.get(key);
      if (previous && previous.profile.profile_id!==profile.profile_id) throw Error('CONFLICTING_ACTOR_PROFILE');
      actorProfiles.set(key,{profile,actor});
    }
  }
  const unboundFamilies = new Set(familyGroups.groups.UNBOUND_NATIVE_FAMILY.ids);
  const voices = new Map(contract.profiles.map(p=>[p.profile_id,p]));
  const nativeReferenceProfiles=new Map();
  const nativeReferenceFiles=new Map();
  for(const p of voices.values())for(const reference of p.native_references??[]){
    const ids=nativeReferenceProfiles.get(reference.sha256)??new Set();ids.add(p.profile_id);nativeReferenceProfiles.set(reference.sha256,ids);
    nativeReferenceFiles.set(reference.sha256,reference);
  }
  function resolveSpeaker(speaker) {
    const key = actorKey(speaker?.actor_id);
    const match = actorProfiles.get(key);
    const sex=speaker?.sex;
    const family=speaker?.native_family??null;
    const familySex=typeof family==='string'&&/\/[mf]$/.test(family)?(family.endsWith('/f')?1:0):null;
    const ref=speaker?.native_reference_sha256??null;
    const refMatches=ref?[...(nativeReferenceProfiles.get(ref)??[])]:[];
    if(sex!=null&&sex!==0&&sex!==1)return {status:'HOLD_INVALID_SPEAKER_SEX',actor_id:key,candidate_profile_ids:[]};
    if(familySex!=null&&sex!=null&&familySex!==sex)return {status:'HOLD_NATIVE_FAMILY_SEX_CONFLICT',actor_id:key,candidate_profile_ids:[]};
    if(ref!=null&&!/^[a-f0-9]{64}$/.test(ref))return {status:'HOLD_INVALID_NATIVE_REFERENCE',actor_id:key,candidate_profile_ids:[]};
    if (match) {
      const {profile,actor}=match;
      if ((speaker.race&&actor.race&&actorKey(speaker.race)!==actorKey(actor.race)) || (sex!=null&&actor.sex!=null&&sex!==actor.sex) || (familySex!=null&&actor.sex!=null&&familySex!==actor.sex)) return {status:'HOLD_SPEAKER_METADATA_CONFLICT',actor_id:key};
      if(actor.sex!==0&&actor.sex!==1 || profile.sex!==actor.sex)return {status:'HOLD_PROFILE_SEX_UNVERIFIED',actor_id:key};
      if(refMatches.length&&!refMatches.includes(profile.profile_id))return {status:'HOLD_NATIVE_REFERENCE_PROFILE_CONFLICT',actor_id:key};
      return {status:'EXACT_EXISTING_PROFILE',actor_id:key,voice_id:profile.profile_id,source_authority:actor.authority,race:actor.race,sex:actor.sex,readiness:profile.readiness};
    }
    // Unknown ordinary NPCs can enter a family review. Never silently pick an
    // actor merely because race and sex match or trust a model-supplied voice ID.
    if(sex!==0&&sex!==1)return {status:'HOLD_SPEAKER_SEX_REQUIRED',actor_id:key,native_family:family,candidate_profile_ids:[]};
    const candidates = [...voices.values()].filter(p=>p.sex===sex&&p.npc_mapping.some(a=>speaker?.race&&actorKey(a.race)===actorKey(speaker.race)&&a.sex===sex)).map(p=>p.profile_id);
    if(refMatches.length){
      const compatible=refMatches.filter(id=>candidates.includes(id));
      if(!compatible.length)return {status:'HOLD_NATIVE_REFERENCE_SEX_OR_RACE_CONFLICT',actor_id:key,sex,candidate_profile_ids:[]};
      return {status:compatible.length===1?'HOLD_NATIVE_REFERENCE_BINDING_REVIEW':'HOLD_MULTIPLE_NATIVE_REFERENCE_MATCHES',actor_id:key,sex,native_family:family,native_reference_sha256:ref,candidate_profile_ids:compatible,source_binding_required:true};
    }
    return {status:ref?'HOLD_NEW_NATIVE_REFERENCE_QUALIFICATION':unboundFamilies.has(family)?'HOLD_UNBOUND_NATIVE_FAMILY':'HOLD_UNMAPPED_ACTOR',actor_id:key,sex,race:speaker.race??null,native_family:family,native_reference_sha256:ref,candidate_profile_ids:candidates,source_binding_required:true};
  }
  return {resolveSpeaker, profiles:voices, counts:{profiles:voices.size,mapped_actors:actorProfiles.size,unbound_families:unboundFamilies.size}};
}
