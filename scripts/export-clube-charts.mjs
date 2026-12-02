// Independent chart exports from the real rendered dashboard (no slide dependency).
import {spawn} from 'node:child_process';
import {mkdir,writeFile,readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const displayNames=JSON.parse(await readFile('data/clube/presentation-names.json','utf8'));
const args=process.argv.slice(2),year=args.find(a=>/^\d{4}$/.test(a))??'2026',theme=args.includes('--dark')?'dark':'light';
if(args.some(a=>a!==year&&a!=='--dark'&&a!=='--display-names'&&a!=='--annual-package'))throw Error('Usage: node scripts/export-clube-charts.mjs [year] [--dark]');
const root=path.resolve('exports/wrapped',year,'graficos'),base='http://127.0.0.1:8766';
const server=spawn('python3',['-m','http.server','8766','--bind','127.0.0.1','--directory','_site'],{stdio:'ignore'});
const manifest={schemaVersion:1,season:Number(year),theme,pixelRatio:2,generatedAt:new Date().toISOString(),source:'Letterboxd + TMDB',files:[],warnings:[]};
const safe=s=>String(s).replace(/[^a-zA-Z0-9_-]/g,'_');
const dashboardIds=['ranking','participation-time','histogram','boxplot','scatter','jaccard','pearson','difference','consensus','categories','diversity-members','diversity-scopes','category-similarity','frequency','diversity-time','category-time','radar','violins','bias','collective-affinity','preference-matrix','exclusive','rewatches','rating-changes','decade-count','spearman','dendrogram','mds','tmdb-ratings','tmdb-popularity','tmdb-runtime','tmdb-positive','tmdb-negative','discovery-time','discovery-rate-time','discovery-ranking','discovery-rate-ranking','discovery-recent','world-map','country-ranking','category-ratings','people-ranking','people-coverage','people-table'];
const categoryIds=['categories','diversity-members','diversity-scopes','category-similarity','diversity-time','category-time','preference-matrix','discovery-time','discovery-rate-time','discovery-ranking','discovery-rate-ranking','discovery-recent','category-ratings'];
const wrappedIds=['wrapped-kpis','wrapped-calendar','wrapped-months','wrapped-ratings','wrapped-participation','wrapped-scopes','wrapped-extremes','wrapped-runtime','wrapped-popularity','wrapped-decades','wrapped-genres','wrapped-countries','wrapped-directors','wrapped-dna','wrapped-discoveries','wrapped-jaccard','wrapped-pearson','wrapped-mds','wrapped-tree','wrapped-consensus','wrapped-controversial'];
const prefFields=['genres','productionCountries','directors','decades'],prefIds=['pref-ratings','pref-heatmap','pref-frequency','pref-scatter'];
const memberIds=['profile-kpis','profile-participation','profile-ratings','profile-monthly','profile-decades','profile-diversity','profile-affinity','profile-correlation','profile-cast','profile-directors'];
let browser;
async function capture(page,id,folder,context){
 const relative=path.join(folder,safe(id)),file=path.join(root,relative+'.png');
 await mkdir(path.dirname(file),{recursive:true});
 const details=await page.evaluate(({id,context,aliases})=>{
   const source=document.getElementById(id);if(!source)throw Error('Missing chart '+id);
   const title=source.closest('article')?.querySelector('h3')?.textContent??({'wrapped-kpis':'O ano em números','profile-kpis':'Indicadores individuais','profile-participation':'Participação oficial','wrapped-discoveries':'Descobertas cinematográficas'}[id]??id);
   const stage=document.createElement('section');stage.id='export-stage';stage.className='club-page';stage.style.cssText='position:absolute;left:0;top:0;z-index:999999;width:1200px;max-width:none;margin:0;padding:32px;box-sizing:border-box;background:var(--surface);color:var(--text-light);';
   const h=document.createElement('h2');h.textContent=title;h.style.marginBottom='8px';
   const sub=document.createElement('p');sub.textContent=context;sub.style.cssText='font-size:15px;margin:0 0 22px;';
   const clone=source.cloneNode(true);clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));clone.querySelectorAll('button').forEach(n=>n.remove());clone.querySelectorAll('.club-scroll,.club-calendar-scroll').forEach(n=>n.style.overflow='visible');clone.style.maxWidth='none';
   const footer=document.createElement('p');footer.textContent='Clube do Filme · Fontes: Letterboxd e TMDB';footer.style.cssText='font-size:12px;margin:20px 0 0;';
   const rename=t=>Object.entries(aliases).reduce((s,[u,n])=>s.split(u).join(n),t);
   if(Object.keys(aliases).length){const walker=document.createTreeWalker(clone,NodeFilter.SHOW_TEXT);while(walker.nextNode())walker.currentNode.nodeValue=rename(walker.currentNode.nodeValue);sub.textContent=rename(sub.textContent);h.textContent=rename(h.textContent);for(const n of clone.querySelectorAll('[title],[aria-label]'))for(const a of ['title','aria-label'])if(n.hasAttribute(a))n.setAttribute(a,rename(n.getAttribute(a)));}
   stage.append(h,sub,clone,footer);document.body.append(stage);
   stage.style.width=Math.max(1200,clone.scrollWidth+64)+'px';
   const text=clone.innerText??clone.textContent??'',chart=clone.querySelector('svg');let vector=null;
   // Actual SVG plots only; no raster embedded in an SVG wrapper.
   if(chart&&clone.querySelectorAll('svg').length===1){
     const ns='http://www.w3.org/2000/svg',view=chart.viewBox.baseVal;
     if(view.width>0&&view.height>0){
       const original=[chart,...chart.querySelectorAll('*')],copy=chart.cloneNode(true),targets=[copy,...copy.querySelectorAll('*')];
       const props=['fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-dasharray','stroke-linecap','stroke-linejoin','opacity','color','font-family','font-size','font-weight','text-anchor','dominant-baseline'];
       original.forEach((n,i)=>{const st=getComputedStyle(n);for(const p of props){const v=st.getPropertyValue(p);if(v)targets[i].style.setProperty(p,v);}});
       const out=document.createElementNS(ns,'svg'),W=Math.max(760,view.width+48),plotH=view.height*(W-48)/view.width;
       const lines=[...clone.querySelectorAll('p,.club-legend span,.club-map-legend>span')].map(n=>n.textContent.trim()).filter(Boolean);
       const wrap=(str,max=90)=>{const a=[];let l='';for(const w of str.split(/\s+/)){if(l&&l.length+w.length+1>max){a.push(l);l=w;}else l+=(l?' ':'')+w;}if(l)a.push(l);return a;};
       const header=[...wrap(title,60),...wrap(context)],notes=lines.flatMap(l=>wrap(l)),top=22+header.length*20+16,H=top+plotH+notes.length*17+48;
       out.setAttribute('xmlns',ns);out.setAttribute('viewBox','0 0 '+W+' '+H);out.setAttribute('width',W);out.setAttribute('height',H);
       const bg=document.createElementNS(ns,'rect');bg.setAttribute('width','100%');bg.setAttribute('height','100%');bg.setAttribute('fill',getComputedStyle(stage).backgroundColor);out.append(bg);
       const add=(str,y,size,weight='normal')=>{const t=document.createElementNS(ns,'text');t.setAttribute('x','24');t.setAttribute('y',String(y));t.setAttribute('fill',getComputedStyle(stage).color);t.setAttribute('font-family','Arial, sans-serif');t.setAttribute('font-size',String(size));t.setAttribute('font-weight',weight);t.textContent=str;out.append(t);};
       header.forEach((l,i)=>add(l,24+i*20,i===0?19:13,i===0?'bold':'normal'));
       copy.setAttribute('x','24');copy.setAttribute('y',String(top));copy.setAttribute('width',String(W-48));copy.setAttribute('height',String(plotH));copy.removeAttribute('class');out.append(copy);
       notes.forEach((l,i)=>add(l,top+plotH+18+i*17,12));add('Clube do Filme · Letterboxd e TMDB',H-12,11);vector=new XMLSerializer().serializeToString(out);
     }
   }
   return {title,text,vector,empty:/^(Sem dados|Sem amostra|Nenhum filme|Sem créditos|Sem metadados)/i.test(text.trim())};
 },{id,context,aliases:args.includes('--display-names')?displayNames:{}});
 try{
   await page.evaluate(()=>document.fonts.ready);const stage=await page.$('#export-stage');assert.ok(stage);
   await stage.screenshot({path:file,type:'png'});const m=await sharp(file).metadata();assert.ok(m.width>=1200&&m.height>0,'Invalid PNG '+file);
   const record={id,title:details.title,context,png:relative+'.png',width:m.width,height:m.height,bytes:(await stat(file)).size,empty:details.empty,text:details.text.trim()};
   if(details.vector){assert.ok(!/NaN|Infinity/.test(details.vector),'Invalid SVG '+id);await writeFile(path.join(root,relative+'.svg'),details.vector);record.svg=relative+'.svg';}
   manifest.files.push(record);
 }finally{await page.evaluate(()=>document.getElementById('export-stage')?.remove());}
}
async function open(page,route){
 await page.goto(base+'/'+route,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>{const s=document.querySelector('#status')?.textContent;return s==='Dados carregados.'||s?.startsWith('Não foi possível');},{timeout:60000}).catch(async e=>{throw Error(route+' · '+await page.$eval('#status',s=>s.textContent)+' · '+e.message);});const status=await page.$eval('#status',s=>s.textContent);assert.equal(status,'Dados carregados.',route+' · '+status);await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
}
try{
 await mkdir(root,{recursive:true});
 for(let i=0;i<50;i++){try{if((await fetch(base+'/clube.html')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 const [stats,awards,input]=await Promise.all(['statistics.json','awards.json','filter-input.json'].map(async f=>JSON.parse(await readFile(path.join('_site/clube-data',f),'utf8'))));
 assert.ok(stats.seasons.some(s=>String(s.year)===year),'Unknown season '+year);manifest.displayNames=args.includes('--display-names')?displayNames:null;manifest.sourceCacheGeneratedAt=stats.sourceCacheGeneratedAt;manifest.diarySnapshots=stats.diarySnapshots;assert.equal(awards.sourceCacheGeneratedAt,stats.sourceCacheGeneratedAt,'Awards/statistics snapshots differ');
 browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-setuid-sandbox']});
 const page=await browser.newPage();await page.setViewport({width:1440,height:1000,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base+'/')||r.url().startsWith('data:')?r.continue():r.abort());
 await open(page,'clube.html');await page.select('#season',year);await page.select('#scope','both');await page.select('#category','directors');
 for(const id of dashboardIds)await capture(page,id,'coletivos/dashboard',year+' · todos os integrantes · todos os filmes · diretores');
 for(const field of ['productionCountries','genres']){await page.select('#category',field);for(const id of categoryIds)await capture(page,id,'coletivos/dashboard/'+field,year+' · todos os integrantes · todos os filmes · '+(field==='genres'?'gêneros':'países'));}
 // The annual package needs independently rendered club-only charts, never reused all-film images.
 if(args.includes('--annual-package')){await page.select('#scope','club');await page.select('#category','directors');
 for(const id of dashboardIds.filter(id=>id!=='diversity-scopes'))await capture(page,id,'coletivos/club/dashboard',year+' · todos os integrantes · apenas filmes do clube · diretores');
 for(const field of ['productionCountries','genres']){await page.select('#category',field);for(const id of categoryIds.filter(id=>id!=='diversity-scopes'))await capture(page,id,'coletivos/club/dashboard/'+field,year+' · filmes do clube · '+field);}
 await page.select('#scope','both');await page.select('#category','productionCountries');
 for(const u of input.members){await page.select('#member',u);await capture(page,'world-map','individuais/'+safe(u),year+' · '+u+' · todos os filmes · países');}
 await page.select('#member','all');}
 for(const scope of ['club','outside']){await page.select('#scope',scope);for(const id of ['histogram','boxplot','scatter','frequency','decade-count','radar'])await capture(page,id,'coletivos/'+scope,year+' · '+(scope==='club'?'dentro do clube':'fora do clube'));}
 await open(page,'clube-wrapped.html?season='+year);for(const id of wrappedIds)await capture(page,id,'coletivos/wrapped',year+' · retrospectiva coletiva · todos os filmes');
 for(const field of prefFields){await page.select('#pref-field',field);for(const id of prefIds)await capture(page,id,'coletivos/preferencias/'+field,year+' · '+field+' · coletivo');}
 if(args.includes('--annual-package')){
   await page.select('#scope','club');for(const id of wrappedIds.filter(id=>id!=='wrapped-scopes'))await capture(page,id,'coletivos/club/wrapped',year+' · retrospectiva coletiva · apenas filmes do clube');
   for(const field of prefFields){await page.select('#pref-field',field);for(const id of prefIds)await capture(page,id,'coletivos/club/preferencias/'+field,year+' · '+field+' · filmes do clube');}
 }
 for(const u of input.members){
   await open(page,'clube-member.html?'+new URLSearchParams({member:u,season:year,scope:'both'}));
   for(const id of memberIds)await capture(page,id,'individuais/'+safe(u),year+' · '+u+' · todos os filmes · gêneros');
   for(const field of ['productionCountries','directors']){await page.select('#category',field);await capture(page,'profile-diversity','individuais/'+safe(u)+'/'+field,year+' · '+u+' · '+(field==='directors'?'diretores':'países'));}
   await open(page,'clube-wrapped.html?'+new URLSearchParams({season:year,member:u}));
   await capture(page,'wrapped-share-card','individuais/'+safe(u)+'/cartao',year+' · '+u);
   for(const field of prefFields){await page.select('#pref-field',field);for(const id of ['pref-ratings','pref-frequency','pref-scatter'])await capture(page,id,'individuais/'+safe(u)+'/preferencias/'+field,year+' · '+u+' · '+field);}
   for(const id of (args.includes('--annual-package')?wrappedIds.filter(id=>!['wrapped-jaccard','wrapped-pearson','wrapped-mds','wrapped-tree','wrapped-consensus','wrapped-controversial'].includes(id)):['wrapped-calendar','wrapped-extremes','wrapped-runtime','wrapped-popularity','wrapped-dna','wrapped-discoveries','wrapped-scopes']))await capture(page,id,'individuais/'+safe(u)+'/wrapped',year+' · '+u+' · retrospectiva anual');
 }
 await open(page,'clube-wrapped.html?season='+year);const actual=awards.seasons.find(s=>String(s.year)===year);assert.equal(actual?.awards.length,24);
 for(let i=0;i<actual.awards.length;i++){const a=actual.awards[i];await page.evaluate(index=>{const card=document.querySelectorAll('.club-award-card')[index];card.id='award-export-'+index;card.querySelector('button').click();},i);await capture(page,'award-export-'+i,'gabi-de-ouro/SPOILERS/'+a.id,year+' · Gabi de Ouro · '+a.name);}
 assert.deepEqual(errors,[],'Browser errors');
 manifest.warnings.push('Galerias de pôsteres e imagens remotas ficam na fase 12.3. SVG apenas para gráficos vetoriais existentes; PNG para todos os painéis. Premiações na pasta SPOILERS.');
 await writeFile(path.join(root,'manifesto.json'),JSON.stringify(manifest,null,2)+'\n');
 await writeFile(path.join(root,'LEIA-ME.txt'),'Clube do Filme — '+year+'\nGráficos PNG em alta resolução e SVG quando disponível.\nColetivos e individuais separados. Gabi de Ouro/SPOILERS contém vencedores.\nVer manifesto.json para títulos, recortes, fontes, amostras e arquivos.\n'+manifest.warnings.join('\n')+'\n');
 console.log('Chart export: '+JSON.stringify({year,png:manifest.files.length,svg:manifest.files.filter(f=>f.svg).length,members:input.members.length,empty:manifest.files.filter(f=>f.empty).length}));
}finally{try{await browser?.close();}finally{server.kill();}}
