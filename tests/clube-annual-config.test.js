import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAnnualConfig,readAnnualConfig} from '../src/clube/annual-config.js';
const valid={year:2031,filmListPath:'/alice/list/club-2031/',members:[{username:'alice',name:'Alice'},{username:'bob',name:'Bób'}],trophyPath:'assets/clube/trofeu.png'};
test('annual config supports a new year, list and roster',()=>{
 const c=validateAnnualConfig(valid);
 assert.equal(c.season.url,'https://letterboxd.com/alice/list/club-2031/detail/');
 assert.deepEqual(c.displayNames,{alice:'Alice',bob:'Bób'});
 assert.equal(c.season.year,2031);
});
test('invalid years, unsafe paths, duplicate names and usernames are rejected',()=>{
 for(const bad of [{year:'2031'},{filmListPath:'https://example.com/alice/list/foo/'},{members:[{username:'a',name:'../a'}]},{members:[{username:'a',name:'A'},{username:'A',name:'B'}]},{members:[{username:'a',name:'A'},{username:'b',name:'a'}]},{trophyPath:'../../secret.png'}]){
  assert.throws(()=>validateAnnualConfig({...valid,...bad}));
 }
});
test('current root configuration is valid',()=>{assert.ok(readAnnualConfig().members.length>0);});
