import { readMembers } from './read-clube-members.mjs';
import { readSeasons, readJson, seasonFile, dataDir, writeJson } from '../src/clube/config.js';
import { validateSnapshot } from '../src/clube/lists.js';
import { analyzeSeasons } from '../src/clube/participation.js';

const members=readMembers();
const statuses=readJson(new URL('collection-status.json',dataDir)).seasons;
const seasons=readSeasons().map(config=>{
  const snapshot=validateSnapshot(readJson(seasonFile(config.year)),config);
  const status=statuses.find(s=>s.year===config.year&&s.sourceUrl===config.url);
  return {...snapshot,status:status?.status??'unknown'};
});
const diaries=Object.fromEntries(members.map(username=>{
  const data=readJson(new URL('../images/members/'+username+'/letterboxd-data.json',import.meta.url));
  if(typeof data.user!=='string'||data.user.toLowerCase()!==username.toLowerCase()||!Array.isArray(data.diary)||!Number.isFinite(Date.parse(data.generatedAt)))throw new Error('Invalid diary: '+username);
  return [username,data];
}));
const result=analyzeSeasons(seasons,members,diaries);
writeJson(new URL('participation.json',dataDir),result);
for(const s of result.seasons)console.log(s.year+': '+s.winners.join(', ')+' — '+s.total+'/'+s.possible+' ('+s.percentage.toFixed(1)+'%)');
