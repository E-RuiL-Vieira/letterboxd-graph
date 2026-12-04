import {selectRows,latest,analyzeProfiles,analyzeDiscoveries,cluster,mds} from './clube-analytics.mjs';
import {posterGallery} from './clube-posters.mjs';
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const year=r=>Number.isInteger(Number(r.year))&&Number(r.year)>0?Number(r.year):null;
const validRating=v=>Number.isFinite(v)&&v>=.5&&v<=5;
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return m;};
export function wrappedSummary(input,posters,season,scope='both',member='all'){
 if(!input.seasons.some(s=>String(s.year)===String(season)))throw Error('Temporada inválida');
 if(member!=='all'&&!input.members.includes(member))throw Error('Integrante inválido');
 const all=selectRows(input,String(season),scope),rows=member==='all'?all:all.filter(r=>r.username===member);
 const unique=[...latest(rows).values()],meta=r=>input.entries[r.filmUid]?.metadata??{};
 const years=unique.filter(r=>year(r)!==null),old=years.length?Math.min(...years.map(year)):null,newest=years.length?Math.max(...years.map(year)):null;
 const runtime=unique.map(r=>meta(r).runtimeMinutes).filter(v=>Number.isFinite(v)&&v>0),pop=unique.map(r=>meta(r).popularity).filter(v=>Number.isFinite(v)&&v>=0);
 const bounds=[0,1,5,10,25,50,100],popularity=bounds.map((v,i)=>({label:i===bounds.length-1?'100+':v+'–'+bounds[i+1],value:pop.filter(p=>p>=v&&(i===bounds.length-1||p<bounds[i+1])).length}));
 const daily=Object.fromEntries([...group(rows,r=>r.date)].map(([d,rs])=>[d,rs.length]));
 const months=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=>({label:m,value:rows.filter(r=>r.date.slice(5,7)===m).length}));
 const pairs=analyzeProfiles(all,input.members).pairs;
 const per=Object.fromEntries(input.members.map(u=>[u,latest(all.filter(r=>r.username===u))]));
 const ratedRows=Object.values(per).flatMap(m=>[...m.values()]).filter(r=>validRating(r.rating));
 const selectedRatings=member==='all'?ratedRows:ratedRows.filter(r=>r.username===member);
 const consensus=[...group(ratedRows,r=>r.filmUid)].filter(([,rs])=>rs.length>=3).map(([id,rs])=>{const avg=mean(rs.map(r=>r.rating));return {id,title:rs[0].title,n:rs.length,mean:avg,sd:Math.sqrt(rs.reduce((s,r)=>s+(r.rating-avg)**2,0)/(rs.length-1))};});
 return {season:Number(season),scope,member,viewings:rows.length,films:unique.length,days:Object.keys(daily).length,rated:selectedRatings.length,meanRating:mean(selectedRatings.map(r=>r.rating)),daily,months,oldest:years.filter(r=>year(r)===old),newest:years.filter(r=>year(r)===newest),runtimeMean:mean(runtime),runtimeCount:runtime.length,popularity,popCount:pop.length,posters:posterGallery(rows,posters,12),pairs,tree:cluster(pairs),map:mds(pairs),consensus:consensus.slice().sort((a,b)=>a.sd-b.sd||a.id.localeCompare(b.id)).slice(0,5),controversial:consensus.slice().sort((a,b)=>b.sd-a.sd||a.id.localeCompare(b.id)).slice(0,5)};
}
