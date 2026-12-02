import {calculateParticipation} from './participation.js';
import {describe,pearson} from './statistics.js';
import {selectRows,latest} from '../../site/clube-analytics.mjs';
import {buildPeopleCatalog,analyzePeople} from '../../site/clube-people.mjs';

// Provisional, explicit thresholds; configurable for later validation.
export const defaultAwardRules=Object.freeze({minFilms:20,minCoverage:.7,minPairRatings:10,minPeerRatings:10,minConditional:5,minFilmRatings:4,minPublicVotes:100,lowRating:2.5,highRating:4,minPersonFilms:3,lowPopularityQuantile:.25});
export const awardDefinitions=[
 ['01',"Membro de Ouro",'max','filmes da lista oficial'],
 ['02',"Maior Desocupado",'max','minutos conhecidos'],
 ['03',"Maior Desocupado (em dias)",'max','dias ativos'],
 ['04',"Maior Diversidade de décadas",'max','diversidade efetiva de décadas'],
 ['05',"Maior Diversidade de países",'max','diversidade efetiva de países'],
 ['06',"Maior Diversidade de gêneros",'max','diversidade efetiva de gêneros'],
 ['07',"Fã De Filme Velho",'min','ano mediano'],
 ['08',"Cérebro de TIktok",'max','ano mediano'],
 ['09',"Almas Gêmeas",'max','Pearson'],
 ['10',"Os Inseparáveis",'max','Jaccard'],
 ['11',"Arqui-inimigos",'min','Pearson'],
 ['12',"Advogado do Diabo",'max','diferença média positiva em filmes mal avaliados pelos pares'],
 ['13',"Pior Gosto",'min','diferença média negativa em filmes bem avaliados pelos pares'],
 ['14',"Inimigo do Consenso",'max','diferença absoluta média'],
 ['15',"O Equilibrado",'min','desvio padrão amostral'],
 ['16',"Mau Coração",'min','diferença média negativa'],
 ['17',"Bom Coração",'max','diferença média positiva'],
 ['18',"Maior taxa de revisualizações",'max','proporção de revisualizações'],
 ['19',"Ator Mais Presente",'max','filmes distintos'],
 ['20',"Gosto mais cult",'min','popularidade mediana TMDB'],
 ['21',"Gosto mais próximo",'min','diferença absoluta média'],
 ['22',"Fã",'max','maior proporção ponderada por diretor'],
 ['23',"Cult Classic",'max','nota média do clube em filmes pouco populares'],
 ['24',"Injustiçado pelo Público",'max','diferença positiva clube menos TMDB'],
 ['25',"Superestimado pelo Público",'min','diferença negativa clube menos TMDB'],
 ['26',"Atriz Mais Presente",'max','filmes distintos'],
 ['27',"Profissional mais frequente no repertório",'max','filmes distintos por profissional'],
 ['28',"Menor duração mediana",'min','duração mediana em minutos'],
 ['29',"Maior duração mediana",'max','duração mediana em minutos']
].map(([id,name,direction,unit])=>({id,name,direction,unit}));
const validRating=x=>Number.isFinite(x)&&x>=.5&&x<=5;
const year=r=>Number.isInteger(Number(r.year))&&Number(r.year)>0?Number(r.year):null;
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const group=(rs,key)=>{const m=new Map();for(const r of rs){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return m;};
const quantile=(a,p)=>{if(!a.length)return null;const s=[...a].sort((a,b)=>a-b),i=(s.length-1)*p;return s[Math.floor(i)]+(s[Math.ceil(i)]-s[Math.floor(i)])*(i%1);};
const metadata=(r,entries)=>entries[r.filmUid]?.status==='matched'&&!entries[r.filmUid].stale?entries[r.filmUid].metadata??{}:{};
function diversity(rows,tags){
 const counts=new Map();let n=0;
 for(const r of rows){const keys=[...new Set(tags(r).filter(x=>x!=null).map(String))];if(!keys.length)continue;n++;for(const k of keys)counts.set(k,(counts.get(k)??0)+1/keys.length);}
 const weights=[...counts.values()].map(v=>v/n);
 return {n,total:rows.length,effective:n?Math.exp(-weights.reduce((s,p)=>s+p*Math.log(p),0)):null,concentration:n?Math.max(...weights):null};
}
const candidate=(id,label,value,n,total,extra={})=>({id,label,value,n,total,coverage:total?n/total:null,...extra});
function result(def,rows){
 const eligible=rows.filter(x=>Number.isFinite(x.value));
 eligible.sort((a,b)=>(def.direction==='min'?a.value-b.value:b.value-a.value)||a.id.localeCompare(b.id));
 const best=eligible[0]?.value;
 const winners=eligible.filter(x=>Math.abs(x.value-best)<=1e-9);
 return {...def,status:winners.length?'eligible':'insufficient_data',eligibleCount:eligible.length,winners,ranking:eligible.filter((x,i)=>i<10||Math.abs(x.value-best)<=1e-9)};
}
export function calculateAwards(season,members,diaries,entries,options={}){
 const rules={...defaultAwardRules,...options};
 const input={members,diaries,seasons:[season]},history=selectRows(input,'all','allTime'),rows=selectRows(input,String(season.year),'both');
 const lists=Object.fromEntries(awardDefinitions.map(d=>[d.id,[]]));
 const put=(id,c)=>lists[id].push(c);
 const eligible=(n,total,min=rules.minFilms)=>n>=min&&total>0&&n/total>=rules.minCoverage;
 const per=Object.fromEntries(members.map(u=>[u,rows.filter(r=>r.username===u)]));
 const maps=Object.fromEntries(members.map(u=>[u,latest(per[u])]));
 const films=group(Object.values(maps).flatMap(m=>[...m.values()]),r=>r.filmUid);
 const p=calculateParticipation(season,members,diaries);
 for(const r of p.ranking)if(r.count>0)put('01',candidate(r.username,r.username,r.count,r.count,p.totalFilms));
 const peopleCatalog=buildPeopleCatalog([...films.keys()],Object.fromEntries(Object.entries(entries).filter(([,e])=>!e.stale)));
 for(const u of members){
  const rs=per[u],us=[...maps[u].values()],ratings=us.filter(r=>validRating(r.rating));
  const add=(id,value,n,total,extra)=>put(id,candidate(u,u,value,n,total,extra));
  const sample=(key,source=us)=>source.map(r=>metadata(r,entries)[key]).filter(v=>Number.isFinite(v)&&(key==='runtimeMinutes'?v>0:v>=0));
  const durations=sample('runtimeMinutes',rs);if(eligible(durations.length,rs.length))add('02',durations.reduce((a,b)=>a+b,0),durations.length,rs.length);
  if(rs.length)add('03',new Set(rs.map(r=>r.date)).size,rs.length,rs.length);
  const years=us.map(year).filter(v=>v!==null);
  if(eligible(years.length,us.length)){add('07',quantile(years,.5),years.length,us.length);add('08',quantile(years,.5),years.length,us.length);}
  for(const [id,field] of [['04','decades'],['05','productionCountries'],['06','genres'],['22','directors']]){
   const d=diversity(us,r=>field==='decades'?(year(r)===null?[]:[Math.floor(year(r)/10)*10]):(metadata(r,entries)[field]??[]).map(t=>t.id??t.code));
   if(eligible(d.n,d.total))add(id,id==='22'?d.concentration:d.effective,d.n,d.total);
  }
  if(ratings.length>=rules.minFilms)add('15',describe(ratings.map(r=>r.rating)).sd,ratings.length,us.length);
  const residual=[];
  for(const r of ratings){const other=films.get(r.filmUid).filter(o=>o.username!==u&&validRating(o.rating));if(other.length){const peer=mean(other.map(o=>o.rating));residual.push({peer,delta:r.rating-peer});}}
  if(residual.length>=rules.minPeerRatings){
   const signed=mean(residual.map(r=>r.delta)),absolute=mean(residual.map(r=>Math.abs(r.delta)));
   add('14',absolute,residual.length,ratings.length);add('21',absolute,residual.length,ratings.length);
   if(signed<0)add('16',signed,residual.length,ratings.length);if(signed>0)add('17',signed,residual.length,ratings.length);
  }
  const low=residual.filter(r=>r.peer<=rules.lowRating),high=residual.filter(r=>r.peer>=rules.highRating),positive=mean(low.map(r=>r.delta)),negative=mean(high.map(r=>r.delta));
  if(low.length>=rules.minConditional&&positive>0)add('12',positive,low.length,residual.length);
  if(high.length>=rules.minConditional&&negative<0)add('13',negative,high.length,residual.length);
  const seen=new Set();let repeats=0;
  for(const r of history.filter(r=>r.username===u&&Number(r.date.slice(0,4))<=season.year).sort((a,b)=>a.date.localeCompare(b.date))){
   if(Number(r.date.slice(0,4))===season.year&&(r.rewatch||seen.has(r.filmUid)))repeats++;
   seen.add(r.filmUid);
  }
  if(rs.length>=rules.minFilms&&repeats>0)add('18',repeats/rs.length,rs.length,rs.length,{rewatches:repeats});
  const pop=sample('popularity'),runtime=sample('runtimeMinutes');
  if(eligible(pop.length,us.length))add('20',quantile(pop,.5),pop.length,us.length);
  if(eligible(runtime.length,us.length)){add('28',quantile(runtime,.5),runtime.length,us.length);add('29',quantile(runtime,.5),runtime.length,us.length);}
 }
 for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
  const a=members[i],b=members[j],A=maps[a],B=maps[b],common=[...A.keys()].filter(k=>B.has(k)),rated=common.filter(k=>validRating(A.get(k).rating)&&validRating(B.get(k).rating)),union=A.size+B.size-common.length;
  const id=JSON.stringify([a,b]),label=a+' + '+b;
  if(A.size>=rules.minPairRatings&&B.size>=rules.minPairRatings&&common.length>0)put('10',candidate(id,label,common.length/union,common.length,union,{members:[a,b]}));
  if(rated.length>=rules.minPairRatings){const r=pearson(rated.map(k=>A.get(k).rating),rated.map(k=>B.get(k).rating));if(r!==null){const c=candidate(id,label,r,rated.length,common.length,{members:[a,b]});put('09',c);put('11',c);}}
 }
 const popularities=[...films.values()].map(rs=>metadata(rs[0],entries).popularity).filter(v=>Number.isFinite(v)&&v>=0);
 const cutoff=popularities.length>=rules.minFilms?quantile(popularities,rules.lowPopularityQuantile):null;
 for(const [uid,rs] of films){
  const rated=rs.filter(r=>validRating(r.rating));if(rated.length<rules.minFilmRatings)continue;
  const score=mean(rated.map(r=>r.rating)),m=metadata(rs[0],entries),label=rs[0].title??uid;
  if(cutoff!==null&&Number.isFinite(m.popularity)&&m.popularity>=0&&m.popularity<=cutoff)put('23',candidate(uid,label,score,rated.length,members.length,{popularity:m.popularity,popularityCutoff:cutoff}));
  if(Number.isFinite(m.voteAverage)&&m.voteAverage>=0&&m.voteAverage<=10&&Number.isFinite(m.voteCount)&&m.voteCount>=rules.minPublicVotes){
   const delta=score-m.voteAverage/2,c=candidate(uid,label,delta,rated.length,members.length,{clubRating:score,publicRating:m.voteAverage/2,publicVotes:m.voteCount});
   if(delta>0)put('24',c);if(delta<0)put('25',c);
  }
 }
 for(const [id,role] of [['19','actors'],['26','actresses'],['27','all']]){
  const r=analyzePeople(rows,peopleCatalog,role);
  for(const person of r.ranking)if(person.films>=rules.minPersonFilms)put(id,candidate(String(person.id),person.name,person.films,r.covered,r.total,{personId:person.id,viewings:person.viewings,members:person.members}));
 }
 return {year:season.year,asOf:p.asOf,memberCount:members.length,viewings:rows.length,distinctFilms:films.size,rules,popularityCutoff:cutoff,awards:awardDefinitions.map(d=>result(d,lists[d.id]))};
}
