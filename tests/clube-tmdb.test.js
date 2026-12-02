import test from 'node:test';
import assert from 'node:assert/strict';
import {createTmdbClient} from '../src/clube/tmdb-client.js';
import {collectFilms,selectMatch,resolveFilm,extractMetadata,enrichCatalog,fingerprint,isFresh,validateOverrides,enrichFilm,extractCredits,hasCredits,cacheAction,planCache} from '../src/clube/tmdb.js';

const film={filmUid:'film:1',aliases:[{title:'Amélie',year:2001}]};
const hit={id:7,title:'Amelie',original_title:'Le Fabuleux Destin d’Amélie Poulain',release_date:'2001-04-25',type:'movie'};
const details={...hit,genres:[{id:35,name:'Comedy'}],production_countries:[{iso_3166_1:'FR',name:'France'}],credits:{cast:[],crew:[{id:12,name:'Director',job:'Director'},{id:13,name:'Writer',job:'Writer'},{id:12,name:'Director',job:'Director'}]},original_language:'fr',runtime:122,popularity:12,vote_count:123,external_ids:{imdb_id:'tt0211915'}};
const now=()=> '2026-12-01T00:00:00Z';
test('combines list and diary identities; preserves aliases and ignores missing UID',()=>{
 const x=collectFilms([{films:[{filmUid:'film:1',title:'Amélie',year:2001}]}],[{diary:[{filmUid:'film:1',title:'Amelie',year:'2001'},{filmUid:'film:2',title:'Other',year:'2001'},{title:'Missing'}]}]);
 assert.equal(x.films.length,2);assert.equal(x.films[0].aliases.length,2);assert.equal(x.missingUid,1);
});
test('matches accent-normalized title and exact year, not popularity',()=>{
 assert.equal(selectMatch(film,[hit,{...hit,id:8,release_date:'2002-01-01',popularity:999}]).match.id,7);
 assert.equal(selectMatch(film,[{...hit,release_date:'2002-01-01'}]).status,'unmatched');
 assert.equal(selectMatch(film,[hit,{...hit,id:8}]).status,'ambiguous');
 assert.equal(selectMatch(film,[hit],{truncated:true}).status,'ambiguous');
});
test('distinguishes movie and TV and rejects conflicting release years',()=>{
 assert.equal(selectMatch(film,[hit,{id:7,type:'tv',name:'Amelie',first_air_date:'2001-01-01'}]).status,'ambiguous');
 assert.equal(selectMatch({...film,aliases:[...film.aliases,{title:'Amelie',year:2002}]},[hit]).status,'ambiguous');
});
test('manual override and skip do not require search; invalid values rejected',async()=>{
 const no=()=>{throw Error('unexpected request');};
 assert.equal((await resolveFilm(film,no,{type:'movie',id:7})).match.id,7);
 assert.equal((await resolveFilm(film,no,{skip:true})).status,'skipped');
 assert.throws(()=>validateOverrides({'film:1':{type:'person',id:7}}));
});
test('search uses movie and television routes and follows pages',async()=>{
 const paths=[];
 const result=await resolveFilm(film,async(path,params)=>{
  paths.push([path,params.page]);
  return path.endsWith('/movie')?{total_pages:2,results:params.page===2?[hit]:[]}:{total_pages:0,results:[]};
 });
 assert.equal(result.match.id,7);
 assert.deepEqual(paths,[['/search/movie',1],['/search/movie',2],['/search/tv',1]]);
});
test('metadata retains unique directors, stable IDs, country and genre; missing data stays null',()=>{
 const m=extractMetadata(details,'movie',7);
 assert.deepEqual(m.directors,[{id:12,name:'Director'}]);assert.equal(m.productionCountries[0].code,'FR');assert.equal(m.genres[0].id,35);assert.equal(m.runtimeMinutes,122);assert.equal(m.voteAverage,null);
 assert.throws(()=>extractMetadata(details,'movie',8));
 const tv=extractMetadata({...details,id:9,name:'TV',first_air_date:'2001-01-01',episode_run_time:[45],created_by:[{id:15,name:'Creator'}]},'tv',9);
 assert.equal(tv.runtimeMinutes,null);assert.deepEqual(tv.episodeRuntimeMinutes,[45]);assert.equal(tv.creators[0].id,15);
});
test('details revalidation prevents false matches',async()=>{
 const result=await enrichFilm(film,async path=>path==='/search/movie'?{total_pages:1,results:[hit]}:path==='/search/tv'?{total_pages:0,results:[]}:{...details,title:'Other',original_title:'Other'});
 assert.equal(result.status,'ambiguous');
});
test('cache reuse, expiry, override invalidation, stale preservation and coverage',async()=>{
 const entry={status:'matched',metadata:extractMetadata(details,'movie',7),fingerprint:fingerprint(film),checkedAt:now()};
 const previous={'film:1':entry};
 assert.equal(isFresh(entry,fingerprint(film),now()),true);
 assert.equal(isFresh(entry,fingerprint(film,{skip:true}),now()),false);
 assert.equal(isFresh(entry,fingerprint(film),'2027-04-01T00:00:00Z'),false);
 const no=async()=>{throw Error('network');};
 const cached=await enrichCatalog([film],previous,{},no,{now});
 assert.equal(cached.report.reused,1);assert.equal(cached.report.coverage,1);
 const stale=await enrichCatalog([film],previous,{},no,{now,force:true});
 assert.equal(stale.entries['film:1'].stale,true);assert.equal(stale.report.counts.stale,1);
 const skipped=await enrichCatalog([film],previous,{'film:1':{skip:true}},no,{now});
 assert.equal(skipped.report.counts.skipped,1);
});
test('authorization failures abort rather than populate error entries',async()=>{
 await assert.rejects(enrichCatalog([film],{}, {},async()=>{throw Object.assign(new Error('unauthorized'),{status:401});},{now}),/unauthorized/);
});
test('client authenticates via header, retries 429, does not leak token into URL',async()=>{
 let count=0;
 const client=createTmdbClient('test-secret',{intervalMs:0,wait:async()=>{},fetchImpl:async(url,options)=>{
   assert.equal(url.origin,'https://api.themoviedb.org');assert.equal(url.href.includes('test-secret'),false);
   assert.equal(options.headers.Authorization,'Bearer test-secret');
   count++;return count===1?{ok:false,status:429,headers:{get:()=> '0'}}:{ok:true,json:async()=>({ok:true})};
 }});
 assert.deepEqual(await client('/configuration'),{ok:true});assert.equal(count,2);
 assert.throws(()=>createTmdbClient(''),/missing/);
});

test('cast and crew deduplicate by TMDB ID, preserve roles, gender codes and empty credits',()=>{
 const c=extractCredits({id:7,cast:[{id:5,name:'Actor',gender:2,order:4,character:'A'},{id:5,name:'Actor',gender:2,order:1,character:'B'},{id:6,name:'Actress',gender:1,order:2},{id:8,name:'Unknown',gender:0},{id:9,name:'Other',gender:3},{id:10,name:'Missing'},{id:0,name:'Invalid'}],crew:[{id:5,name:'Actor',job:'Producer',department:'Production'},{id:13,name:'Writer',job:'Writer',department:'Writing'},{id:13,name:'Writer',job:'Screenplay',department:'Writing'},{id:13,name:'Writer',job:'Writer',department:'Writing'},{id:14,name:'DP',job:'Director of Photography'},{id:15,name:'Editor',job:'Editor'},{id:16,name:'Composer',job:'Original Music Composer'},{id:17,name:'Sound',job:'Sound Mixer'}]},'movie',7);
 assert.equal(c.cast.length,5);assert.deepEqual(c.cast[0],{id:5,name:'Actor',gender:2,order:1,characters:['A','B']});assert.equal(c.cast.find(p=>p.id===8).gender,0);assert.equal(c.cast.find(p=>p.id===9).gender,3);assert.equal(c.cast.find(p=>p.id===10).gender,null);
 assert.equal(c.crew.length,6);assert.deepEqual(c.writers[0].jobs,['Screenplay','Writer']);assert.equal(c.cinematographers[0].id,14);assert.equal(c.editors[0].id,15);assert.equal(c.composers[0].id,16);assert.equal(c.producers[0].id,5);assert.ok(hasCredits(c));
 assert.ok(hasCredits(extractCredits({cast:[],crew:[]},'tv',9)));assert.equal(extractCredits({cast:[],crew:[]},'tv',9).creditsScope,'series');
 assert.throws(()=>extractCredits({crew:[]},'movie',7));assert.throws(()=>extractCredits({id:8,cast:[],crew:[]},'movie',7));
});
test('legacy matched cache migrates by existing identity only, preserves original metadata and reuses upgraded entries',async()=>{
 const old={filmUid:film.filmUid,status:'matched',method:'exact_title_year',fingerprint:fingerprint(film),checkedAt:now(),metadata:{tmdbId:7,mediaType:'movie',title:'Amelie',directors:[{id:12,name:'Director'}],runtimeMinutes:122}};
 assert.equal(isFresh(old,fingerprint(film),now()),false);
 const calls=[];const previous={'film:1':old};
 const a=await enrichCatalog([film],previous,{},async(path,params)=>{calls.push(path);assert.equal(params.language,'en-US');return {id:7,cast:[{id:5,name:'Actor',gender:2}],crew:[]};},{now});
 assert.deepEqual(calls,['/movie/7/credits']);assert.equal(a.report.migrated,1);assert.equal(a.report.creditsFetched,1);assert.equal(a.report.fieldCoverage.cast,1);assert.equal(a.entries['film:1'].metadata.runtimeMinutes,122);assert.deepEqual(a.entries['film:1'].metadata.directors,old.metadata.directors);
 const b=await enrichCatalog([film],a.entries,{},async()=>{throw Error('must reuse');},{now});assert.equal(b.report.reused,1);
 const failed=await enrichCatalog([film],previous,{},async()=>({id:8,cast:[],crew:[]}),{now});assert.equal(failed.report.migrationFailed,1);assert.equal(failed.report.creditsMissing,1);assert.deepEqual(failed.entries['film:1'].metadata,old.metadata);assert.equal(failed.entries['film:1'].status,'matched');
 const skipped=await enrichCatalog([film],previous,{'film:1':{skip:true}},async()=>{throw Error('no request');},{now});assert.equal(skipped.entries['film:1'].status,'skipped');
});

test('expired matched cache refreshes direct identity without search and preserves old extra metadata',async()=>{
 const m=extractMetadata(details,'movie',7);
 const old={status:'matched',method:'exact_title_year',match:{id:7,type:'movie'},metadata:{...m,extra:'keep'},fingerprint:fingerprint(film),checkedAt:'2026-01-01T00:00:00Z'};
 const paths=[];const a=await enrichCatalog([film],{'film:1':old},{},async p=>{paths.push(p);return details;},{now});
 assert.deepEqual(paths,['/movie/7']);assert.equal(a.report.refreshed,1);assert.equal(a.report.requests,1);assert.equal(a.entries['film:1'].metadata.extra,'keep');
 const b=await enrichCatalog([film],{'film:1':old},{},async()=>{throw Error('offline');},{now});assert.equal(b.entries['film:1'].stale,true);assert.equal(b.entries['film:1'].metadata.extra,'keep');
});

test('offline plan distinguishes refresh, resolution and deferred retries',async()=>{
 const sig=fingerprint(film),old={status:'matched',method:'exact_title_year',metadata:extractMetadata(details,'movie',7),fingerprint:sig,checkedAt:'2026-01-01T00:00:00Z'};
 assert.deepEqual(planCache([film],{'film:1':old},{},now()),{reuse:0,defer:0,refresh:1,migrate:0,resolve:0});
 const failed=await enrichCatalog([film],{'film:1':old},{},async()=>({...details,title:'Other',original_title:'Other'}),{now});
 assert.equal(failed.entries['film:1'].refreshError,'identity_mismatch');
 assert.deepEqual(failed.entries['film:1'].metadata,old.metadata);
 const deferred=await enrichCatalog([film],failed.entries,{},async()=>{throw Error('unexpected call');},{now});
 assert.equal(deferred.report.deferred,1);assert.equal(deferred.report.requests,0);
 assert.equal(cacheAction(failed.entries['film:1'],sig,'2026-12-02T00:00:00Z'),'refresh');
 assert.equal(cacheAction({status:'skipped',fingerprint:sig,checkedAt:'2026-01-01'},sig,now()),'reuse');
 assert.equal(cacheAction({status:'error',fingerprint:sig,checkedAt:now()},sig,now()),'defer');
 assert.equal(cacheAction(old,fingerprint(film,{skip:true}),now()),'resolve');
 assert.equal(cacheAction(old,sig,now(),{force:true}),'resolve');
});

test('audit retries unresolved entries despite freshness, expands search and never relaxes exact title/year',async()=>{
 const old={status:'unmatched',fingerprint:fingerprint(film),checkedAt:now(),reason:'no_exact_title_year',candidates:[]};
 const paths=[];
 const a=await enrichCatalog([film],{'film:1':old},{},async(path,params)=>{
  paths.push(path);if(path.startsWith('/search/')){assert.equal(params.year,undefined);assert.equal(params.first_air_date_year,undefined);return {total_pages:1,results:path.endsWith('/movie')?[hit]:[]};}return details;
 },{now,audit:true});
 assert.equal(a.report.auditTried,1);assert.equal(a.report.auditRecovered,1);assert.equal(a.entries['film:1'].status,'matched');
 const b=await enrichCatalog([film],{'film:1':old},{},async path=>({total_pages:1,results:path.endsWith('/movie')?[{...hit,release_date:'2002-01-01'}]:[]}),{now,audit:true});
 assert.equal(b.report.auditRecovered,0);assert.equal(b.entries['film:1'].auditVersion,1);
 const c=await enrichCatalog([film],b.entries,{},async()=>{throw Error('unexpected')},{now,audit:true});assert.equal(c.report.auditTried,0);assert.equal(c.report.reused,1);
});
