import {selectRows} from '../../site/clube-analytics.mjs';
import {wrappedSummary} from '../../site/clube-wrapped.mjs';
import {memberView} from '../../site/clube-member.mjs';
import {posterUrl,DEFAULT_POSTER_CONFIG} from '../../site/clube-posters.mjs';

export function planVisualAssets(input,posters,awards,year){
 const season=input.seasons.find(s=>String(s.year)===String(year));
 if(!season)throw Error('Unknown season '+year);
 const awardSeason=awards.seasons.find(s=>String(s.year)===String(year));
 if(!awardSeason||awardSeason.awards.length!==24)throw Error('Missing annual awards');
 if(posters.sourceCacheGeneratedAt!==awards.sourceCacheGeneratedAt)throw Error('Different poster and award snapshots');
 const regular=new Map(),spoilers=new Map(),collections=[],awardCollections=[];
 const add=(list,label,films,target)=>{
   const ids=[...new Set(films.map(f=>f.filmUid??f.id).filter(id=>/^film:\d+$/.test(id)))];
   for(const f of films){
     const id=f.filmUid??f.id;if(!ids.includes(id)||target.has(id))continue;
     const p=posters.items?.[id],url=posterUrl(p?.posterPath,'w780',posters.imageConfig??DEFAULT_POSTER_CONFIG);
     target.set(id,{filmUid:id,title:p?.title??f.title??f.label??id,year:p?.year??f.year??null,tmdbId:p?.tmdbId??null,mediaType:p?.mediaType??null,sourceUrl:url,status:url?'pending':'missing_poster'});
   }
   list.push({label,filmUids:ids});
 };
 const summary=wrappedSummary(input,posters,year);
 add(collections,'coletivos/mais-vistos',summary.posters.films,regular);
 add(collections,'coletivos/mais-antigos',summary.oldest,regular);
 add(collections,'coletivos/mais-recentes',summary.newest,regular);
 add(collections,'coletivos/consensuais',summary.consensus,regular);
 add(collections,'coletivos/controversos',summary.controversial,regular);
 add(collections,'coletivos/lista-oficial',season.films,regular);
 add(collections,'coletivos/club/mais-vistos',wrappedSummary(input,posters,year,'club').posters.films,regular);
 for(const u of input.members){
   const a=wrappedSummary(input,posters,year,'both',u),m=memberView(input,posters,u,String(year),'both');
   add(collections,'individuais/'+u+'/mais-vistos',a.posters.films,regular);
   add(collections,'individuais/'+u+'/favoritos',m.favorites,regular);
   add(collections,'individuais/'+u+'/mais-antigos',a.oldest,regular);
   add(collections,'individuais/'+u+'/mais-recentes',a.newest,regular);
 }
 for(const a of awardSeason.awards.filter(a=>['23','24','25'].includes(a.id)))add(awardCollections,a.id+' — '+a.name,a.winners,spoilers);
 return {season:Number(year),sourceCacheGeneratedAt:posters.sourceCacheGeneratedAt,collections,awardCollections,regular:[...regular.values()],spoilers:[...spoilers.values()]};
}
