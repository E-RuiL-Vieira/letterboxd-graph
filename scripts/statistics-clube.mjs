import {calculateAwards} from '../src/clube/awards.js';
import {readMembers} from './read-clube-members.mjs';
import {readSeasons,readJson,seasonFile,dataDir,writeJson} from '../src/clube/config.js';
import {buildPeopleCatalog} from '../site/clube-people.mjs';
import {buildPosterCatalog} from '../site/clube-posters.mjs';
import {analyzeStatistics} from '../src/clube/statistics.js';
const members=readMembers();
const seasons=readSeasons().map(s=>readJson(seasonFile(s.year)));
const diaries=Object.fromEntries(members.map(u=>[u,readJson(new URL('../images/members/'+u+'/letterboxd-data.json',import.meta.url))]));
const cache=readJson(new URL('tmdb-cache.json',dataDir));
if(cache.schemaVersion!==1||!cache.entries)throw new Error('Invalid TMDB cache');
const result=analyzeStatistics(seasons,members,diaries,cache.entries);
writeJson(new URL('statistics.json',dataDir),{...result,sourceCacheGeneratedAt:cache.generatedAt,diarySnapshots:Object.fromEntries(members.map(u=>[u,diaries[u].generatedAt]))});
console.log('Statistics generated for '+members.length+' members and '+seasons.length+' seasons');

// Minimal analytical inputs for client-side recomputation. No profile images, reviews or API tokens.
const fields=['directors','productionCountries','genres'];
const cleanFilm=r=>({filmUid:r.filmUid,title:r.title,year:r.year??null});
const minimalDiaries=Object.fromEntries(members.map(u=>[u,{diary:diaries[u].diary.filter(r=>/^film:\d+$/.test(r.filmUid??'')).map(r=>({...cleanFilm(r),date:r.date,rating:r.rating??null,rewatch:Boolean(r.rewatch)}))}]));
const ids=new Set([...Object.values(minimalDiaries).flatMap(d=>d.diary.map(r=>r.filmUid)),...seasons.flatMap(s=>s.films.map(r=>r.filmUid))]);
const entries=Object.fromEntries([...ids].filter(id=>cache.entries[id]?.status==='matched').map(id=>[id,{status:'matched',metadata:{...Object.fromEntries(fields.map(f=>[f,cache.entries[id].metadata?.[f]??[]])),...Object.fromEntries(['runtimeMinutes','popularity','voteCount','voteAverage'].map(f=>[f,Number.isFinite(cache.entries[id].metadata?.[f])?cache.entries[id].metadata[f]:null]))}}]));
writeJson(new URL('filter-input.json',dataDir),{members,diaries:minimalDiaries,seasons:seasons.map(s=>({year:s.year,films:s.films.map(cleanFilm)})),entries});

const posters=buildPosterCatalog([...seasons.flatMap(s=>s.films),...Object.values(minimalDiaries).flatMap(d=>d.diary)],cache.entries,cache.generatedAt,cache.imageConfig);
writeJson(new URL('poster-catalog.json',dataDir),posters);
console.log('Poster coverage: '+JSON.stringify({total:posters.total,matched:posters.matched,available:posters.available,missing:posters.missing}));

const people=buildPeopleCatalog(ids,cache.entries,cache.generatedAt);
writeJson(new URL('people-catalog.json',dataDir),people);
const audit={schemaVersion:1,sourceCacheGeneratedAt:cache.generatedAt,total:ids.size,matched:people.matched,creditsFetched:people.creditsFetched,posterAvailable:posters.available,fieldCoverage:people.coverage,uniquePeople:Object.keys(people.people).length,cacheBytes:Buffer.byteLength(JSON.stringify(cache)),catalogBytes:Buffer.byteLength(JSON.stringify(people)),genderUnknownOrConflicting:Object.values(people.people).filter(p=>!p.gender).length};
writeJson(new URL('metadata-audit.json',dataDir),audit);
console.log('Metadata audit: '+JSON.stringify(audit));

const awards={schemaVersion:1,sourceCacheGeneratedAt:cache.generatedAt,diarySnapshots:Object.fromEntries(members.map(u=>[u,diaries[u].generatedAt])),seasons:seasons.map(s=>calculateAwards(s,members,diaries,cache.entries))};
writeJson(new URL('awards.json',dataDir),awards);
console.log('Awards generated: '+JSON.stringify(awards.seasons.map(s=>({year:s.year,categories:s.awards.length,eligible:s.awards.filter(a=>a.winners.length).length}))));
