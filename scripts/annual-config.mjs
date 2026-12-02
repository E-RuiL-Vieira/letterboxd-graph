import {readAnnualConfig} from '../src/clube/annual-config.js';
import {writeFileSync} from 'node:fs';
const c=readAnnualConfig();
switch(process.argv[2]){
 case 'year': console.log(c.year);break;
 case 'members': console.log(c.members.map(m=>m.username).join('\n'));break;
 case 'prepare':
  writeFileSync(new URL('../data/clube/presentation-names.json',import.meta.url),JSON.stringify(c.displayNames,null,2)+'\n');
  console.log('Annual configuration validated: '+c.year+' / '+c.members.length+' members');break;
 default: throw Error('Usage: annual-config.mjs year|members|prepare');
}
