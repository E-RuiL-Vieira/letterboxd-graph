import test from 'node:test';
import assert from 'node:assert/strict';
import {rank,spearman,effective,selectRows,analyzeProfiles,cluster,mds,analyzeExternal,analyzeDiscoveries,analyzeBeforeAfter,analyzeCategoryRatings,geographicProfile} from '../site/clube-analytics.mjs';

import {worldCountries} from '../site/clube-world.mjs';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,String(a)+' != '+String(b));
test('Spearman ranks ties, inverse orders and undefined correlations',()=>{
  assert.deepEqual(rank([2,2,5,1]),[2.5,2.5,4,1]);
  close(spearman([1,2,3,4],[4,3,2,1]),-1);
  close(spearman([1,1,2,3],[4,4,5,6]),1);
  assert.equal(spearman([1,1,1],[2,3,4]),null);
  assert.equal(spearman([1,2],[2,1]),null);
  close(effective(['a','a','b','b']),2);
});
const event=(username,id,rating,date='2026-01-01',extra={})=>({username,filmUid:'film:'+id,rating,date,year:2001,...extra});
test('profiles compare matched films without self, deduplicate and detect rewatches',()=>{
  const rows=[event('a',1,1),event('a',1,4,'2026-02-01'),event('a',2,5),event('b',1,2),event('b',2,4),event('b',3,3)];
  const a=analyzeProfiles(rows,['a','b','empty']);
  close(a.profiles.a.bias,1.5);close(a.profiles.b.bias,-1.5);
  close(a.profiles.a.distance,1.5);assert.equal(a.profiles.a.paired,2);
  assert.deepEqual(a.profiles.a.changes,[3]);close(a.profiles.a.rewatchRate,1/3);
  close(a.profiles.b.exclusiveShare,1/3);assert.equal(a.profiles.empty.bias,null);
  close(a.pairs.values[0][1].jaccard,2/3);assert.equal(a.pairs.values[0][1].spearman,null);
  assert.equal(a.pairs.values[2][2].jaccard,null);
});
test('scope and advanced predicate select valid rows',()=>{
  const input={members:['a'],diaries:{a:{diary:[event('a',1,4),event('a',2,3),event('a',1,2,'2025-01-01'),event('a',1,2,'2026-02-30')]}},seasons:[{year:2026,films:[{filmUid:'film:1'}]}]};
  assert.equal(selectRows(input,'2026','club').length,1);
  assert.equal(selectRows(input,'2026','outside').length,1);
  assert.equal(selectRows(input,'2026','both',r=>r.rating>=4).length,1);
  assert.equal(selectRows(input,'all','allTime').length,3);
});
test('average linkage and MDS use Jaccard, omit empty members',()=>{
  const rows=[event('a',1,4),event('b',1,3),event('b',2,4),event('c',3,4)];
  const p=analyzeProfiles(rows,['a','b','c','empty']).pairs,t=cluster(p);
  assert.deepEqual(t.excluded,['empty']);close(t.root.height,1);
  const first=t.root.left.name?t.root.right:t.root.left;close(first.height,.5);
  const m=mds(p);assert.equal(m.points.length,3);assert.ok(m.stress<1e-8);
  const [a,b,c]=m.points;close(Math.hypot(a.x-b.x,a.y-b.y),.5);close(Math.hypot(a.x-c.x,a.y-c.y),1);
});

test('external comparisons use latest rated viewing per member, valid metadata and common scales',()=>{
  const rows=[event('a',1,1),event('a',1,5,'2026-02-01'),event('b',1,3),event('a',2,2),event('b',3,4),event('a',4,3)];
  const meta=(runtimeMinutes,popularity,voteAverage,voteCount)=>({status:'matched',metadata:{runtimeMinutes,popularity,voteAverage,voteCount}});
  const entries={'film:1':meta(90,2,6,100),'film:2':meta(120,0,8,99),'film:3':meta(0,10,10,1000),'film:4':{status:'unmatched',metadata:{runtimeMinutes:150}}};
  const a=analyzeExternal(rows,entries);
  assert.equal(a.series.publicRating.total,4);
  assert.equal(a.series.publicRating.n,2);
  assert.equal(a.series.runtime.n,2);
  assert.equal(a.series.popularity.n,3);
  const p=a.series.publicRating.points.find(p=>p.filmUid==='film:1');
  close(p.y,4);close(p.x,3);assert.equal(p.members,2);assert.equal(p.votes,100);
  assert.equal(a.positive[0].filmUid,'film:1');
  assert.equal(a.negative[0].filmUid,'film:3');
  assert.equal(a.series.publicRating.pearson,null);
  assert.equal(analyzeExternal([],entries).series.runtime.n,0);
});

test('discoveries use full historical baseline and count each category once per member and day',()=>{
  const tags=(directors,countries=[],genres=[])=>({status:'matched',metadata:{directors:directors.map(id=>({id,name:'D'+id})),productionCountries:countries.map(code=>({code,name:code})),genres:genres.map(id=>({id,name:'G'+id}))}});
  const input={members:['a','b','empty'],diaries:{
    a:{diary:[event('a',1,4,'2025-12-01'),event('a',2,4,'2026-01-01'),event('a',3,4,'2026-01-02'),event('a',4,4,'2026-01-02'),event('a',5,4,'2026-02-01'),event('a',6,4,'2026-02-02')]},
    b:{diary:[event('b',2,3,'2026-01-01')]},empty:{diary:[]}},
    seasons:[{year:2026,films:[{filmUid:'film:2'},{filmUid:'film:3'},{filmUid:'film:4'},{filmUid:'film:5'},{filmUid:'film:6'}]}],
    entries:{'film:1':tags([1],['US'],[10]),'film:2':tags([1],['US'],[10]),'film:3':tags([2,3],['FR'],[11]),'film:4':tags([2],['FR'],[11]),'film:5':tags([2],['FR'],[11])}};
  const a=analyzeDiscoveries(input,'2026','club');
  assert.equal(a.members.a.directors.discoveries,2);
  assert.equal(a.members.a.directors.viewings,5);
  assert.equal(a.members.a.directors.covered,4);
  close(a.members.a.directors.rate,.5);
  close(a.members.a.directors.coverage,.8);
  assert.equal(a.members.b.directors.discoveries,1);
  assert.equal(a.members.empty.directors.rate,null);
  assert.equal(a.overall.directors.discoveries,3);
  assert.equal(a.monthly[0].directors.discoveries,3);
  assert.equal(a.monthly[1].directors.discoveries,0);
  assert.equal(a.overall.productionCountries.discoveries,2);
  assert.equal(a.overall.genres.discoveries,2);
  const filtered=analyzeDiscoveries(input,'2026','club',r=>r.filmUid==='film:5','a');
  assert.equal(filtered.overall.directors.discoveries,0);
  assert.equal(filtered.overall.directors.rate,0);
  const individual=analyzeDiscoveries(input,'2026','club',()=>true,'b');
  assert.equal(individual.overall.directors.discoveries,1);
  assert.equal(individual.members.a.directors.discoveries,2);
  assert.equal(analyzeDiscoveries(input,'2026','club',()=>false).monthly.length,0);
});
test('discovery excludes categories seen outside the selected official film scope',()=>{
  const input={members:['a'],diaries:{a:{diary:[event('a',1,4,'2026-01-01'),event('a',2,4,'2026-02-01')]}},seasons:[{year:2026,films:[{filmUid:'film:2'}]}],entries:{'film:1':{status:'matched',metadata:{directors:[{id:1}]}},'film:2':{status:'matched',metadata:{directors:[{id:1}]}}}};
  assert.equal(analyzeDiscoveries(input,'2026','club').overall.directors.discoveries,0);
  assert.equal(analyzeDiscoveries(input,'2026','outside').overall.directors.discoveries,1);
});

test('before/after uses equal windows, deduplicates films and compares identical eligible members',()=>{
  const meta=ids=>({status:'matched',metadata:{directors:ids.map(id=>({id,name:'D'+id})),genres:ids.map(id=>({id,name:'G'+id}))}});
  const input={members:['a','b','c'],seasons:[{year:2025,films:[]}],diaries:{
    a:{diary:[event('a',1,1,'2024-12-01'),event('a',1,4,'2024-12-20'),event('a',2,4,'2024-12-21'),event('a',3,5,'2025-01-01'),event('a',4,3,'2025-01-30'),event('a',5,4,'2025-01-31')]},
    b:{diary:[event('b',1,2,'2024-12-20'),event('b',3,4,'2025-01-02'),event('b',4,4,'2025-01-03')]},
    c:{diary:[event('c',1,2,'2024-12-20'),event('c',2,2,'2024-12-22'),event('c',3,2,'2025-01-03'),event('c',4,2,'2025-01-04'),event('c',6,2,'2025-01-05')]}},
    entries:{'film:1':meta([1]),'film:2':meta([1]),'film:3':meta([2,3]),'film:4':meta([2]),'film:5':meta([4]),'film:6':meta([3])}};
  const a=analyzeBeforeAfter(input,{days:30,minFilms:2});
  assert.equal(a.reference,'2025-01-01');assert.equal(a.start,'2024-12-02');assert.equal(a.end,'2025-01-31');assert.equal(a.lastAfter,'2025-01-30');
  assert.equal(a.members[0].before.viewings,2);assert.equal(a.members[0].before.films,2);assert.equal(a.members[0].after.films,2);
  assert.deepEqual(a.fields.directors.eligible,['a','c']);assert.equal(a.fields.productionCountries.eligible.length,0);
  close(a.fields.directors.before.diversity,1);close(a.fields.directors.shift,1);
  const d2=a.fields.directors.categories.find(t=>t.id==='2');close(d2.after,(.75+.5)/2);
  close(a.ratings.before,3);close(a.ratings.after,3);
  const one=analyzeBeforeAfter(input,{days:30,minFilms:2,selected:'a'});assert.deepEqual(one.fields.directors.eligible,['a']);
  const filtered=analyzeBeforeAfter(input,{days:30,minFilms:2,match:r=>r.filmUid==='film:1'});
  assert.deepEqual(filtered.fields.directors.eligible,[]);assert.equal(filtered.fields.directors.shift,null);
  assert.equal(analyzeBeforeAfter(input,{cutoff:'2025-02-30'}).valid,false);
});

test('geographic boundaries and profiles preserve fractional counts and unmapped countries',()=>{
  assert.ok(worldCountries.length>170);
  assert.ok(['BR','US','JP','FR','GB'].every(code=>worldCountries.some(c=>c.code===code)));
  assert.ok(worldCountries.every(c=>c.path.startsWith('M')&&!/NaN|Infinity/.test(c.path)));
  const p={covered:4,total:5,coverage:.8,categories:[{id:'BR',name:'Brazil',weight:2.5,count:3},{id:'US',name:'United States',weight:1,count:1},{id:'SG',name:'Singapore',weight:.5,count:1}]};
  const a=geographicProfile(p,worldCountries);close(a.coverage,.8);
  close(a.categories.reduce((s,t)=>s+t.share,0),1);
  assert.equal(a.mapped.find(t=>t.code==='BR').share,.625);
  assert.ok(a.categories.some(t=>t.code==='SG'));assert.ok(a.mapped.length+a.unmapped.length===3);
  const absent=geographicProfile({covered:0,total:2,coverage:0,categories:[]},worldCountries);assert.deepEqual(absent.mapped,[]);
});
test('category ratings deduplicate per member, average films equally and require minimum sample',()=>{
  const rows=[event('a',1,1,'2026-01-01'),event('a',1,5,'2026-02-01'),event('b',1,3),event('a',2,2),event('b',3,3),event('a',4,5)];
  const entries=Object.fromEntries([1,2,3,4].map(id=>['film:'+id,{status:'matched',metadata:{genres:[{id:id===4?2:1,name:id===4?'Other':'Drama'}]}}]));
  const a=analyzeCategoryRatings(rows,entries,'genres');assert.equal(a.length,1);assert.equal(a[0].films,3);assert.equal(a[0].ratings,4);close(a[0].mean,3);
  assert.equal(analyzeCategoryRatings([],entries,'genres').length,0);
});
