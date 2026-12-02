import test from 'node:test';
import assert from 'node:assert/strict';
import {planVisualAssets} from '../src/clube/visual-assets.js';
test('visual export deduplicates ordinary collections and separates movie award posters',()=>{
 const row={filmUid:'film:1',title:'A',year:2000,date:'2026-01-01',rating:5};
 const input={members:['a'],seasons:[{year:2026,films:[row]}],diaries:{a:{diary:[row]}},entries:{}};
 const posters={sourceCacheGeneratedAt:'x',items:{'film:1':{title:'A',posterPath:'/abc.jpg'},'film:2':{title:'B',posterPath:'/def.jpg'}}};
 const awards={sourceCacheGeneratedAt:'x',seasons:[{year:2026,awards:Array.from({length:29},(_,i)=>({id:String(i+1).padStart(2,'0'),name:'Award',winners:i===22?[{id:'film:2',label:'B'}]:[]}))}]};
 const a=planVisualAssets(input,posters,awards,2026);
 assert.deepEqual(a.regular.map(x=>x.filmUid),['film:1']);assert.deepEqual(a.spoilers.map(x=>x.filmUid),['film:2']);assert.equal(a.regular[0].sourceUrl,'https://image.tmdb.org/t/p/w780/abc.jpg');
 assert.throws(()=>planVisualAssets(input,posters,{...awards,sourceCacheGeneratedAt:'y'},2026));
});
