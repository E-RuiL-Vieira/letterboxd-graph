import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const dataDir=new URL('../../data/clube/',import.meta.url);
export function readJson(file){return JSON.parse(readFileSync(file,'utf8'));}
export function readSeasons(){
  const configs=readJson(new URL('seasons.json',dataDir));
  if(!Array.isArray(configs)||!configs.length||configs.some(s=>!Number.isInteger(s.year)||s.year<1900||s.year>9999||typeof s.url!=='string')||new Set(configs.map(s=>s.year)).size!==configs.length)throw new Error('Invalid season configuration');
  return configs;
}
export function seasonFile(year){return new URL('seasons/'+year+'.json',dataDir);}
export function writeJson(file,value){
  const path=fileURLToPath(file);
  mkdirSync(dirname(path),{recursive:true});
  const tmp=path+'.tmp';
  writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');
  renameSync(tmp,path);
}
