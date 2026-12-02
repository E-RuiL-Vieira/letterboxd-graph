import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {planVisualAssets} from '../src/clube/visual-assets.js';
const year=process.argv[2]??'2026';if(!/^\d{4}$/.test(year))throw Error('Invalid year');
const read=async name=>JSON.parse(await readFile(path.join('data/clube',name+'.json'),'utf8'));
const [input,posters,awards,stats]=await Promise.all(['filter-input','poster-catalog','awards','statistics'].map(read));
const plan=planVisualAssets(input,posters,awards,year);
if(plan.sourceCacheGeneratedAt!==stats.sourceCacheGeneratedAt)throw Error('Different statistics snapshot');
const root=path.resolve('exports/wrapped',year,'recursos-visuais');
await mkdir(root,{recursive:true});
const MAX_BYTES=16*1024*1024;
async function retrieve(url){
 const u=new URL(url);
 if(u.origin!=='https://image.tmdb.org'||!/^\/t\/p\/(w92|w154|w185|w342|w500|w780|original)\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(u.pathname)||u.search||u.hash)throw Error('Invalid CDN path');
 for(let attempt=0;attempt<3;attempt++){
   try{
     const r=await fetch(url,{signal:AbortSignal.timeout(25000),redirect:'error'});
     if(!r.ok){await r.body?.cancel();const e=Error('HTTP '+r.status);e.permanent=r.status===404||r.status===403;throw e;}
     if(!/^image\/(jpeg|png|webp)(;|$)/i.test(r.headers.get('content-type')??'')){await r.body?.cancel();throw Error('Unexpected content type');}
     if(Number(r.headers.get('content-length'))>MAX_BYTES){await r.body?.cancel();throw Error('Image too large');}
     const chunks=[];let n=0;
     for await(const part of r.body){n+=part.length;if(n>MAX_BYTES)throw Error('Image too large');chunks.push(Buffer.from(part));}
     const raw=Buffer.concat(chunks),image=sharp(raw,{limitInputPixels:40_000_000});
     const meta=await image.metadata();if(!['jpeg','png','webp'].includes(meta.format)||!meta.width||!meta.height)throw Error('Invalid image');
     const {data,info}=await image.rotate().flatten({background:'#ffffff'}).jpeg({quality:94}).toBuffer({resolveWithObject:true});
     return {data,width:info.width,height:info.height};
   }catch(e){if(e.permanent||attempt===2)throw e;await new Promise(r=>setTimeout(r,500*2**attempt));}
 }
}
const downloaded=new Map();
async function exportGroup(items,dir){
 await mkdir(path.join(root,dir),{recursive:true});
 let cursor=0;
 const worker=async()=>{while(cursor<items.length){
   const item=items[cursor++];if(!item.sourceUrl)continue;
   try{
     if(!downloaded.has(item.sourceUrl))downloaded.set(item.sourceUrl,retrieve(item.sourceUrl));
     const image=await downloaded.get(item.sourceUrl),file=dir+'/'+item.filmUid.replace(':','-')+'.jpg';
     await writeFile(path.join(root,file),image.data);
     Object.assign(item,{status:'downloaded',file,width:image.width,height:image.height,bytes:image.data.length});
   }catch(e){item.status='download_failed';item.error=String(e.message??e).slice(0,200);}
 }};
 await Promise.all(Array.from({length:Math.min(4,items.length)},worker));
}
await exportGroup(plan.regular,'posteres');
await exportGroup(plan.spoilers,'gabi-de-ouro/SPOILERS/posteres');
const counts=items=>({total:items.length,downloaded:items.filter(x=>x.status==='downloaded').length,missing:items.filter(x=>x.status==='missing_poster').length,failed:items.filter(x=>x.status==='download_failed').length});
const context={schemaVersion:1,season:Number(year),sourceCacheGeneratedAt:plan.sourceCacheGeneratedAt,diarySnapshots:stats.diarySnapshots,source:'TMDB',attribution:'This product uses the TMDB API but is not endorsed or certified by TMDB.',requestedSize:'w780',policy:'Original poster aspect ratio preserved; JPEG re-encoded, no upscaling, missing files not replaced with generated artwork.'};
await writeFile(path.join(root,'manifesto.json'),JSON.stringify({...context,coverage:counts(plan.regular),collections:plan.collections,items:plan.regular},null,2)+'\n');
await mkdir(path.join(root,'gabi-de-ouro/SPOILERS'),{recursive:true});
await writeFile(path.join(root,'gabi-de-ouro/SPOILERS/manifesto.json'),JSON.stringify({...context,coverage:counts(plan.spoilers),collections:plan.awardCollections,items:plan.spoilers},null,2)+'\n');
await writeFile(path.join(root,'LEIA-ME.txt'),'Clube do Filme — recursos visuais '+year+'\nPôsteres por ID Letterboxd, deduplicados no catálogo regular. Manifesto organiza listas coletivas e individuais, títulos, dimensões, links de origem e cobertura. A pasta gabi-de-ouro/SPOILERS contém pôsteres dos vencedores das categorias de filmes.\n'+context.attribution+'\nVerificar permissões de uso de imagens antes de redistribuir publicamente.\n');
const report={year,regular:counts(plan.regular),spoilers:counts(plan.spoilers),collections:plan.collections.length};
console.log('Visual assets: '+JSON.stringify(report));
if(report.regular.downloaded===0&&report.regular.total>0)throw Error('No real poster downloaded; inspect manifest and network access');
