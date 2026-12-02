import test from 'node:test';
import assert from 'node:assert/strict';
import {planVisualAssets} from '../src/clube/visual-assets.js';
test('visual export deduplicates ordinary collections and separates movie award posters',()=>{
 const row={filmUid:'film:1',title:'A',year:2000,date:'2026-01-01',rating:5};
 const input={members:['a'],seasons:[{year:2026,films:[row]}],diaries:{a:{diary:[row]}},entries:{}};
 const posters={sourceCacheGeneratedAt:'x',items:{'film:1':{title:'A',posterPath:'/abc.jpg'},'film:2':{title:'B',posterPath:'/def.jpg'}}};
 const awards={sourceCacheGeneratedAt:'x',seasons:[{year:2026,awards:(["02","03","18","04","05","06","07","08","28","29","20","09","10","11","12","13","14","16","17","21","30","31","32","23","24","25","01"]).map(id=>({id,name:'Award',winners:id==='23'?[{id:'film:2',label:'B'}]:[]}))}]};
 const a=planVisualAssets(input,posters,awards,2026);
 assert.deepEqual(a.regular.map(x=>x.filmUid),['film:1']);assert.deepEqual(a.spoilers.map(x=>x.filmUid),['film:2']);assert.equal(a.regular[0].sourceUrl,'https://image.tmdb.org/t/p/w780/abc.jpg');
 assert.throws(()=>planVisualAssets(input,posters,{...awards,sourceCacheGeneratedAt:'y'},2026));
});
