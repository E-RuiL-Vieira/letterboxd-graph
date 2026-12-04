import {memberView,memberHref} from './clube-member.mjs';
import {analyzePeople} from './clube-people.mjs';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;},note=t=>el('p',t,'club-note');
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('pt-BR',{maximumFractionDigits:d}):'—',pct=v=>Number.isFinite(v)?fmt(v*100,1)+'%':'—';
let input,stats,participation,posters,people;
function options(id,values,selected){$(id).replaceChildren(...values.map(([v,t])=>{const o=el('option',t);o.value=v;return o;}));if(values.some(([v])=>v===selected))$(id).value=selected;}
function bars(id,data,format=fmt,max=null){
 if(!data.length){$(id).replaceChildren(note('Sem dados neste recorte.'));return;}
 const limit=max??Math.max(1,...data.map(r=>Math.abs(r.value??0))),box=el('div');
 for(const r of data){const row=el('div',undefined,'club-bar-row'),track=el('div',undefined,'club-track'),fill=el('span');fill.style.width=(Number.isFinite(r.value)?Math.min(100,100*Math.abs(r.value)/limit):0)+'%';if(r.value<0)fill.style.background='#e866a5';track.append(fill);const label=r.href?el('a',r.label,'club-bar-label'):el('span',r.label,'club-bar-label');if(r.href)label.href=r.href;row.append(label,track,el('span',format(r.value)));if(r.detail)row.title=r.detail;box.append(row);}
 $(id).replaceChildren(box);
}
function setScope(requested){const all=$('season').value==='all';options('scope',all?[['allTime','Todos os filmes']]:[['both','Ambos'],['club','Dentro do clube'],['outside','Fora do clube']],requested);$('scope').disabled=all;}
function render(){
 const u=$('member').value,y=$('season').value,scope=$('scope').value,field=$('category').value,a=memberView(input,posters,u,y,scope);
 $('profile-title').textContent=u;document.title=u+' — Clube do Filme';$('profile-subtitle').textContent=(y==='all'?'Histórico completo':y+' · '+$('scope').selectedOptions[0].textContent)+' · dados do diário Letterboxd';
 history.replaceState(null,'',memberHref(u,y,scope));
 const kpis=[['Visualizações',fmt(a.viewings,0)],['Filmes distintos',fmt(a.films,0)],['Nota média',fmt(a.meanRating)],['Dias ativos',fmt(a.days,0)]];
 $('profile-kpis').replaceChildren(...kpis.map(([l,v])=>{const e=el('div');e.append(el('span',l),el('strong',v));return e;}));
 const official=participation.seasons.filter(s=>y==='all'||String(s.year)===y).map(s=>({year:s.year,member:s.ranking.find(m=>m.username===u),total:s.totalFilms})).filter(r=>r.member);
 $('profile-participation').replaceChildren(el('h3','Participação oficial por temporada'),...official.map(r=>note(r.year+': '+r.member.count+' de '+r.total+' filmes da lista ('+fmt(r.member.percentage,1)+'%).')),note('Participação oficial não depende do filtro de escopo.'));
 bars('profile-ratings',a.histogram,v=>fmt(v,0));$('profile-ratings').append(note(a.rated+' filmes com avaliação válida; última nota por filme.'));
 bars('profile-monthly',a.monthly.map(([label,value])=>({label,value})),v=>fmt(v,0));
 bars('profile-decades',a.decades.map(([d,value])=>({label:d+'s',value})),v=>fmt(v,0));
 const ss=stats.seasons.find(s=>String(s.year)===y),d=(ss?ss[scope]:stats.allTime)?.members?.[u]?.diversity?.[field];
 bars('profile-diversity',(d?.categories??[]).slice(0,15).map(c=>({label:c.name,value:c.weight/(d.covered||1)})),pct,1);
 $('profile-diversity').append(note('Diversidade efetiva: '+fmt(d?.effectiveDiversity)+' · cobertura '+pct(d?.coverage)+' · contagem fracionária por visualização.'));
 const gallery=el('div',undefined,'club-posters');
 for(const f of a.favorites){const card=el('article',undefined,'club-poster-card'),frame=el('div',undefined,'club-poster-frame'),fallback=el('span','Pôster indisponível','club-poster-fallback');frame.append(fallback);if(f.poster){const img=el('img');img.alt='Pôster de '+f.title;img.loading='lazy';img.width=342;img.height=513;img.style.opacity='0';img.addEventListener('load',()=>{img.style.opacity='1';fallback.hidden=true;});img.addEventListener('error',()=>{img.hidden=true;fallback.hidden=false;});img.src=f.poster;frame.append(img);}card.append(frame,el('h3',f.title+(f.year?' ('+f.year+')':'')),note(fmt(f.rating)+' ★'));gallery.append(card);}
 $('profile-favorites').replaceChildren(a.favorites.length?gallery:note('Nenhum filme avaliado neste recorte.'),note('Até 12 filmes, ordenados pela última nota válida e data.'));
 const pairs=a.pairs.map(p=>({...p,href:memberHref(p.username,y,scope),label:p.username}));
 bars('profile-affinity',pairs.filter(p=>p.jaccard!==null).sort((a,b)=>b.jaccard-a.jaccard).map(p=>({...p,value:p.jaccard,detail:p.commonFilms+' filmes em comum'})),pct,1);
 bars('profile-correlation',pairs.filter(p=>p.spearman!==null).sort((a,b)=>b.spearman-a.spearman).map(p=>({...p,value:p.spearman,detail:p.commonRated+' notas em comum'})),fmt,1);$('profile-correlation').append(note('Spearman, mínimo de três notas em comum; barras rosas representam valores negativos.'));
 for(const [id,role] of [['profile-cast','cast'],['profile-directors','directors']]){const p=analyzePeople(a.mine,people,role);bars(id,p.ranking.slice(0,10).map(r=>({label:r.name,value:r.films})),v=>fmt(v,0));$(id).append(note('Cobertura: '+p.covered+'/'+p.total+' filmes distintos.'));}
 $('profile-source').textContent='Snapshot TMDB: '+(stats.sourceCacheGeneratedAt??'indisponível')+' · diário: '+(stats.diarySnapshots?.[u]??'indisponível');
}
async function start(){try{
 [input,stats,participation,posters,people]=await Promise.all(['filter-input.json','statistics.json','participation.json','poster-catalog.json','people-catalog.json'].map(async f=>{const r=await fetch('clube-data/'+f);if(!r.ok)throw Error(f+' HTTP '+r.status);return r.json();}));
 const q=new URLSearchParams(location.search);if(q.has('member')&&!input.members.includes(q.get('member')))throw Error('Integrante não encontrado');
 options('member',input.members.map(u=>[u,u]),q.get('member'));options('season',[['all','Histórico completo'],...input.seasons.map(s=>[String(s.year),String(s.year)])],q.get('season')??String(input.seasons.at(-1)?.year??'all'));setScope(q.get('scope')??'both');
 $('season').addEventListener('change',()=>{setScope('both');render();});for(const id of ['member','scope','category'])$(id).addEventListener('change',render);
 $('dashboard').hidden=false;render();$('status').textContent='Dados carregados.';
 }catch(e){$('dashboard').hidden=true;$('status').textContent='Não foi possível carregar o perfil: '+e.message;}}
$('theme').addEventListener('click',()=>{const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark';});start();
