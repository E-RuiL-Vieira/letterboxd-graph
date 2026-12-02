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
