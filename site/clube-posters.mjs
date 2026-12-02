// Reusable TMDB poster references: never expose API credentials.
const CDN='https://image.tmdb.org/t/p/';
const allowed=['w92','w154','w185','w342','w500','w780','original'];
export const DEFAULT_POSTER_CONFIG={baseUrl:CDN,posterSizes:[...allowed]};
export function posterConfiguration(config){
  const images=config?.images;
  if(images?.secure_base_url!==CDN||!Array.isArray(images.poster_sizes))throw new Error('Invalid TMDB poster configuration');
  const posterSizes=allowed.filter(s=>images.poster_sizes.includes(s));
  if(!posterSizes.length)throw new Error('No supported TMDB poster sizes');
  return {baseUrl:CDN,posterSizes};
}
export function posterUrl(path,size='w342',config=DEFAULT_POSTER_CONFIG){
  if(typeof path!=='string'||!/^\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)||!allowed.includes(size)||config?.baseUrl!==CDN||!Array.isArray(config.posterSizes))return null;
  const sizes=allowed.filter(s=>config.posterSizes.includes(s));
  if(!sizes.length)return null;
  // Prefer the requested size; otherwise choose the nearest supported width.
  const chosen=sizes.includes(size)?size:[...sizes].sort((a,b)=>Math.abs(allowed.indexOf(a)-allowed.indexOf(size))-Math.abs(allowed.indexOf(b)-allowed.indexOf(size)))[0];
  return CDN+chosen+path;
}
export function buildPosterCatalog(films,entries,sourceCacheGeneratedAt=null,imageConfig=DEFAULT_POSTER_CONFIG){
  const unique=new Map();
  for(const f of films)if(/^film:\d+$/.test(f?.filmUid??'')&&!unique.has(f.filmUid))unique.set(f.filmUid,f);
  const items={};let matched=0,available=0;
  for(const [uid,f] of [...unique].sort(([a],[b])=>a.localeCompare(b))){
    const e=entries[uid],m=e?.status==='matched'?e.metadata:null;
    if(m)matched++;
    const thumbnail=posterUrl(m?.posterPath,'w342',imageConfig);if(thumbnail)available++;
    items[uid]={filmUid:uid,title:f.title??m?.title??uid,year:f.year??m?.releaseYear??null,tmdbId:m?.tmdbId??null,mediaType:m?.mediaType??null,posterPath:thumbnail?m.posterPath:null,thumbnail,large:posterUrl(m?.posterPath,'w780',imageConfig),original:posterUrl(m?.posterPath,'original',imageConfig)};
  }
  return {schemaVersion:1,source:'TMDB',sourceCacheGeneratedAt,imageConfig,total:unique.size,matched,available,missing:unique.size-available,items};
}
export function posterGallery(rows,catalog,limit=12){
  const seen=new Map();
  for(const r of rows){
    if(!/^film:\d+$/.test(r?.filmUid??''))continue;
    const f=seen.get(r.filmUid)??{filmUid:r.filmUid,title:r.title??r.filmUid,year:r.year??null,viewings:0,members:new Set()};
    f.viewings++;if(r.username)f.members.add(r.username);seen.set(r.filmUid,f);
  }
  const all=[...seen.values()].map(f=>{const p=catalog?.items?.[f.filmUid]?.posterPath;return {...f,members:f.members.size,thumbnail:posterUrl(p,'w342',catalog?.imageConfig??DEFAULT_POSTER_CONFIG),large:posterUrl(p,'w780',catalog?.imageConfig??DEFAULT_POSTER_CONFIG)};}).sort((a,b)=>b.viewings-a.viewings||b.members-a.members||a.title.localeCompare(b.title)||a.filmUid.localeCompare(b.filmUid));
  return {total:all.length,available:all.filter(f=>f.thumbnail).length,films:all.slice(0,limit)};
}
