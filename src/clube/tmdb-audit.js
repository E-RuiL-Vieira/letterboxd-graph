// Offline checks and review queue. Duplicate IDs are flagged, never silently merged.
export function auditIdentity(films,entries){
 const ids=new Map(),issues=[],pending=[];
 for(const f of films){
  const uid=f.filmUid,e=entries[uid],m=e?.metadata;
  if(e?.status!=='matched'||!m){pending.push({filmUid:uid,aliases:f.aliases,status:e?.status??'missing',reason:e?.reason??e?.auditError??null,candidates:e?.candidates??[]});continue;}
  const key=m.mediaType+':'+m.tmdbId;const list=ids.get(key)??[];list.push(uid);ids.set(key,list);
  if(!Number.isSafeInteger(m.tmdbId)||m.tmdbId<1||!['movie','tv'].includes(m.mediaType)||e.match&&(e.match.id!==m.tmdbId||e.match.type!==m.mediaType))issues.push({filmUid:uid,issue:'identity_mismatch'});
  if(e.stale)issues.push({filmUid:uid,issue:'stale'});
  for(const field of ['cast','crew','directors','writers','cinematographers','editors','producers','composers']){
   const people=m[field];if(!Array.isArray(people)){issues.push({filmUid:uid,issue:'missing_credit_array',field});continue;}
   const valid=people.filter(p=>Number.isSafeInteger(p.id)&&p.id>0);
   if(valid.length!==people.length||new Set(valid.map(p=>p.id)).size!==valid.length)issues.push({filmUid:uid,issue:'duplicate_or_invalid_person',field});
  }
 }
 const duplicateIdentities=[...ids].filter(([,uids])=>uids.length>1).map(([identity,filmUids])=>({identity,filmUids}));
 return {total:films.length,pending,issues,duplicateIdentities};
}
