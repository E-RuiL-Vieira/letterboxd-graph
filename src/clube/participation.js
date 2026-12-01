function dateIsValid(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const timestamp=Date.parse(date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0,10)===date;
}

export function calculateParticipation(season, members, diaries) {
  if (!Number.isInteger(season.year) || !Array.isArray(season.films)) throw new Error('Invalid season');
  if (!members.length || new Set(members.map(u=>u.toLowerCase())).size!==members.length) throw new Error('Empty or duplicate roster');
  const films=[...new Map(season.films.map(f=>{
    if (!/^film:\d+$/.test(f.filmUid||'')) throw new Error('Invalid season filmUid');
    return [f.filmUid,f];
  })).values()];
  if (!films.length) throw new Error('Empty season');
  const ids=new Set(films.map(f=>f.filmUid)), n=films.length;
  const firstDates=Object.create(null);
  const memberStats=members.map(username=>{
    const data=diaries[username];
    if (!data || !Array.isArray(data.diary)) throw new Error(`Missing diary: ${username}`);
    const first=new Map();
    let missingUid=0, invalidDates=0;
    for(const e of data.diary){
      if(!dateIsValid(e.date)){invalidDates++;continue;}
      if(Number(e.date.slice(0,4))!==season.year)continue;
      if(!/^film:\d+$/.test(e.filmUid||'')){missingUid++;continue;}
      if(ids.has(e.filmUid)&&(!first.has(e.filmUid)||e.date<first.get(e.filmUid)))first.set(e.filmUid,e.date);
    }
    firstDates[username]=first;
    const matched=films.filter(f=>first.has(f.filmUid)).map(f=>f.filmUid);
    return {username,count:matched.length,percentage:100*matched.length/n,perfect:matched.length===n,matched,missing:films.filter(f=>!first.has(f.filmUid)).map(f=>f.filmUid),missingUid,invalidDates,generatedAt:data.generatedAt??null};
  });
  const ranking=[...memberStats].sort((a,b)=>b.count-a.count||a.username.localeCompare(b.username));
  ranking.forEach((m,i)=>{m.rank=i&&ranking[i-1].count===m.count?ranking[i-1].rank:i+1;});
  const byFilm=films.map(f=>{
    const participants=members.filter(u=>firstDates[u].has(f.filmUid));
    return {...f,count:participants.length,percentage:100*participants.length/members.length,participants};
  });
  const total=ranking.reduce((s,m)=>s+m.count,0);
  const dates=memberStats.map(m=>m.generatedAt).filter(t=>typeof t==='string'&&Number.isFinite(Date.parse(t))).sort();
  const asOf=dates.length===members.length?dates[0]:null;
  const monthLimit=asOf===null?0:Math.max(0,Math.min(12,Number(asOf.slice(0,4))>season.year?12:Number(asOf.slice(0,4))<season.year?0:Number(asOf.slice(5,7))));
  const monthly=Array.from({length:monthLimit},(_,i)=>{
    const month=`${season.year}-${String(i+1).padStart(2,'0')}`;
    const counts=members.map(username=>({username,count:[...firstDates[username].values()].filter(d=>d.slice(0,7)<=month).length}));
    return {month,members:counts,total:counts.reduce((s,m)=>s+m.count,0)};
  });
  return {year:season.year,sourceUrl:season.sourceUrl??null,listStatus:season.status??'unknown',listCollectedAt:season.collectedAt??null,asOf,totalFilms:n,totalMembers:members.length,possible:n*members.length,total,percentage:100*total/(n*members.length),winners:ranking.filter(m=>m.rank===1&&m.count>0).map(m=>m.username),perfectMembers:ranking.filter(m=>m.perfect).map(m=>m.username),unanimous:byFilm.filter(f=>f.count===members.length).map(f=>f.filmUid),unwatched:byFilm.filter(f=>f.count===0).map(f=>f.filmUid),ranking,byFilm,matrix:{members:[...members],filmUids:films.map(f=>f.filmUid),values:members.map(u=>films.map(f=>firstDates[u].has(f.filmUid)?1:0))},monthly};
}

export function analyzeSeasons(seasons,members,diaries) {
  const results=[...seasons].sort((a,b)=>a.year-b.year).map(s=>calculateParticipation(s,members,diaries));
  const comparisons=results.slice(1).map((s,i)=>({from:results[i].year,to:s.year,members:members.map(username=>{
    const a=results[i].ranking.find(m=>m.username===username),b=s.ranking.find(m=>m.username===username);
    return {username,fromCount:a.count,toCount:b.count,countChange:b.count-a.count,percentagePointChange:b.percentage-a.percentage,rankChange:a.rank-b.rank};
  })}));
  return {schemaVersion:1,method:"unique filmUid in diary viewing year; not physical attendance",rosterPolicy:"current configured roster applied to all seasons",members:[...members],seasons:results,comparisons};
}
