import * as cheerio from 'cheerio';

export function listIdentity(value) {
  const url=new URL(value,'https://letterboxd.com');
  if(url.origin!=='https://letterboxd.com'||url.username||url.password)throw new Error('Invalid Letterboxd list URL');
  const match=url.pathname.match(/^\/([^/]+)\/list\/([^/]+)(?:\/(?:detail|page\/\d+))*\/?$/i);
  if(!match)throw new Error('Invalid list path');
  return '/'+match[1].toLowerCase()+'/list/'+match[2].toLowerCase()+'/';
}

export function normalizeFilm(attrs, position) {
  const id=JSON.parse(attrs.identifier || '{}');
  if (!/^film:\d+$/.test(id.uid || '')) throw new Error('Missing canonical filmUid');
  const name=(attrs.name || '').trim();
  if (!name) throw new Error('Missing film name');
  const match=name.match(/^(.*)\s+\((\d{4})\)$/s);
  const slug=attrs.slug || '';
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(slug)) throw new Error('Invalid film slug');
  return {position,title:match?match[1]:name,year:match?Number(match[2]):null,filmUid:id.uid,lid:id.lid||null,slug,url:`https://letterboxd.com/film/${slug}/`};
}

export function parseListPage(html, sourceUrl) {
  const $=cheerio.load(html);
  const declared=$('meta[property="og:url"]').attr('content');
  if($('meta[property="og:type"]').attr('content')!=='letterboxd:list'||!declared||listIdentity(declared)!==listIdentity(sourceUrl))throw new Error('Unexpected list page');
  const description=$('meta[name="description"]').attr('content')||'';
  const count=description.match(/\b(?:a )?list of ([\d,]+) films?\b/i);
  const reportedCount=count?Number(count[1].replaceAll(',','')):null;
  const rows=$('[data-list-index]').toArray();
  if(!rows.length)throw new Error('No list entries parsed');
  const films=rows.map((row,i)=>{
    const el=$(row);
    return normalizeFilm({identifier:el.attr('data-postered-identifier'),name:el.attr('data-item-name')||el.attr('data-item-full-display-name'),slug:el.attr('data-item-slug')},i+1);
  });
  const next=$('a[rel="next"], .paginate-next a, a.paginate-next, .pagination a.next, a.next').first().attr('href')||null;
  return {films,reportedCount,next};
}

export async function collectList(config, fetchHtml, {maxPages=100, now=()=>new Date().toISOString()}={}) {
  const identity=listIdentity(config.url);
  const visited=new Set(), signatures=new Set(), raw=[];
  let url=config.url, reportedCount=null;
  while(url){
    if(visited.has(url)||visited.size>=maxPages)throw new Error('List pagination loop or limit');
    if(listIdentity(url)!==identity)throw new Error('Pagination leaves configured list');
    visited.add(url);
    const page=parseListPage(await fetchHtml(url),config.url);
    if(reportedCount===null)reportedCount=page.reportedCount;
    else if(page.reportedCount!==null&&page.reportedCount!==reportedCount)throw new Error('List count changed during collection');
    if(reportedCount===null||reportedCount<1)throw new Error('Missing or empty reported list count');
    const signature=page.films.map(f=>f.filmUid).join(',');
    if(signatures.has(signature))throw new Error('Repeated list page');
    signatures.add(signature);
    raw.push(...page.films);
    if(raw.length>reportedCount)throw new Error('Too many list entries');
    url=page.next?new URL(page.next,url).href:null;
  }
  if(raw.length!==reportedCount)throw new Error('Incomplete list: '+raw.length+' of '+reportedCount);
  const unique=new Map();
  raw.forEach((f,i)=>{if(!unique.has(f.filmUid))unique.set(f.filmUid,{...f,position:i+1});});
  return {schemaVersion:1,year:config.year,sourceUrl:config.url,sourceType:'letterboxd',collectedAt:now(),reportedCount,duplicateCount:raw.length-unique.size,films:[...unique.values()]};
}

export function validateSnapshot(snapshot, config) {
  if(snapshot?.schemaVersion!==1||snapshot.year!==config.year||listIdentity(snapshot.sourceUrl)!==listIdentity(config.url)||!Array.isArray(snapshot.films)||!snapshot.films.length)throw new Error('Invalid season snapshot');
  const ids=new Set();
  for(const f of snapshot.films){
    if(!/^film:\d+$/.test(f.filmUid||'')||ids.has(f.filmUid)||!f.title||!f.slug||!Number.isInteger(f.position)||f.position<1)throw new Error('Invalid film in snapshot');
    ids.add(f.filmUid);
  }
  if(!Number.isInteger(snapshot.duplicateCount)||snapshot.duplicateCount<0||snapshot.reportedCount!==snapshot.films.length+snapshot.duplicateCount)throw new Error('Snapshot count mismatch');
  return snapshot;
}

export async function refreshSeason(config, fetchHtml, previous, options={}) {
  const checkedAt=(options.now||(()=>new Date().toISOString()))();
  try {
    const snapshot=await collectList(config,fetchHtml,{...options,now:()=>checkedAt});
    return {snapshot,status:{year:config.year,sourceUrl:config.url,status:'fresh',checkedAt}};
  } catch(error) {
    if(!previous)throw error;
    validateSnapshot(previous,config);
    return {snapshot:previous,status:{year:config.year,sourceUrl:config.url,status:'stale',checkedAt,reason:'refresh_failed'},error};
  }
}
