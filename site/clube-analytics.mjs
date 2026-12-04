// Phase 7: pure, deterministic analyses, shared by browser and Node tests.
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const rated=r=>Number.isFinite(r.rating)&&r.rating>=.5&&r.rating<=5;
const year=r=>Number.isInteger(Number(r.year))&&Number(r.year)>0?Number(r.year):null;
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return m;};
export function rank(values){
  const sorted=values.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v),out=Array(values.length);
  for(let i=0;i<sorted.length;){let j=i+1;while(j<sorted.length&&sorted[j].v===sorted[i].v)j++;for(let k=i;k<j;k++)out[sorted[k].i]=(i+j+1)/2;i=j;}return out;
}
export function spearman(a,b){
  if(a.length!==b.length||a.length<3||a.some(v=>!Number.isFinite(v))||b.some(v=>!Number.isFinite(v)))return null;
  const x=rank(a),y=rank(b),mx=mean(x),my=mean(y);let c=0,v=0,w=0;
  for(let i=0;i<x.length;i++){const dx=x[i]-mx,dy=y[i]-my;c+=dx*dy;v+=dx*dx;w+=dy*dy;}
  return v&&w?Math.max(-1,Math.min(1,c/Math.sqrt(v*w))):null;
}
export function selectRows(input,season,scope,match=()=>true){
  const config=input.seasons.find(s=>String(s.year)===String(season)),ids=new Set(config?.films.map(f=>f.filmUid)??[]);
  return input.members.flatMap(username=>(input.diaries[username]?.diary??[]).filter(r=>/^film:\d+$/.test(r.filmUid??'')&&typeof r.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&Number.isFinite(Date.parse(r.date))&&new Date(Date.parse(r.date)).toISOString().slice(0,10)===r.date&&(!config||(r.date.slice(0,4)===String(config.year)&&(scope==='both'||(scope==='club'?ids.has(r.filmUid):!ids.has(r.filmUid)))))&&match(r)).map(r=>({...r,username})));
}
export function effective(values){if(!values.length)return null;const counts=group(values,x=>x);return Math.exp(-[...counts.values()].reduce((s,a)=>{const p=a.length/values.length;return s+p*Math.log(p);},0));}
export function latest(rows){
  const m=new Map();for(const r of [...rows].sort((a,b)=>a.date.localeCompare(b.date))){const old=m.get(r.filmUid);if(!old||rated(r)||!rated(old))m.set(r.filmUid,r);}return m;
}
export function analyzeProfiles(rows,members){
  const per=Object.fromEntries(members.map(u=>[u,rows.filter(r=>r.username===u)]));
  const maps=Object.fromEntries(members.map(u=>[u,latest(per[u])]));
  const films=group(Object.values(maps).flatMap(m=>[...m.values()]),r=>r.filmUid);
  const profiles=Object.fromEntries(members.map(u=>{
    const rs=per[u],unique=[...maps[u].values()],deltas=[];
    for(const r of unique){if(!rated(r))continue;const others=films.get(r.filmUid).filter(o=>o.username!==u&&rated(o));if(others.length)deltas.push(r.rating-mean(others.map(o=>o.rating)));}
    const changes=[];let repeats=0;
    for(const events of group(rs,r=>r.filmUid).values()){let previous=null;for(const [i,r] of [...events].sort((a,b)=>a.date.localeCompare(b.date)).entries()){if(i>0||r.rewatch)repeats++;if(rated(r)){if(previous!==null)changes.push(r.rating-previous);previous=r.rating;}}}
    const exclusive=unique.filter(r=>films.get(r.filmUid).length===1).length;
    return [u,{viewings:rs.length,days:new Set(rs.map(r=>r.date)).size,decadeDiversity:effective(rs.map(year).filter(v=>v!==null).map(v=>Math.floor(v/10)*10)),bias:mean(deltas),distance:mean(deltas.map(Math.abs)),paired:deltas.length,exclusive,exclusiveShare:unique.length?exclusive/unique.length:null,rewatches:repeats,rewatchRate:rs.length?repeats/rs.length:null,changes}];
  }));
  const values=members.map(a=>members.map(b=>{const A=maps[a],B=maps[b],common=[...A.keys()].filter(k=>B.has(k)),paired=common.filter(k=>rated(A.get(k))&&rated(B.get(k))),union=A.size+B.size-common.length;return {commonFilms:common.length,commonRated:paired.length,jaccard:union?common.length/union:null,spearman:spearman(paired.map(k=>A.get(k).rating),paired.map(k=>B.get(k).rating))};}));
  const decades=[...group(rows.filter(r=>year(r)!==null),r=>Math.floor(year(r)/10)*10)].map(([decade,rs])=>({decade,count:rs.length})).sort((a,b)=>a.decade-b.decade);
  return {profiles,pairs:{members,values},decades};
}
// Average linkage over valid Jaccard distances. Empty members are excluded, not imputed.
export function cluster(pairs){
  const {members,values}=pairs,indices=members.map((_,i)=>i).filter(i=>values[i][i].jaccard!==null);
  const dist=(a,b)=>mean(a.flatMap(i=>b.map(j=>1-values[i][j].jaccard)));
  const nodes=indices.map(i=>({name:members[i],indices:[i],height:0}));
  while(nodes.length>1){let a=0,b=1,best=Infinity;for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const d=dist(nodes[i].indices,nodes[j].indices);if(d<best){a=i;b=j;best=d;}}const left=nodes[a],right=nodes[b];nodes.splice(b,1);nodes.splice(a,1);nodes.push({left,right,indices:[...left.indices,...right.indices],height:best});}
  return {root:nodes[0]??null,excluded:members.filter((_,i)=>!indices.includes(i))};
}
// Classical MDS: double centering + Jacobi eigendecomposition of symmetric Gram matrix.
export function mds(pairs){
  const {members,values}=pairs,ids=members.map((_,i)=>i).filter(i=>values[i][i].jaccard!==null),n=ids.length;if(!n)return {points:[],stress:null};
  const d=ids.map(i=>ids.map(j=>(1-values[i][j].jaccard)**2)),row=d.map(mean),grand=mean(row);
  const a=d.map((r,i)=>r.map((v,j)=>-.5*(v-row[i]-row[j]+grand))),v=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1:0));
  for(let k=0;k<100*n*n;k++){let p=0,q=0,max=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.abs(a[i][j])>max){max=Math.abs(a[i][j]);p=i;q=j;}if(max<1e-12)break;
    const angle=.5*Math.atan2(2*a[p][q],a[q][q]-a[p][p]),c=Math.cos(angle),s=Math.sin(angle),app=a[p][p],aqq=a[q][q],apq=a[p][q];
    for(let i=0;i<n;i++)if(i!==p&&i!==q){const x=a[i][p],y=a[i][q];a[i][p]=a[p][i]=c*x-s*y;a[i][q]=a[q][i]=s*x+c*y;}
    a[p][p]=c*c*app-2*s*c*apq+s*s*aqq;a[q][q]=s*s*app+2*s*c*apq+c*c*aqq;a[p][q]=a[q][p]=0;
    for(let i=0;i<n;i++){const x=v[i][p],y=v[i][q];v[i][p]=c*x-s*y;v[i][q]=s*x+c*y;}
  }
  const order=Array.from({length:n},(_,i)=>i).sort((i,j)=>a[j][j]-a[i][i]),coord=(i,k)=>order[k]===undefined?0:v[i][order[k]]*Math.sqrt(Math.max(0,a[order[k]][order[k]]));
  const points=ids.map((id,i)=>({name:members[id],x:coord(i,0),y:coord(i,1)}));let err=0,total=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const actual=Math.sqrt(d[i][j]),approx=Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y);err+=(actual-approx)**2;total+=actual**2;}
  return {points,stress:total?Math.sqrt(err/total):null};
}

// A film is one observation, with one latest rated entry per member.
// TMDB public ratings require a minimum vote count; other charts do not.
export function analyzeExternal(rows,entries,{minVotes=100}={}){
  const films=group([...group(rows,r=>r.username).values()].flatMap(rs=>[...latest(rs).values()]).filter(rated),r=>r.filmUid);
  const all=[...films].map(([filmUid,rs])=>{
    const m=entries[filmUid]?.status==='matched'?entries[filmUid].metadata??{}:{};
    return {filmUid,title:rs[0].title??filmUid,rating:mean(rs.map(r=>r.rating)),members:rs.length,
      runtime:Number.isFinite(m.runtimeMinutes)&&m.runtimeMinutes>0?m.runtimeMinutes:null,
      popularity:Number.isFinite(m.popularity)&&m.popularity>=0?m.popularity:null,
      publicRating:Number.isFinite(m.voteAverage)&&m.voteAverage>=0&&m.voteAverage<=10&&Number.isFinite(m.voteCount)&&m.voteCount>=minVotes?m.voteAverage/2:null,
      votes:Number.isFinite(m.voteCount)&&m.voteCount>=0?m.voteCount:null};
  });
  const series=Object.fromEntries(['publicRating','popularity','runtime'].map(key=>{
    const points=all.filter(f=>f[key]!==null).map(f=>({...f,x:f[key],y:f.rating}));
    const x=points.map(p=>p.x),y=points.map(p=>p.y),mx=mean(x),my=mean(y);
    let cov=0,vx=0,vy=0;for(let i=0;i<x.length;i++){const dx=x[i]-mx,dy=y[i]-my;cov+=dx*dy;vx+=dx*dx;vy+=dy*dy;}
    const pearson=x.length>=3&&vx&&vy?Math.max(-1,Math.min(1,cov/Math.sqrt(vx*vy))):null;
    return [key,{points,n:points.length,total:all.length,pearson,spearman:spearman(x,y)}];
  }));
  const differences=series.publicRating.points.map(p=>({...p,delta:p.y-p.x}));
  return {series,minVotes,positive:differences.filter(p=>p.delta>0).sort((a,b)=>b.delta-a.delta||a.filmUid.localeCompare(b.filmUid)),negative:differences.filter(p=>p.delta<0).sort((a,b)=>a.delta-b.delta||a.filmUid.localeCompare(b.filmUid))};
}

// Discovery = first observed encounter in a member's entire available diary.
// All events on a date are processed together because diaries lack intra-day order.
// Filters restrict reported events, never the baseline history.
export function analyzeDiscoveries(input,season,scope,match=()=>true,selected='all'){
  const fields=['directors','productionCountries','genres'];
  const history=selectRows(input,'all','allTime');
  const target=selectRows(input,season,scope,match);
  const key=r=>JSON.stringify([r.username,r.date,r.filmUid,r.rating,r.rewatch??false]);
  const wanted=new Set(target.map(key));
  const blank=()=>({viewings:0,covered:0,novelViewings:0,discoveries:0,categories:[]});
  const finish=p=>({...p,rate:p.covered?p.novelViewings/p.covered:null,coverage:p.viewings?p.covered/p.viewings:null});
  const byMember=Object.fromEntries(input.members.map(u=>[u,Object.fromEntries(fields.map(f=>[f,blank()]))]));
  const monthly=new Map();
  const overall=Object.fromEntries(fields.map(f=>[f,blank()]));
  const tags=(r,field)=>{
    const e=input.entries[r.filmUid];
    if(e?.status!=='matched')return [];
    return [...new Map((e.metadata?.[field]??[]).filter(t=>t.id!=null||t.code!=null).map(t=>[String(t.id??t.code),{id:String(t.id??t.code),name:t.name??String(t.id??t.code)}])).values()];
  };
  const add=(p,t,novel)=>{p.viewings++;if(t.length)p.covered++;if(novel.length)p.novelViewings++;};
  const record=(p,found,username,date)=>{p.discoveries+=found.size;for(const t of found.values())p.categories.push({...t,username,date});};
  for(const [u,rows] of group(history,r=>r.username)){
    const seen=Object.fromEntries(fields.map(f=>[f,new Set()]));
    for(const [date,events] of [...group(rows,r=>r.date)].sort(([a],[b])=>a.localeCompare(b))){
      const month=date.slice(0,7),inScope=events.filter(r=>wanted.has(key(r)));
      const show=selected==='all'||selected===u;
      if(show&&inScope.length&&!monthly.has(month))monthly.set(month,Object.fromEntries(fields.map(f=>[f,blank()])));
      for(const field of fields){
        const found=new Map();
        for(const r of inScope){
          const t=tags(r,field),novel=t.filter(t=>!seen[field].has(t.id));
          add(byMember[u][field],t,novel);
          if(show){add(overall[field],t,novel);add(monthly.get(month)[field],t,novel);}
          for(const tag of novel)found.set(tag.id,tag);
        }
        record(byMember[u][field],found,u,date);
        if(show&&inScope.length){record(overall[field],found,u,date);record(monthly.get(month)[field],found,u,date);}
        for(const r of events)for(const t of tags(r,field))seen[field].add(t.id);
      }
    }
  }
  return {overall:Object.fromEntries(fields.map(f=>[f,finish(overall[f])])),members:Object.fromEntries(input.members.map(u=>[u,Object.fromEntries(fields.map(f=>[f,finish(byMember[u][f])]))])),monthly:[...monthly].sort(([a],[b])=>a.localeCompare(b)).map(([month,p])=>({month,...Object.fromEntries(fields.map(f=>[f,finish(p[f])]))}))};
}

// Phase 7.5: compare equally long calendar windows around a configurable reference.
// Each member contributes one film per period; group aggregates weight members equally.
const comparisonFields=['directors','productionCountries','genres','decades'];
const isoDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString().slice(0,10)===v;
function shiftDays(date,days){return new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);}
function comparisonProfile(films,entries,field){
  const counts=new Map();let covered=0;
  for(const r of films){
    const y=year(r),e=entries[r.filmUid];
    const tags=field==='decades'?(y===null?[]:[{id:String(Math.floor(y/10)*10),name:Math.floor(y/10)*10+'s'}]):e?.status==='matched'?(e.metadata?.[field]??[]):[];
    const unique=new Map(tags.filter(t=>t.id!=null||t.code!=null).map(t=>[String(t.id??t.code),t]));
    if(!unique.size)continue;
    covered++;
    for(const [id,t] of unique){const old=counts.get(id)??{id,name:t.name??id,weight:0};old.weight+=1/unique.size;counts.set(id,old);}
  }
  const categories=[...counts.values()].map(t=>({...t,share:t.weight/covered})).sort((a,b)=>b.share-a.share||a.id.localeCompare(b.id));
  return {covered,total:films.length,coverage:films.length?covered/films.length:null,diversity:covered?Math.exp(-categories.reduce((s,t)=>s+t.share*Math.log(t.share),0)):null,categories};
}
function comparisonSummary(rows,entries){
  const films=[...latest(rows).values()],ys=films.map(year).filter(v=>v!==null).sort((a,b)=>a-b),ratings=films.filter(rated).map(r=>r.rating);
  return {viewings:rows.length,films:films.length,rated:ratings.length,meanRating:mean(ratings),yearCount:ys.length,medianYear:ys.length?(ys[Math.floor((ys.length-1)/2)]+ys[Math.ceil((ys.length-1)/2)])/2:null,profiles:Object.fromEntries(comparisonFields.map(f=>[f,comparisonProfile(films,entries,f)]))};
}
export function analyzeBeforeAfter(input,{cutoff,days=365,minFilms=20,match=()=>true,selected='all'}={}){
  const earliest=Math.min(...input.seasons.map(s=>Number(s.year)).filter(y=>Number.isInteger(y)&&y>=1000&&y<=9998));
  const reference=cutoff??(Number.isFinite(earliest)?String(earliest)+'-01-01':null);
  if(!isoDate(reference)||!Number.isInteger(days)||days<1||days>3650||!Number.isInteger(minFilms)||minFilms<1)return {valid:false};
  const start=shiftDays(reference,-days),end=shiftDays(reference,days);
  const history=selectRows(input,'all','allTime'),names=input.members.filter(u=>selected==='all'||selected===u);
  const memberRows=group(history,r=>r.username);
  const members=names.map(username=>{
    const all=memberRows.get(username)??[],rows=all.filter(match),dates=all.map(r=>r.date).sort();
    const before=comparisonSummary(rows.filter(r=>r.date>=start&&r.date<reference),input.entries);
    const after=comparisonSummary(rows.filter(r=>r.date>=reference&&r.date<end),input.entries);
    return {username,before,after,firstDate:dates[0]??null,lastDate:dates.at(-1)??null,spansWindows:!!dates.length&&dates[0]<=start&&dates.at(-1)>=shiftDays(end,-1)};
  });
  const fields=Object.fromEntries(comparisonFields.map(field=>{
    const eligible=members.filter(m=>m.before.profiles[field].covered>=minFilms&&m.after.profiles[field].covered>=minFilms);
    const combined=side=>{
      const counts=new Map();
      for(const m of eligible)for(const t of m[side].profiles[field].categories){
        const old=counts.get(t.id)??{id:t.id,name:t.name,share:0};old.share+=t.share/eligible.length;counts.set(t.id,old);
      }
      return {diversity:mean(eligible.map(m=>m[side].profiles[field].diversity)),coverage:mean(eligible.map(m=>m[side].profiles[field].coverage)),categories:[...counts.values()]};
    };
    const before=combined('before'),after=combined('after'),a=new Map(before.categories.map(t=>[t.id,t])),b=new Map(after.categories.map(t=>[t.id,t]));
    const categories=[...new Set([...a.keys(),...b.keys()])].map(id=>({id,name:(a.get(id)??b.get(id)).name,before:a.get(id)?.share??0,after:b.get(id)?.share??0})).sort((x,y)=>Math.abs(y.after-y.before)-Math.abs(x.after-x.before)||x.id.localeCompare(y.id));
    return [field,{eligible:eligible.map(m=>m.username),before,after,categories,shift:eligible.length?categories.reduce((s,t)=>s+Math.abs(t.after-t.before),0)/2:null}];
  }));
  const paired=key=>{const e=members.filter(m=>m.before[key==='meanRating'?'rated':'yearCount']>=minFilms&&m.after[key==='meanRating'?'rated':'yearCount']>=minFilms);return {eligible:e.map(m=>m.username),before:mean(e.map(m=>m.before[key])),after:mean(e.map(m=>m.after[key]))};};
  return {valid:true,reference,start,end,lastBefore:shiftDays(reference,-1),lastAfter:shiftDays(end,-1),days,minFilms,members,fields,ratings:paired('meanRating'),years:paired('medianYear')};
}

// Phase 7.6: category ratings from one latest valid rating per member and film.
// Average per film first, then weight distinct films equally within each category.
export function analyzeCategoryRatings(rows,entries,field,{minFilms=3}={}){
  const unique=[...group(rows,r=>r.username).values()].flatMap(rs=>[...latest(rs).values()]).filter(rated);
  const films=group(unique,r=>r.filmUid),categories=new Map();
  for(const [id,rs] of films){
    const e=entries[id];if(e?.status!=='matched')continue;
    const tags=new Map((e.metadata?.[field]??[]).filter(t=>t.id!=null||t.code!=null).map(t=>[String(t.id??t.code),t]));
    for(const [key,t] of tags){
      const old=categories.get(key)??{id:key,name:t.name??key,ratings:[],members:0};
      old.ratings.push(mean(rs.map(r=>r.rating)));old.members+=rs.length;categories.set(key,old);
    }
  }
  return [...categories.values()].map(t=>({id:t.id,name:t.name,films:t.ratings.length,mean:mean(t.ratings),ratings:t.members})).filter(t=>t.films>=minFilms).sort((a,b)=>b.mean-a.mean||b.films-a.films||a.id.localeCompare(b.id));
}
export function geographicProfile(profile,world){
  const codes=new Set(world.map(c=>c.code).filter(Boolean));
  const categories=profile.categories.map(c=>({...c,code:String(c.id).toUpperCase(),share:profile.covered?c.weight/profile.covered:null}));
  return {categories,mapped:categories.filter(c=>codes.has(c.code)),unmapped:categories.filter(c=>!codes.has(c.code)),coverage:profile.coverage,covered:profile.covered,total:profile.total};
}


/** Preference ratings: latest valid rating per member and film; frequency: fractional tags per viewing. */
export const preferenceFields=['genres','productionCountries','directors','decades'];
export function analyzePreferences(rows,entries,field='genres',minFilms=5){
 if(!preferenceFields.includes(field))throw Error('Invalid preference field');
 const tags=r=>{
  if(field==='decades'){const y=year(r);return y===null?[]:[{id:String(Math.floor(y/10)*10),name:Math.floor(y/10)*10+'s'}];}
  const e=entries[r.filmUid];return e?.status==='matched'&&!e.stale?[...new Map((e.metadata?.[field]??[]).filter(t=>t.id!=null||t.code!=null).map(t=>[String(t.id??t.code),{id:String(t.id??t.code),name:t.name??String(t.id??t.code)}])).values()]:[];
 };
 const frequencies=new Map(),ratings=new Map();let covered=0;
 for(const r of rows){const ts=tags(r);if(!ts.length)continue;covered++;for(const t of ts){const c=frequencies.get(t.id)??{...t,weight:0};c.weight+=1/ts.length;frequencies.set(t.id,c);}}
 const unique=[...group(rows,r=>r.username).values()].flatMap(rs=>[...latest(rs).values()]).filter(rated);
 for(const r of unique)for(const t of tags(r)){const c=ratings.get(t.id)??{...t,ratings:[],films:new Set()};c.ratings.push(r.rating);c.films.add(r.filmUid);ratings.set(t.id,c);}
 const categories=[...new Set([...frequencies.keys(),...ratings.keys()])].map(id=>{
  const f=frequencies.get(id),r=ratings.get(id),n=r?.films.size??0;
  return {id,name:f?.name??r?.name??id,frequency:covered?(f?.weight??0)/covered:null,films:n,ratings:r?.ratings.length??0,mean:n>=minFilms?mean(r.ratings):null};
 }).sort((a,b)=>(b.frequency??0)-(a.frequency??0)||a.name.localeCompare(b.name));
 return {total:rows.length,covered,coverage:rows.length?covered/rows.length:null,rated:unique.length,mean:mean(unique.map(r=>r.rating)),categories};
}
