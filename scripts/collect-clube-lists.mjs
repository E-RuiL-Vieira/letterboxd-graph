import { fetchListPage, closeBrowser } from '../src/fetcher.js';
import { refreshSeason } from '../src/clube/lists.js';
import { readSeasons, readJson, seasonFile, dataDir, writeJson } from '../src/clube/config.js';

async function main(){
  const results=[];
  for(const config of readSeasons()){
    let previous;
    try{previous=readJson(seasonFile(config.year));}
    catch(error){if(error.code!=='ENOENT')throw error;}
    const result=await refreshSeason(config,fetchListPage,previous);
    if(result.error)console.warn('::warning::Season '+config.year+' list refresh failed; using last valid snapshot.');
    results.push(result);
  }
  for(const r of results)if(r.status.status==='fresh')writeJson(seasonFile(r.snapshot.year),r.snapshot);
  writeJson(new URL('collection-status.json',dataDir),{schemaVersion:1,seasons:results.map(r=>r.status)});
}
try{await main();}catch(error){console.error(error.message);process.exitCode=1;}finally{await closeBrowser();}
