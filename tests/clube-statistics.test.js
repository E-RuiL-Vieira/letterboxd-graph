import test from 'node:test';
import assert from 'node:assert/strict';
import {describe,pearson,analyzeStatistics} from '../src/clube/statistics.js';
test('quartiles and Pearson guardrails',()=>{assert.equal(describe([1,2,3,4]).median,2.5);assert.equal(describe([1,2,3,4]).q1,1.75);assert.equal(pearson([1,2,3],[3,2,1]),-1);assert.equal(pearson([1,1,1],[1,2,3]),null);assert.equal(pearson([1,2],[1,2]),null);});
test('scope, rewatch, unrated, overlap and fractional diversity',()=>{
const row=(id,rating,date='2026-01-01')=>({filmUid:'film:'+id,title:'Film '+id,year:1999,rating,date});
const diaries={a:{diary:[row(1,4),row(1,5,'2026-02-01'),row(2,null)]},b:{diary:[row(1,3),row(3,2)]},c:{diary:[row(1,4)]}};
const entries={'film:1':{status:'matched',metadata:{genres:[{id:1,name:'Drama'},{id:2,name:'Comedy'}]}}};
const r=analyzeStatistics([{year:2026,films:[row(1,null)]}],['a','b','c'],diaries,entries);
const c=r.seasons[0].club;
assert.equal(c.overall.viewings,4);assert.equal(c.overall.uniqueFilms,1);assert.equal(c.pairs.values[0][1].meanAbsoluteDifference,2);assert.equal(c.consensus[0].n,3);assert.equal(c.overall.diversity.genres.effectiveDiversity,2);assert.equal(r.seasons[0].outside.overall.viewings,2);assert.equal(r.allTime.pairs.values[0][1].jaccard,1/3);assert.equal(r.allTime.overall.ratings.n,5);
});
