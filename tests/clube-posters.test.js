import test from 'node:test';
import assert from 'node:assert/strict';
import {posterUrl,buildPosterCatalog,posterGallery} from '../site/clube-posters.mjs';
test('only valid TMDB image paths and sizes are accepted',()=>{
 assert.equal(posterUrl('/abc.jpg'),'https://image.tmdb.org/t/p/w342/abc.jpg');
 assert.equal(posterUrl('/abc.jpg','w780'),'https://image.tmdb.org/t/p/w780/abc.jpg');
 for(const p of [null,'https://other.test/a.jpg','//other.test/a.jpg','/../a.jpg','/a.jpg?token=secret','/a.svg','/a%2fb.jpg'])assert.equal(posterUrl(p),null);
 assert.equal(posterUrl('/a.jpg','../../other'),null);
});
test('catalog deduplicates films and includes missing and ambiguous matches',()=>{
 const a=buildPosterCatalog([{filmUid:'film:1',title:'One',year:2020},{filmUid:'film:1',title:'Duplicate'},{filmUid:'film:2',title:'Two'},{filmUid:'film:3',title:'Three'}],{'film:1':{status:'matched',metadata:{posterPath:'/one.jpg',tmdbId:4,mediaType:'movie'}},'film:2':{status:'ambiguous',metadata:{posterPath:'/wrong.jpg'}},'film:3':{status:'matched',metadata:{posterPath:null}}},'date');
 assert.equal(a.total,3);assert.equal(a.matched,2);assert.equal(a.available,1);assert.equal(a.missing,2);assert.equal(a.items['film:1'].title,'One');assert.equal(a.items['film:1'].large,'https://image.tmdb.org/t/p/w780/one.jpg');assert.equal(a.items['film:2'].thumbnail,null);
});
test('gallery ranks distinct films and retains missing posters',()=>{
 const rows=[{filmUid:'film:1',title:'One',username:'a'},{filmUid:'film:1',title:'One',username:'a'},{filmUid:'film:2',title:'Two',username:'a'},{filmUid:'film:2',title:'Two',username:'b'},{filmUid:'film:3',title:'Three',username:'b'}];
 const a=posterGallery(rows,{items:{'film:1':{posterPath:'/one.jpg'}}},2);
 assert.equal(a.total,3);assert.equal(a.available,1);assert.deepEqual(a.films.map(f=>f.filmUid),['film:2','film:1']);assert.equal(a.films[0].thumbnail,null);assert.equal(a.films[0].members,2);
 assert.equal(posterGallery([],{}).total,0);
});
