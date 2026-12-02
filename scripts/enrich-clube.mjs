import {auditIdentity} from '../src/clube/tmdb-audit.js';
import { posterConfiguration } from '../site/clube-posters.mjs';
import { readMembers } from './read-clube-members.mjs';
import { readSeasons, readJson, seasonFile, dataDir, writeJson } from '../src/clube/config.js';
import { createTmdbClient } from '../src/clube/tmdb-client.js';
import { collectFilms, enrichCatalog, validateOverrides, planCache } from '../src/clube/tmdb.js';

const readOptional=(file,fallback)=>{
  try{return readJson(file);}catch(error){if(error.code==='ENOENT')return fallback;throw error;}
};
async function main(){
  const args=process.argv.slice(2);
  if(args.some(a=>!['--check','--force','--inventory','--plan','--audit'].includes(a)))throw new Error('Unknown TMDB option');
  if(args.includes('--check')){
    const request=createTmdbClient(process.env.TMDB_API_READ_ACCESS_TOKEN);
    const config=await request('/configuration');
    if(!config?.images?.secure_base_url)throw new Error('Unexpected TMDB configuration response');
    console.log('TMDB authentication OK (configuration endpoint)');return;
  }
  const seasons=readSeasons().map(config=>{
    const snapshot=readJson(seasonFile(config.year));
    if(snapshot.year!==config.year||snapshot.sourceUrl!==config.url||!Array.isArray(snapshot.films)||!snapshot.films.length)throw new Error('Invalid season '+config.year);
    return snapshot;
  });
  const diaries=readMembers().map(username=>{
    const d=readJson(new URL('../images/members/'+username+'/letterboxd-data.json',import.meta.url));
    if(d.user?.toLowerCase()!==username.toLowerCase()||!Array.isArray(d.diary))throw new Error('Invalid diary '+username);
    return d;
  });
  const {films,missingUid}=collectFilms(seasons,diaries);
  if(!films.length)throw new Error('Empty film inventory');
  console.log('Unique films: '+films.length+'; records without UID: '+missingUid);
  if(args.includes('--inventory'))return;
  const overrides=validateOverrides(readJson(new URL('tmdb-overrides.json',dataDir)));
  const cacheFile=new URL('tmdb-cache.json',dataDir);
  const cache=readOptional(cacheFile,{schemaVersion:1,entries:{}});
  if(cache.schemaVersion!==1||!cache.entries||typeof cache.entries!=='object'||Array.isArray(cache.entries))throw new Error('Invalid TMDB cache');
  const force=args.includes('--force');
  console.log('TMDB cache plan: '+JSON.stringify(planCache(films,cache.entries,overrides,new Date().toISOString(),{force})));
  if(args.includes('--plan'))return;
  const request=createTmdbClient(process.env.TMDB_API_READ_ACCESS_TOKEN);
  const config=await request('/configuration');
  if(!config?.images?.secure_base_url)throw new Error('Unexpected TMDB configuration response');
  console.log('TMDB authentication OK (configuration endpoint)');
  const imageConfig=posterConfiguration(config);
  const {entries,report}=await enrichCatalog(films,cache.entries,overrides,request,{
    force,audit:args.includes('--audit'),onProgress:(done,total)=>{if(done%100===0||done===total)console.log('Processed '+done+'/'+total);}
  });
  if(report.failed===films.length)throw new Error('Every film request failed; preserving cache');
  const generatedAt=new Date().toISOString();
  const changed=JSON.stringify(entries)!==JSON.stringify(cache.entries)||JSON.stringify(imageConfig)!==JSON.stringify(cache.imageConfig);
  const cacheGeneratedAt=changed?generatedAt:cache.generatedAt??generatedAt;
  if(changed||!cache.generatedAt)writeJson(cacheFile,{...cache,schemaVersion:1,source:'TMDB',generatedAt:cacheGeneratedAt,imageConfig,entries},{compactEntries:true});
  console.log(changed?'TMDB cache updated':'TMDB cache unchanged; preserved snapshot timestamp');
  const {review,...summary}=report;
  writeJson(new URL('tmdb-coverage.json',dataDir),{schemaVersion:1,generatedAt,sourceCacheGeneratedAt:cacheGeneratedAt,missingUid,...summary});
  writeJson(new URL('tmdb-review.json',dataDir),{schemaVersion:1,generatedAt,sourceCacheGeneratedAt:cacheGeneratedAt,films:review});
  const identityAudit=auditIdentity(films,entries);
  writeJson(new URL('tmdb-identity-audit.json',dataDir),{schemaVersion:1,sourceCacheGeneratedAt:cacheGeneratedAt,...identityAudit});
  console.log('TMDB identity audit: '+JSON.stringify({pending:identityAudit.pending.length,issues:identityAudit.issues.length,duplicateIdentities:identityAudit.duplicateIdentities.length}));
  console.log('TMDB coverage: '+JSON.stringify(summary));
  if(report.failed)console.warn('::warning::Some TMDB requests failed; inspect tmdb-review.json. Previous valid matches were preserved where possible.');
}
try{await main();}catch(error){console.error(error.message);process.exitCode=1;}
