import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {readAnnualConfig} from './annual-config.js';

export const dataDir=new URL('../../data/clube/',import.meta.url);
export function readJson(file){return JSON.parse(readFileSync(file,'utf8'));}
export function readSeasons(){
  if(process.env.CLUBE_ANNUAL_CONFIG)return [readAnnualConfig().season];
  const configs=readJson(new URL('seasons.json',dataDir));
  if(!Array.isArray(configs)||!configs.length||configs.some(s=>!Number.isInteger(s.year)||s.year<1900||s.year>9999||typeof s.url!=='string')||new Set(configs.map(s=>s.year)).size!==configs.length)throw new Error('Invalid season configuration');
  return configs;
}
export function seasonFile(year){return new URL('seasons/'+year+'.json',dataDir);}
export function writeJson(file,value,{compactEntries=false}={}){
  const path=fileURLToPath(file);
  mkdirSync(dirname(path),{recursive:true});
  const tmp=path+'.tmp';
  const serialized=compactEntries&&value.entries
    ? '{\n'+Object.entries(value).map(([k,v])=>JSON.stringify(k)+': '+(k==='entries'?' {\n'+Object.entries(v).map(([id,entry])=>'  '+JSON.stringify(id)+': '+JSON.stringify(entry)).join(',\n')+'\n}':JSON.stringify(v))).join(',\n')+'\n}\n'
    : JSON.stringify(value,null,2)+'\n';
  if(compactEntries&&Buffer.byteLength(serialized)>95*1024*1024)throw new Error('TMDB cache exceeds safe GitHub file size; split cache before saving');
  writeFileSync(tmp,serialized);
  renameSync(tmp,path);
}
