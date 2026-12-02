import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPeopleCatalog,analyzePeople} from '../site/clube-people.mjs';
test('distinct works, multiple credits and repeat views are counted separately',()=>{
 const p={id:1,name:'A',gender:2},q={id:2,name:'B',gender:1},r={id:3,name:'C',gender:0};
 const entry=(cast,crew)=>({status:'matched',metadata:{creditsVersion:1,cast,crew,directors:[p]}});
 const c=buildPeopleCatalog(['film:1','film:2','film:3'],{'film:1':entry([p,p,q],[p]),'film:2':entry([p,r],[])});
 const rows=[{filmUid:'film:1',username:'a'},{filmUid:'film:1',username:'b'},{filmUid:'film:1',username:'a'},{filmUid:'film:2',username:'a'},{filmUid:'film:3',username:'a'}];
 const a=analyzePeople(rows,c);assert.equal(a.total,3);assert.equal(a.covered,2);assert.equal(a.complete,2);assert.deepEqual(a.ranking[0],{id:1,name:'A',films:2,viewings:4,members:2});
 assert.equal(analyzePeople(rows,c,'actresses').ranking[0].id,2);assert.equal(analyzePeople(rows,c,'actors').ranking.length,1);assert.equal(analyzePeople([],c).total,0);
});
test('conflicting gender codes excluded from gender-specific categories',()=>{
 const c=buildPeopleCatalog(['a','b'],{a:{status:'matched',metadata:{cast:[{id:1,name:'A',gender:1}]}},b:{status:'matched',metadata:{cast:[{id:1,name:'A',gender:2}]}}});
 assert.equal(c.people[1].gender,null);assert.deepEqual(c.films.a.actresses,[]);assert.deepEqual(c.films.b.actors,[]);
});
