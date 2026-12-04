import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseListPage,collectList,refreshSeason,validateSnapshot} from '../src/clube/lists.js';
const url='https://letterboxd.com/test/list/test/detail/';
const config={year:2026,url};
function page(ids,total,next=''){
  return '<meta property="og:type" content="letterboxd:list"><meta property="og:url" content="'+url+'"><meta name="description" content="A list of '+total+' films">'+ids.map((id,i)=>'<div data-list-index="'+i+'" data-item-name="Same &amp; Film (2000)" data-item-slug="film-'+id+'" data-postered-identifier=\'{"uid":"film:'+id+'","lid":"x"}\'></div>').join('')+next;
}
test('paginates, resolves canonical IDs, handles unranked lists and deduplicates',async()=>{
  const result=await collectList(config,async u=>u===url?page([1,2],3,'<a rel="next" href="/test/list/test/page/2/detail/">Next</a>'):page([2],3));
  assert.deepEqual(result.films.map(f=>f.filmUid),['film:1','film:2']);
  assert.equal(result.duplicateCount,1);
  assert.equal(result.films[0].title,'Same & Film');
  assert.equal(result.films[0].year,2000);
  validateSnapshot(result,config);
});
test('rejects challenge, missing IDs, and incomplete count',async()=>{
  assert.throws(()=>parseListPage('<title>Just a moment</title>',url));
  assert.throws(()=>parseListPage(page([1],1).replace('film:1','unknown'),url));
  await assert.rejects(collectList(config,async()=>page([1],2)),/Incomplete/);
});
test('rejects cycles and cross-list next links',async()=>{
  await assert.rejects(collectList(config,async()=>page([1],2,'<a rel="next" href="'+url+'">Next</a>')),/loop/);
  await assert.rejects(collectList(config,async()=>page([1],2,'<a rel="next" href="/test/list/other/">Next</a>')),/leaves/);
});
test('fallback preserves last valid snapshot and reports stale; first failure is fatal',async()=>{
  const previous=await collectList(config,async()=>page([1],1));
  const fail=async()=>{throw new Error('unavailable');};
  const r=await refreshSeason(config,fail,previous);
  assert.equal(r.snapshot,previous);assert.equal(r.status.status,'stale');
  await assert.rejects(refreshSeason(config,fail,null),/unavailable/);
  await assert.rejects(refreshSeason(config,fail,{...previous,films:[]}),/Invalid/);
});
for(const [year,count,owner,slug] of [[2025,51,'gabimac_','filmes-clube-do-filme-2025'],[2026,47,'foxdie_','clube-do-filme-wrapped-2026']]){
  test('parses sanitized saved list '+year,async()=>{
    const source='https://letterboxd.com/'+owner+'/list/'+slug+'/detail/';
    const html=readFileSync(new URL('./fixtures/clube/list-'+year+'.html',import.meta.url),'utf8');
    const s=await collectList({year,url:source},async()=>html);
    assert.equal(s.films.length,count);
    assert.equal(new Set(s.films.map(f=>f.filmUid)).size,count);
    if(year===2026)assert.equal(s.films.at(-1).filmUid,'film:51833');
  });
}
