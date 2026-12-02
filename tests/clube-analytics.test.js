import test from 'node:test';
import assert from 'node:assert/strict';
import {rank,spearman,effective,selectRows,analyzeProfiles,cluster,mds} from '../site/clube-analytics.mjs';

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
