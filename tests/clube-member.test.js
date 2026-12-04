import test from 'node:test';
import assert from 'node:assert/strict';
import {memberView,memberHref} from '../site/clube-member.mjs';
const r=(id,rating,date='2026-01-01')=>({filmUid:'film:'+id,title:'Film '+id,year:2000,date,rating});
const input={members:['a','b'],seasons:[{year:2026,films:[r(1,4)]}],diaries:{a:{diary:[r(1,3),r(1,5,'2026-02-01'),r(2,4),r(3,2,'2025-01-01')]},b:{diary:[r(1,4)]}}};
test('member view respects scope, deduplicates rated films and does not invent missing posters',()=>{
 const a=memberView(input,{},'a','2026','both');assert.equal(a.viewings,3);assert.equal(a.films,2);assert.equal(a.meanRating,4.5);assert.equal(a.favorites[0].filmUid,'film:1');assert.equal(a.favorites[0].poster,null);assert.equal(a.pairs[0].commonFilms,1);
 assert.equal(memberView(input,{},'a','2026','club').viewings,2);assert.equal(memberView(input,{},'a','2026','outside').films,1);
 assert.equal(memberView(input,{},'a','all','allTime').films,3);assert.throws(()=>memberView(input,{},'x','all','allTime'));
 assert.match(memberHref('a+b','2026','club'),/member=a%2Bb/);
});
