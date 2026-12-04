import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateParticipation,analyzeSeasons} from '../src/clube/participation.js';
import {collectList} from '../src/clube/lists.js';
const film=filmUid=>({filmUid,title:'Same title'});
const season={year:2026,films:[film('film:1'),film('film:2'),film('film:2')]};
const entry=(filmUid,date='2026-02-01',rating=null)=>({filmUid,date,rating});
const diary=(...entries)=>({generatedAt:'2026-03-01T00:00:00Z',diary:entries});
test('deduplicates, uses viewing year and UID, ignores rating, preserves ties and matrix',()=>{
 const r=calculateParticipation(season,['a','b','c'],{a:diary(entry('film:1'),entry('film:1','2026-02-03'),entry('film:2','2025-01-01')),b:diary(entry('film:2')),c:diary(entry('film:3'))});
 assert.equal(r.totalFilms,2);assert.equal(r.total,2);assert.deepEqual(r.ranking.map(m=>m.rank),[1,1,3]);assert.deepEqual(r.winners,['a','b']);assert.deepEqual(r.matrix.values,[[1,0],[0,1],[0,0]]);assert.equal(r.monthly[1].total,2);
});
test('perfect participation, unanimous films and incomplete ID reporting',()=>{
 const r=calculateParticipation(season,['a','b'],{a:diary(entry('film:1'),entry('film:2')),b:diary(entry('film:1'),entry(null),entry('film:3','bad'))});
 assert.deepEqual(r.perfectMembers,['a']);assert.deepEqual(r.unanimous,['film:1']);assert.equal(r.ranking[1].missingUid,1);assert.equal(r.ranking[1].invalidDates,1);
});
test('rejects empty season and missing member data rather than inventing zeros',()=>{
 assert.throws(()=>calculateParticipation({year:2026,films:[]},['a'],{}),/Empty season/);
 assert.throws(()=>calculateParticipation(season,['a'],{}),/Missing diary/);
});
test('reproduces the fixed Phase 1 rankings for both seasons',async()=>{
 const f=JSON.parse(readFileSync(new URL('./fixtures/clube/participation-baseline.json',import.meta.url),'utf8'));
 const seasons=[];
 for(const [year,owner,slug] of [[2025,'gabimac_','filmes-clube-do-filme-2025'],[2026,'foxdie_','clube-do-filme-wrapped-2026']]){
   const html=readFileSync(new URL('./fixtures/clube/list-'+year+'.html',import.meta.url),'utf8');
   seasons.push(await collectList({year,url:'https://letterboxd.com/'+owner+'/list/'+slug+'/detail/'},async()=>html));
 }
 const r=analyzeSeasons(seasons,f.members,f.diaries);
 for(const s of r.seasons)assert.deepEqual(Object.fromEntries(s.ranking.map(m=>[m.username,m.count])),f.expected[s.year]);
 assert.deepEqual(r.seasons.map(s=>s.total),[230,200]);
 assert.deepEqual(r.seasons.map(s=>s.winners),[['gabimac_'],['PrinceOfUnivers']]);
 assert.equal(r.comparisons.length,1);
});
