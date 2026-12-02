import test from 'node:test';
import assert from 'node:assert/strict';
import {rank,spearman,effective,selectRows,analyzeProfiles,cluster,mds,analyzeExternal,analyzeDiscoveries} from '../site/clube-analytics.mjs';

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
