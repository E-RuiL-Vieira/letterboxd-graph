import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer';

const port=8765;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','_site'],{stdio:'ignore'});
let browser;
try {
  const base='http://127.0.0.1:'+port;
  for(let i=0;i<50;i++){
    try{if((await fetch(base+'/clube.html')).ok)break;}catch{}
    await new Promise(r=>setTimeout(r,200));
  }
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-setuid-sandbox']});
  const page=await browser.newPage(),errors=[];
  // Mock external images for deterministic browser validation; production loads TMDB assets.
  await page.setRequestInterception(true);
  page.on('request',req=>{
    if(req.url().startsWith('https://image.tmdb.org/t/p/')||req.url().startsWith('https://www.themoviedb.org/assets/'))return req.respond({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><rect width="2" height="3" fill="#445566"/></svg>'});
    return req.continue();
  });
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  await page.setViewport({width:1440,height:1000});
  await page.goto(base+'/clube.html',{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Dados carregados.');
  const chartIds=['ranking','participation-time','histogram','boxplot','scatter','jaccard','pearson','difference','consensus','categories','diversity-members','diversity-scopes','category-similarity','frequency','diversity-time','category-time','radar','violins','bias','collective-affinity','preference-matrix','exclusive','rewatches','rating-changes','decade-count','spearman','dendrogram','mds','tmdb-ratings','tmdb-popularity','tmdb-runtime','tmdb-positive','tmdb-negative','discovery-time','discovery-rate-time','discovery-ranking','discovery-rate-ranking','discovery-recent','comparison-periods','comparison-coverage','comparison-diversity','comparison-decades','comparison-preferences','comparison-ratings','comparison-members','world-map','country-ranking','category-ratings','poster-gallery','people-ranking','people-coverage','people-table'];
  const inspect=()=>page.evaluate(ids=>({kpis:document.querySelector('#kpis').children.length,charts:ids.map(id=>[id,document.getElementById(id).children.length]),invalid:[...document.querySelectorAll('#dashboard svg *')].some(e=>[...e.attributes].some(a=>['x','y','cx','cy','width','height','points','d'].includes(a.name)&&/NaN|Infinity/.test(a.value))),overflow:document.documentElement.scrollWidth>innerWidth+2}),chartIds);
  const check=async()=>{const s=await inspect();assert.equal(s.kpis,4);assert.ok(s.charts.every(([,n])=>n>0),JSON.stringify(s.charts));assert.equal(s.invalid,false);assert.equal(s.overflow,false);};
  await check();
  assert.ok(await page.$('#scatter svg circle'),'Scatter must contain real data points');
  assert.ok(await page.$('#dendrogram svg path'),'Dendrogram must contain real branches');
  assert.ok(await page.$('#mds svg circle'),'MDS must contain real members');
  for(const id of ['tmdb-ratings','tmdb-popularity','tmdb-runtime'])assert.ok(await page.$('#'+id+' svg circle'),id+' must contain real films');
  assert.ok(await page.$('#discovery-time svg circle'),'Discovery time series must contain real observations');
  assert.ok(await page.$('#discovery-rate-time svg circle'),'Discovery rate series must contain real observations');
  assert.ok(await page.$('#comparison-coverage table'),'Comparison must show real sample counts');
  await page.select('#comparison-days','90');await check();
  assert.ok((await page.$eval('#comparison-periods',e=>e.textContent)).includes('90 dias'));
  await page.select('#comparison-days','365');await check();
  assert.ok(await page.$('#world-map path[data-country="BR"]'),'Map must include Brazil');
  assert.ok(await page.$('#world-map path[data-active="true"]'),'Map must include real observations');
  assert.ok(await page.$('#poster-gallery [data-film-uid]'),'Gallery must include real films');
  assert.ok(await page.$('#poster-gallery img[src^="https://image.tmdb.org/t/p/w342/"]'),'Gallery must use cached poster paths');
  await page.$eval('#poster-gallery img',img=>{img.dispatchEvent(new Event('error'));if(!img.hidden||img.parentElement.querySelector('.club-poster-fallback').hidden)throw Error('Missing poster fallback');});
  assert.ok(await page.$('#people-table table tbody tr'),'Professional ranking must contain real data');
  await page.select('#people-role','cast');await check();
  await page.select('#people-role','all');await check();
  await mkdir('preview-screenshots',{recursive:true});
  await page.screenshot({path:'preview-screenshots/desktop-dark.png',fullPage:true});
  const seasons=await page.$$eval('#season option',a=>a.map(e=>e.value));
  for(const season of seasons){
    await page.select('#season',season);
    const scopes=await page.$$eval('#scope option',a=>a.map(e=>e.value));
    for(const scope of scopes){
      await page.select('#scope',scope);
      const members=await page.$$eval('#member option',a=>a.map(e=>e.value));
      for(const member of members){
        await page.select('#member',member);
        for(const category of ['directors','productionCountries','genres']){await page.select('#category',category);await check();}
      }
    }
  }
  await page.select('#season',seasons.at(-1));await page.select('#member','all');
  const before=await page.$eval('#kpis strong',e=>e.textContent);
  for(const id of ['decade','director','country','genre']){
    const values=await page.$$eval('#'+id+' option',a=>a.map(e=>e.value));
    assert.ok(values.length>1,'No options for '+id);
    await page.select('#'+id,values[1]);await check();
    await page.click('#reset-advanced');await check();
    assert.equal(await page.$eval('#kpis strong',e=>e.textContent),before);
  }
  const decade=await page.$eval('#decade option:nth-child(2)',e=>e.value);
  const genre=await page.$eval('#genre option:nth-child(2)',e=>e.value);
  await page.select('#decade',decade);await page.select('#genre',genre);await check();
  await page.click('#reset-advanced');await check();
  await page.click('#theme');
  assert.equal(await page.$eval('html',e=>e.dataset.theme),'light');
  await check();
  await page.screenshot({path:'preview-screenshots/desktop-light.png',fullPage:true});
  await page.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:1,hasTouch:true});
  // Changing mobile emulation can reload the document; explicitly navigate and wait for data.
  await page.goto(base+'/clube.html',{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Dados carregados.' && document.querySelector('#kpis')?.children.length===4);
  if(await page.$eval('html',e=>e.dataset.theme)!=='light') await page.click('#theme');
  assert.equal(await page.$eval('html',e=>e.dataset.theme),'light');
  await check();
  await page.screenshot({path:'preview-screenshots/mobile-light.png',fullPage:true});
  const profile=await page.$eval('#member-links a',a=>a.href);
  await page.goto(profile,{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Dados carregados.');
  assert.equal(await page.evaluate(()=>document.querySelectorAll('#profile-kpis strong').length),4);
  assert.ok(await page.$eval('#profile-title',e=>e.textContent.length>0));
  assert.ok(await page.$eval('#profile-favorites',e=>e.children.length>0));
  await page.select('#season','all');assert.equal(await page.$eval('#scope',e=>e.disabled),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
  await page.screenshot({path:'preview-screenshots/member-mobile.png',fullPage:true});
  await page.goto(base+'/clube-wrapped.html',{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>{const s=document.querySelector('#status')?.textContent;return s==='Dados carregados.'||s?.startsWith('Não foi possível');}).catch(async e=>{throw Error('Wrapped · '+await page.$eval('#status',s=>s.textContent)+' · '+errors.join('; ')+' · '+e.message);});
  assert.equal(await page.$eval('#status',s=>s.textContent),'Dados carregados.');
  assert.equal(await page.evaluate(()=>document.querySelectorAll('.club-award-card').length),27);
  assert.equal(await page.evaluate(()=>document.querySelectorAll('.club-award-winner').length),0);
  for(const field of ['genres','productionCountries','directors','decades']){await page.select('#pref-field',field);for(const id of ['pref-ratings','pref-heatmap','pref-frequency','pref-scatter'])assert.ok(await page.$('#'+id+' > *'));}
  await page.click('.club-award-card:last-child button');
  assert.ok(await page.$('.club-award-winner'));
  const years=await page.$$eval('#season option',els=>els.map(e=>e.value));
  for(const y of years){await page.select('#season',y);assert.equal(await page.evaluate(()=>document.querySelectorAll('.club-award-card').length),27);assert.equal(await page.evaluate(()=>document.querySelectorAll('.club-award-winner').length),0);}
  await page.select('#member',await page.$eval('#member option:nth-child(2)',e=>e.value));await page.select('#scope','outside');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
  await page.screenshot({path:'preview-screenshots/wrapped-mobile.png',fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('Dashboard: all available season/scope/member/category combinations, both themes and mobile viewport passed.');
}finally{try{await browser?.close();}finally{server.kill();}}
