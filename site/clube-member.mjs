import {selectRows,latest,analyzeProfiles} from './clube-analytics.mjs';
import {posterUrl,DEFAULT_POSTER_CONFIG} from './clube-posters.mjs';
const rating=r=>Number.isFinite(r.rating)&&r.rating>=.5&&r.rating<=5;
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
export function memberView(input,posters,username,season,scope){
 if(!input.members.includes(username))throw Error('Integrante não encontrado');
 if(season!=='all'&&!input.seasons.some(s=>String(s.year)===String(season)))throw Error('Temporada inválida');
 const rows=selectRows(input,season,season==='all'?'allTime':scope),mine=rows.filter(r=>r.username===username),unique=[...latest(mine).values()],rated=unique.filter(rating);
 const monthly=new Map(),decades=new Map();
 for(const r of mine){const month=r.date.slice(0,7);monthly.set(month,(monthly.get(month)??0)+1);}
 for(const r of unique){const y=Number(r.year);if(Number.isInteger(y)&&y>0){const d=Math.floor(y/10)*10;decades.set(d,(decades.get(d)??0)+1);}}
 const favorites=[...rated].sort((a,b)=>b.rating-a.rating||b.date.localeCompare(a.date)||a.filmUid.localeCompare(b.filmUid)).slice(0,12).map(r=>({...r,poster:posterUrl(posters?.items?.[r.filmUid]?.posterPath,'w342',posters?.imageConfig??DEFAULT_POSTER_CONFIG)}));
 const profiles=analyzeProfiles(rows,input.members),i=input.members.indexOf(username);
 const pairs=input.members.filter(u=>u!==username).map(u=>({username:u,...profiles.pairs.values[i][input.members.indexOf(u)]}));
 return {rows,mine,unique,viewings:mine.length,films:unique.length,meanRating:mean(rated.map(r=>r.rating)),rated:rated.length,days:new Set(mine.map(r=>r.date)).size,histogram:Array.from({length:10},(_,i)=>({label:String((i+1)/2),value:rated.filter(r=>r.rating===(i+1)/2).length})),monthly:[...monthly].sort(),decades:[...decades].sort((a,b)=>a[0]-b[0]),favorites,pairs,profile:profiles.profiles[username]};
}
export function memberHref(username,season='all',scope='allTime'){return 'clube-member.html?'+new URLSearchParams({member:username,season,scope}).toString();}
