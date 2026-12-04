export const normalizeTitle=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function releaseYear(value){
  const s=String(value??'');
  return /^\d{4}$/.test(s)&&Number(s)>0?Number(s):null;
}
function candidateYear(item,type){return releaseYear((type==='movie'?item.release_date:item.first_air_date)?.slice(0,4));}
function candidateTitle(item,type){return type==='movie'?item.title:item.name;}
function candidateOriginal(item,type){return type==='movie'?item.original_title:item.original_name;}
const validId=id=>Number.isSafeInteger(id)&&id>0;
export function collectFilms(seasons,diaries){
  const byId=new Map();
  function add(row){
    if(!/^film:\d+$/.test(row.filmUid??''))return false;
    const title=String(row.title??'').trim(),year=releaseYear(row.year);
    const item=byId.get(row.filmUid)??{filmUid:row.filmUid,aliases:[],slug:row.slug??null};
    if(title&&!item.aliases.some(a=>a.title===title&&a.year===year))item.aliases.push({title,year});
    if(!item.slug&&row.slug)item.slug=row.slug;
    byId.set(row.filmUid,item);return true;
  }
  let missingUid=0;
  for(const season of seasons)for(const row of season.films)if(!add(row))missingUid++;
  for(const diary of diaries)for(const row of diary.diary)if(!add(row))missingUid++;
  const films=[...byId.values()].sort((a,b)=>a.filmUid.localeCompare(b.filmUid));
  for(const f of films)f.aliases.sort((a,b)=>a.title.localeCompare(b.title)||((a.year??0)-(b.year??0)));
  return {films,missingUid};
}
export function fingerprint(film,override){
  return JSON.stringify([film.aliases,override??null]);
}
export function selectMatch(film,candidates,{truncated=false}={}){
  const unique=new Map();
  for(const c of candidates){
    if(!validId(c.id)||!['movie','tv'].includes(c.type))continue;
    unique.set(c.type+':'+c.id,c);
  }
  const scored=[...unique.values()].map(c=>{
    const titles=[candidateTitle(c,c.type),candidateOriginal(c,c.type)].map(normalizeTitle).filter(Boolean);
    const year=candidateYear(c,c.type);
    const exact=film.aliases.some(a=>a.year!==null&&year===a.year&&titles.includes(normalizeTitle(a.title)));
    const titleMatch=film.aliases.some(a=>titles.includes(normalizeTitle(a.title)));
    return {type:c.type,id:c.id,title:candidateTitle(c,c.type),year,exact,titleMatch};
  });
  const exact=scored.filter(c=>c.exact);
  const summary=scored.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.titleMatch)-Number(a.titleMatch)||a.id-b.id).slice(0,15);
  const years=new Set(film.aliases.map(a=>a.year).filter(y=>y!==null));
  if(exact.length===1&&!truncated&&years.size===1)return {status:'matched',method:'exact_title_year',match:exact[0],candidates:summary};
  return {status:exact.length||truncated||years.size>1?'ambiguous':'unmatched',reason:truncated?'search_truncated':years.size>1?'conflicting_release_year':exact.length>1?'multiple_exact':exact.length===1?'insufficient_year':'no_exact_title_year',candidates:summary};
}
export function validateOverrides(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Overrides must be an object');
  for(const [uid,o] of Object.entries(value)){
    if(!/^film:\d+$/.test(uid)||!o||typeof o!=='object'||!(o.skip===true&&!('id' in o)||['movie','tv'].includes(o.type)&&validId(o.id)&&!o.skip))throw new Error('Invalid override: '+uid);
  }
  return value;
}
export async function resolveFilm(film,request,override,{maxPages=3,expanded=false}={}){
  if(override?.skip)return {status:'skipped',method:'manual_skip',candidates:[]};
  if(override)return {status:'matched',method:'manual_override',match:{type:override.type,id:override.id},candidates:[]};
  const candidates=[];let truncated=false;
  const aliases=[...new Map(film.aliases.filter(a=>a.title&&a.year).map(a=>[normalizeTitle(a.title)+':'+a.year,a])).values()];
  for(const a of aliases){
    for(const type of ['movie','tv']){
      const params={query:a.title,language:'en-US',include_adult:true,...(expanded?{}:type==='movie'?{year:a.year}:{first_air_date_year:a.year})};
      for(let page=1;page<=maxPages;page++){
        const result=await request('/search/'+type,{...params,page});
        if(!Array.isArray(result.results)||!Number.isInteger(result.total_pages)||result.total_pages<0)throw new Error('Invalid TMDB search response');
        candidates.push(...result.results.map(c=>({...c,type})));
        if(page>=result.total_pages)break;
        if(page===maxPages)truncated=true;
      }
    }
  }
  return selectMatch(film,candidates,{truncated});
}
const arr=v=>Array.isArray(v)?v:[];
const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const str=v=>typeof v==='string'&&v.trim()?v:null;
const uniqueBy=(items,key)=>[...new Map(items.map(x=>[x[key],x])).values()].sort((a,b)=>String(a[key]).localeCompare(String(b[key])));
// Credits schema v1: one record per TMDB person per cast/crew, not one per role.
export const CREDITS_VERSION=1;
const genderCode=v=>Number.isInteger(v)&&v>=0&&v<=3?v:null;
const orderCode=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const roleGroups={
  writers:['Writer','Screenplay','Story','Original Story','Adaptation','Dialogue','Teleplay','Screenstory','Script','Scenario','Co-Writer'],
  cinematographers:['Director of Photography','Cinematography','Additional Director of Photography'],
  editors:['Editor','Co-Editor','Film Editor'],
  producers:['Producer','Executive Producer','Co-Producer','Associate Producer','Line Producer','Supervising Producer'],
  composers:['Original Music Composer','Composer','Music Composer','Additional Music Composer']
};
function creditPeople(records,cast){
  const people=new Map();
  for(const p of records){
    if(!validId(p?.id)||!str(p.name))continue;
    const old=people.get(p.id)??{id:p.id,name:p.name,gender:genderCode(p.gender),...(cast?{order:null,characters:[]}:{jobs:[]})};
    if(old.gender===null||old.gender===0){const g=genderCode(p.gender);if(g!==null)old.gender=g;}
    if(cast){
      const order=orderCode(p.order);if(order!==null&&(old.order===null||order<old.order))old.order=order;
      if(str(p.character)&&!old.characters.includes(p.character))old.characters.push(p.character);
    }else if(str(p.job)){
      const job={job:p.job,department:str(p.department)};
      if(!old.jobs.some(j=>j.job===job.job&&j.department===job.department))old.jobs.push(job);
    }
    people.set(p.id,old);
  }
  const values=[...people.values()];
  for(const p of values){if(cast)p.characters.sort();else p.jobs.sort((a,b)=>a.job.localeCompare(b.job)||String(a.department??'').localeCompare(String(b.department??'')));}
  return values.sort((a,b)=>cast?(a.order??Infinity)-(b.order??Infinity)||a.id-b.id:a.id-b.id);
}
export function extractCredits(credits,type,id){
  if(!['movie','tv'].includes(type)||!validId(id)||!credits||!Array.isArray(credits.cast)||!Array.isArray(credits.crew)||(credits.id!==undefined&&credits.id!==id))throw new Error('Incomplete or mismatched TMDB credits');
  const cast=creditPeople(credits.cast,true),crew=creditPeople(credits.crew,false);
  const roles=Object.fromEntries(Object.entries(roleGroups).map(([field,jobs])=>[field,crew.filter(p=>p.jobs.some(j=>jobs.includes(j.job))).map(p=>({id:p.id,name:p.name,gender:p.gender,jobs:p.jobs.filter(j=>jobs.includes(j.job)).map(j=>j.job).filter((j,i,a)=>a.indexOf(j)===i)}))]));
  return {creditsVersion:CREDITS_VERSION,creditsScope:type==='tv'?'series':'movie',cast,crew,...roles};
}
export function hasCredits(metadata){
  return metadata?.creditsVersion===CREDITS_VERSION&&['cast','crew',...Object.keys(roleGroups)].every(f=>Array.isArray(metadata[f]));
}
function canMigrate(entry,signature){
  const m=entry?.metadata;
  return entry?.status==='matched'&&entry.fingerprint===signature&&m&&validId(m.tmdbId)&&['movie','tv'].includes(m.mediaType)&&!hasCredits(m);
}
async function migrateCredits(entry,request,checkedAt){
  const m=entry.metadata;
  const credits=await request('/'+m.mediaType+'/'+m.tmdbId+'/credits',{language:'en-US'});
  if(credits?.id!==m.tmdbId)throw new Error('TMDB credits identity mismatch');
  const {creditsRefreshError,lastCreditsAttemptAt,...old}=entry;
  return {...old,creditsCheckedAt:checkedAt,metadata:{...m,...extractCredits(credits,m.mediaType,m.tmdbId)}};
}
export function extractMetadata(details,type,id){
  if(details?.id!==id||!['movie','tv'].includes(type))throw new Error('TMDB details identity mismatch');
  if(!Array.isArray(details.genres)||!Array.isArray(details.production_countries)||!Array.isArray(details.credits?.crew))throw new Error('Incomplete TMDB details');
  const crew=arr(details.credits.crew);
  const directors=uniqueBy(crew.filter(p=>p.job==='Director'&&validId(p.id)&&str(p.name)).map(p=>({id:p.id,name:p.name})),'id');
  const creators=uniqueBy(arr(details.created_by).filter(p=>validId(p.id)&&str(p.name)).map(p=>({id:p.id,name:p.name})),'id');
  return {
    tmdbId:id,mediaType:type,title:str(candidateTitle(details,type)),originalTitle:str(candidateOriginal(details,type)),
    releaseYear:candidateYear(details,type),releaseDate:str(type==='movie'?details.release_date:details.first_air_date),
    originalLanguage:str(details.original_language),spokenLanguages:uniqueBy(arr(details.spoken_languages).filter(p=>str(p.iso_639_1)).map(p=>({code:p.iso_639_1,name:p.english_name??p.name??null})),'code'),
    ...extractCredits(details.credits,type,id),directors,creators,genres:uniqueBy(arr(details.genres).filter(p=>validId(p.id)&&str(p.name)).map(p=>({id:p.id,name:p.name})),'id'),
    productionCountries:uniqueBy(arr(details.production_countries).filter(p=>str(p.iso_3166_1)).map(p=>({code:p.iso_3166_1,name:p.name??null})),'code'),
    originCountries:[...new Set(arr(details.origin_country).filter(str))].sort(),
    runtimeMinutes:type==='movie'?num(details.runtime):null,
    episodeRuntimeMinutes:type==='tv'?arr(details.episode_run_time).filter(v=>num(v)!==null):[],
    popularity:num(details.popularity),voteCount:num(details.vote_count),voteAverage:num(details.vote_average),
    imdbId:str(details.external_ids?.imdb_id??details.imdb_id),posterPath:str(details.poster_path)
  };
}
export async function enrichFilm(film,request,override,options={}){
  const resolution=await resolveFilm(film,request,override,options);
  if(resolution.status!=='matched')return resolution;
  const {type,id}=resolution.match;
  const details=await request('/'+type+'/'+id,{language:'en-US',append_to_response:'credits,external_ids'});
  const metadata=extractMetadata(details,type,id);
  if(!metadata.title)throw new Error('Missing TMDB title');
  if(resolution.method==='exact_title_year'){
    const check=selectMatch(film,[{...details,type}]);
    if(check.status!=='matched')return {...resolution,status:'ambiguous',reason:'details_mismatch',match:null};
  }
  return {...resolution,metadata};
}
// Revalidate an existing identity without repeating title searches.
async function refreshMatched(film,entry,request){
  const {mediaType:type,tmdbId:id}=entry.metadata;
  const details=await request('/'+type+'/'+id,{language:'en-US',append_to_response:'credits,external_ids'});
  const metadata=extractMetadata(details,type,id);
  if(!metadata.title)throw new Error('Missing TMDB title');
  if(entry.method==='exact_title_year'&&selectMatch(film,[{...details,type}]).status!=='matched')throw Object.assign(new Error('Existing identity requires review'),{code:'identity_mismatch'});
  return {status:'matched',method:entry.method,match:entry.match??{type,id},candidates:entry.candidates??[],metadata:{...entry.metadata,...metadata}};
}
export function isFresh(entry,signature,now,{matchedDays=90,unresolvedDays=7}={}){
  if(!entry||entry.fingerprint!==signature||!['matched','unmatched','ambiguous','skipped'].includes(entry.status)||entry.stale)return false;
  if(entry.status==='matched'&&!hasCredits(entry.metadata))return false;
  if(entry.status==='skipped')return true;
  const age=Date.parse(now)-Date.parse(entry.checkedAt);
  return Number.isFinite(age)&&age>=0&&age<(entry.status==='matched'?matchedDays:unresolvedDays)*86400000;
}
export function cacheAction(entry,signature,now,{force=false,retryHours=24}={}){
  if(force)return 'resolve';
  if(isFresh(entry,signature,now))return 'reuse';
  if(entry?.fingerprint===signature){
    const stamp=entry.lastCreditsAttemptAt??entry.lastAttemptAt??(entry.status==='error'?entry.checkedAt:null);
    const age=Date.parse(now)-Date.parse(stamp);
    if(stamp&&Number.isFinite(age)&&age>=0&&age<retryHours*3600000)return 'defer';
  }
  if(canMigrate(entry,signature))return 'migrate';
  if(entry?.status==='matched'&&entry.fingerprint===signature&&validId(entry.metadata?.tmdbId)&&['movie','tv'].includes(entry.metadata?.mediaType)&&(!entry.match||(entry.match.id===entry.metadata.tmdbId&&entry.match.type===entry.metadata.mediaType)))return 'refresh';
  return 'resolve';
}
export function planCache(films,previous,overrides,now,options={}){
  validateOverrides(overrides);
  const actions={reuse:0,defer:0,refresh:0,migrate:0,resolve:0};
  for(const film of films)actions[cacheAction(previous[film.filmUid],fingerprint(film,overrides[film.filmUid]),now,options)]++;
  return actions;
}
export async function enrichCatalog(films,previous,overrides,request,{now=()=>new Date().toISOString(),concurrency=4,force=false,audit=false,onProgress=()=>{}}={}){
  validateOverrides(overrides);
  if(!Number.isInteger(concurrency)||concurrency<1||concurrency>8)throw new Error('Invalid concurrency');
  const entries={...previous};let cursor=0,done=0,reused=0,failed=0,migrated=0,migrationFailed=0,refreshed=0,requests=0,deferred=0,resolved=0,auditTried=0,auditRecovered=0,fatal=null;
  const trackedRequest=(...args)=>{requests++;return request(...args);};
  async function worker(){
    while(!fatal&&cursor<films.length){
      const film=films[cursor++], uid=film.filmUid, override=overrides[uid], signature=fingerprint(film,override), checkedAt=now();
      const oldEntry=previous[uid],auditRetry=audit&&!override&&oldEntry?.fingerprint===signature&&['ambiguous','unmatched'].includes(oldEntry.status)&&oldEntry.auditVersion!==1;
      const action=auditRetry?'resolve':cacheAction(oldEntry,signature,checkedAt,{force});
      if(auditRetry)auditTried++;
      if(action==='reuse'||action==='defer'){if(action==='reuse')reused++;else deferred++;done++;onProgress(done,films.length);continue;}
      const migration=action==='migrate',refresh=action==='refresh';
      if(action==='resolve')resolved++;
      try{
        if(migration){entries[uid]=await migrateCredits(previous[uid],trackedRequest,checkedAt);migrated++;}
        else {const result=refresh?await refreshMatched(film,oldEntry,trackedRequest):await enrichFilm(film,trackedRequest,override,auditRetry?{maxPages:10,expanded:true}:{});if(auditRetry){result.auditVersion=1;result.auditCheckedAt=checkedAt;if(result.status==='matched')auditRecovered++;}if(refresh)refreshed++;entries[uid]={filmUid:uid,fingerprint:signature,checkedAt,...result,...(result.status==='matched'?{creditsCheckedAt:checkedAt}:{})};}
      }catch(error){
        if([401,403].includes(error.status)){fatal=error;return;}
        failed++;
        const old=previous[uid];
        if(migration){migrationFailed++;entries[uid]={...old,lastCreditsAttemptAt:checkedAt,creditsRefreshError:'request_failed'};}
        else if(auditRetry){entries[uid]={...old,auditLastAttemptAt:checkedAt,auditError:'request_failed'};}
        else if(old?.status==='matched'&&old.fingerprint===signature&&old.metadata){
          entries[uid]={...old,stale:true,lastAttemptAt:checkedAt,refreshError:error.code==='identity_mismatch'?'identity_mismatch':error.status===404?'not_found':'request_failed'};
        }else{
          entries[uid]={filmUid:uid,fingerprint:signature,checkedAt,status:'error',reason:'request_failed',candidates:[]};
        }
      }
      done++;onProgress(done,films.length);
    }
  }
  await Promise.all(Array.from({length:Math.min(concurrency,films.length)},()=>worker()));
  if(fatal)throw fatal;
  const counts={matched:0,ambiguous:0,unmatched:0,skipped:0,error:0,stale:0};
  const fields={directors:0,productionCountries:0,genres:0,originalLanguage:0,runtimeMinutes:0,popularity:0,cast:0,crew:0,writers:0,cinematographers:0,editors:0,producers:0,composers:0};
  let creditsFetched=0,creditsMissing=0;
  const review=[];
  for(const f of films){
    const e=entries[f.filmUid];counts[e.status]++;
    if(e.stale)counts.stale++;
    if(e.status==='matched'){
      if(hasCredits(e.metadata))creditsFetched++;else creditsMissing++;
      for(const field of Object.keys(fields)){
        const value=e.metadata[field];
        if(Array.isArray(value)?value.length>0:value!==null&&value!==undefined)fields[field]++;
      }
    }
    if(e.status!=='matched'||e.stale||!hasCredits(e.metadata))review.push({filmUid:f.filmUid,aliases:f.aliases,status:e.status,stale:!!e.stale,auditError:e.auditError??null,auditCheckedAt:e.auditCheckedAt??null,reason:e.reason??e.refreshError??e.creditsRefreshError??(e.status==='matched'&&!hasCredits(e.metadata)?'credits_missing':null),candidates:e.candidates??[]});
  }
  return {entries:Object.fromEntries(Object.entries(entries).sort(([a],[b])=>a.localeCompare(b))),report:{total:films.length,counts,coverage:films.length?counts.matched/films.length:null,fieldCoverage:fields,creditsFetched,creditsMissing,migrated,migrationFailed,refreshed,requests,reused,deferred,resolved,auditTried,auditRecovered,failed,review}};
}
