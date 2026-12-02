// Reusable TMDB poster references: never expose API credentials.
export function posterUrl(path,size='w342'){
  return typeof path==='string'&&/^\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)&&['w342','w500','w780','original'].includes(size)?'https://image.tmdb.org/t/p/'+size+path:null;
}
export function buildPosterCatalog(films,entries,sourceCacheGeneratedAt=null){
  const unique=new Map();
  for(const f of films)if(/^film:\d+$/.test(f?.filmUid??'')&&!unique.has(f.filmUid))unique.set(f.filmUid,f);
  const items={};let matched=0,available=0;
  for(const [uid,f] of [...unique].sort(([a],[b])=>a.localeCompare(b))){
    const e=entries[uid],m=e?.status==='matched'?e.metadata:null;
    if(m)matched++;
    const thumbnail=posterUrl(m?.posterPath);if(thumbnail)available++;
    items[uid]={filmUid:uid,title:f.title??m?.title??uid,year:f.year??m?.releaseYear??null,tmdbId:m?.tmdbId??null,mediaType:m?.mediaType??null,posterPath:thumbnail?m.posterPath:null,thumbnail,large:posterUrl(m?.posterPath,'w780'),original:posterUrl(m?.posterPath,'original')};
  }
  return {schemaVersion:1,source:'TMDB',sourceCacheGeneratedAt,total:unique.size,matched,available,missing:unique.size-available,items};
}
export function posterGallery(rows,catalog,limit=12){
  const seen=new Map();
  for(const r of rows){
    if(!/^film:\d+$/.test(r?.filmUid??''))continue;
    const f=seen.get(r.filmUid)??{filmUid:r.filmUid,title:r.title??r.filmUid,year:r.year??null,viewings:0,members:new Set()};
    f.viewings++;if(r.username)f.members.add(r.username);seen.set(r.filmUid,f);
  }
  const all=[...seen.values()].map(f=>{const p=catalog?.items?.[f.filmUid]?.posterPath;return {...f,members:f.members.size,thumbnail:posterUrl(p),large:posterUrl(p,'w780')};}).sort((a,b)=>b.viewings-a.viewings||b.members-a.members||a.title.localeCompare(b.title)||a.filmUid.localeCompare(b.filmUid));
  return {total:all.length,available:all.filter(f=>f.thumbnail).length,films:all.slice(0,limit)};
}
