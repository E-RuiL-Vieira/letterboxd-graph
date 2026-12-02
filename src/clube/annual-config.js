import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
export function validateAnnualConfig(c){
 if(!c||!Number.isInteger(c.year)||c.year<1900||c.year>9999)throw Error('Invalid annual year');
 if(typeof c.filmListPath!=='string')throw Error('Missing filmListPath');
 const u=new URL(c.filmListPath,'https://letterboxd.com');
 const match=u.pathname.match(/^\/([A-Za-z0-9_]+)\/list\/([A-Za-z0-9_-]+)(?:\/detail)?\/?$/);
 if(u.origin!=='https://letterboxd.com'||!match||u.username||u.password||u.search||u.hash)throw Error('Invalid Letterboxd annual list path');
 if(!Array.isArray(c.members)||!c.members.length)throw Error('Missing annual members');
 const users=new Set(),names=new Set();
 for(const m of c.members){
  if(!m||typeof m.username!=='string'||!/^[A-Za-z0-9_]+$/.test(m.username)||typeof m.name!=='string'||!m.name.trim()||m.name!==m.name.trim()||m.name.length>80||/[<>:"/\\|?*\x00-\x1f]/.test(m.name)||m.name.startsWith('.')||m.name.endsWith('.')||/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(m.name))throw Error('Invalid annual member or folder name');
  const user=m.username.toLowerCase(),name=m.name.normalize('NFC').toLowerCase();
  if(users.has(user)||names.has(name))throw Error('Duplicate annual username or folder name');
  users.add(user);names.add(name);
 }
 if(typeof c.trophyPath!=='string'||!/^assets\/clube\/[A-Za-z0-9_.-]+\.png$/.test(c.trophyPath))throw Error('Invalid trophyPath');
 return {...c,season:{year:c.year,owner:match[1],url:u.origin+'/'+match[1]+'/list/'+match[2]+'/detail/'},displayNames:Object.fromEntries(c.members.map(m=>[m.username,m.name]))};
}
export function readAnnualConfig(file=process.env.CLUBE_ANNUAL_CONFIG||'clube-annual.json'){
 return validateAnnualConfig(JSON.parse(readFileSync(resolve(root,file),'utf8')));
}
