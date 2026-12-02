import {memberHref} from './clube-member.mjs';
import {analyzePeople,roles as peopleRoles} from './clube-people.mjs';
let peopleCatalog,peopleRows=[];
import {posterGallery} from './clube-posters.mjs';
let posterCatalog;
import {worldCountries} from './clube-world.mjs';
import {selectRows,analyzeProfiles,cluster,mds,analyzeExternal,analyzeDiscoveries,analyzeBeforeAfter,analyzeCategoryRatings,geographicProfile} from './clube-analytics.mjs';
import {analyzeStatistics} from './clube-statistics.js';
const $=id=>document.getElementById(id);
const fmt=(x,d=2)=>Number.isFinite(x)?x.toLocaleString('pt-BR',{maximumFractionDigits:d}):'—';
const pct=x=>Number.isFinite(x)?fmt(100*x,1)+'%':'—';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const replace=(id,...nodes)=>$(id).replaceChildren(...nodes);
const note=t=>el('p',t,'club-note');
const palette=['#00b94b','#40bcf4','#ff8000','#a78bfa','#e866a5','#91b851','#e6c567','#8293a3'];
const svgNS='http://www.w3.org/2000/svg';
function svgEl(tag,attrs={},text){const e=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
function chart(label,w=640,h=250){return svgEl('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':label,class:'club-chart'});}
function line(s,x1,y1,x2,y2,stroke='currentColor',opacity=.35){s.append(svgEl('line',{x1,y1,x2,y2,stroke,'stroke-opacity':opacity}));}
function label(s,x,y,t,anchor='middle'){s.append(svgEl('text',{x,y,'text-anchor':anchor},t));}
function title(e,t){e.append(svgEl('title',{},t));return e;}
function bars(id,rows,format=fmt,max=null){if(!rows.length){replace(id,note('Sem dados neste recorte.'));return;}const limit=max??Math.max(0,...rows.map(r=>r.value??0));const box=el('div');for(const r of rows){const row=el('div',undefined,'club-bar-row'),track=el('div',undefined,'club-track'),fill=el('span');fill.style.width=(limit&&Number.isFinite(r.value)?Math.min(100,100*r.value/limit):0)+'%';if(r.color)fill.style.background=r.color;track.append(fill);row.append(el('span',r.label,'club-bar-label'),track,el('span',format(r.value)));if(r.detail)row.title=r.detail;box.append(row);}replace(id,box);}
function lineChart(id,labels,series){if(!labels.length||!series.some(s=>s.values.some(Number.isFinite))){replace(id,note('Sem dados neste recorte.'));return;}const w=640,h=250,left=48,right=20,top=16,bottom=42,high=Math.max(1,...series.flatMap(s=>s.values.filter(Number.isFinite)));const x=i=>left+(w-left-right)*(labels.length===1?.5:i/(labels.length-1)),y=v=>h-bottom-v/high*(h-top-bottom);const s=chart(id,w,h);for(let i=0;i<=4;i++){const v=high*i/4;line(s,left,y(v),w-right,y(v));label(s,left-6,y(v)+4,fmt(v,1),'end');}const every=Math.max(1,Math.ceil(labels.length/7));labels.forEach((t,i)=>{if(i%every===0||i===labels.length-1)label(s,x(i),h-14,t);});series.forEach((r,j)=>{const color=palette[j%palette.length];let segment=[];const flush=()=>{if(segment.length)s.append(svgEl('polyline',{points:segment.join(' '),fill:'none',stroke:color,'stroke-width':2}));segment=[];};r.values.forEach((v,i)=>{if(!Number.isFinite(v)){flush();return;}segment.push(x(i)+','+y(v));s.append(title(svgEl('circle',{cx:x(i),cy:y(v),r:3,fill:color}),r.name+' · '+labels[i]+': '+fmt(v)));});flush();});const legend=el('div',undefined,'club-legend');series.forEach((r,i)=>{const e=el('span',r.name);e.style.setProperty('--series',palette[i%palette.length]);legend.append(e);});replace(id,s,legend);}
function matrix(id,names,values,key,range,format=fmt){const wrap=el('div',undefined,'club-scroll'),t=el('table',undefined,'club-table'),head=el('tr');head.append(el('th',''));names.forEach(n=>head.append(el('th',n)));const thead=el('thead');thead.append(head);t.append(thead);const body=el('tbody');names.forEach((n,i)=>{const row=el('tr');row.append(el('th',n));names.forEach((m,j)=>{const data=values[i][j],v=key?data[key]:data,cell=el('td',format(v),'heat');if(Number.isFinite(v)){const alpha=.1+.65*Math.max(0,Math.min(1,(v-range[0])/(range[1]-range[0])));cell.style.background=(key==='pearson'||key==='spearman')&&v<0?'rgba(255,128,0,'+(.15+.6*Math.abs(v))+')':'rgba(0,185,75,'+alpha+')';}cell.title=n+' × '+m+': '+format(v)+(key&&data.commonRated!==undefined?' · '+data.commonFilms+' filmes em comum; '+data.commonRated+' notas em comum':'');row.append(cell);});body.append(row);});t.append(body);wrap.append(t);replace(id,wrap);}
function boxplot(rows){if(!rows.length){replace('boxplot',note('Sem notas com ano de lançamento.'));return;}const w=Math.max(640,rows.length*45+70),h=270,s=chart('Distribuição de notas por década',w,h),y=v=>220-v*40;for(let v=0;v<=5;v++){line(s,42,y(v),w-12,y(v));label(s,35,y(v)+4,v,'end');}rows.forEach((r,i)=>{const x=60+(w-85)*(i+.5)/rows.length,b= Math.min(25,(w-85)/rows.length*.55);line(s,x,y(r.min),x,y(r.max),'#40bcf4',1);for(const v of [r.min,r.max])line(s,x-b/3,y(v),x+b/3,y(v),'#40bcf4',1);s.append(title(svgEl('rect',{x:x-b/2,y:y(r.q3),width:b,height:Math.max(1,y(r.q1)-y(r.q3)),fill:'#00b94b','fill-opacity':.25,stroke:'#00b94b'}),r.decade+' · n='+r.n+' · Q1 '+fmt(r.q1)+' · mediana '+fmt(r.median)+' · Q3 '+fmt(r.q3)));line(s,x-b/2,y(r.median),x+b/2,y(r.median),'#ff8000',1);label(s,x,240,r.decade);});const wrap=el('div',undefined,'club-scroll');if(rows.length>12)s.style.minWidth=w+'px';wrap.append(s);replace('boxplot',wrap,note('Caixa: Q1–Q3; linha: mediana; extremos: mínimo e máximo.'));}
function scatter(data){const points=data.releaseYearPoints??[],r=data.releaseYearCorrelation;if(!points.length){replace('scatter',note('Pearson r = '+fmt(r.r)+' · n = '+r.n+' (pontos individuais não disponíveis).'));return;}const s=chart('Ano de lançamento e nota',720,290),years=points.map(p=>p.year),min=Math.min(...years),max=Math.max(...years),x=v=>50+650*(v-min)/(max-min||1),y=v=>245-44*v;for(let i=0;i<=5;i++){line(s,50,y(i),700,y(i));label(s,43,y(i)+4,i,'end');}for(let i=0;i<=5;i++){const yr=Math.round(min+(max-min)*i/5);label(s,x(yr),270,yr);}points.forEach(p=>s.append(title(svgEl('circle',{cx:x(p.year),cy:y(p.rating),r:Math.min(9,2+Math.sqrt(p.count)),fill:'#40bcf4','fill-opacity':.45}),p.year+' · '+p.rating+' estrelas · '+p.count+' registros')));replace('scatter',s,note('Pearson r = '+fmt(r.r)+' · n = '+r.n+'; tamanho dos pontos representa frequência.'));}
function similarity(a,b){if(!a.covered||!b.covered)return null;const m=new Map(b.categories.map(c=>[c.id,c.weight/b.covered]));return Math.max(0,Math.min(1,a.categories.reduce((s,c)=>s+Math.min(c.weight/a.covered,m.get(c.id)??0),0)));}
function consensus(rows){const t=el('div');for(const [name,rs] of [['Mais consensuais',[...rows].sort((a,b)=>a.sd-b.sd).slice(0,5)],['Mais controversos',rows.slice(0,5)]]){t.append(el('h4',name));if(!rs.length)t.append(note('Menos de três notas por filme.'));for(const r of rs)t.append(note(r.title+' · DP '+fmt(r.sd)+' · média '+fmt(r.mean)+' · n='+r.n));}replace('consensus',t);}
let stats,participation,input,originalStats;
const filters={director:'directors',country:'productionCountries',genre:'genres'};
function matchesAdvanced(r){const decade=$('decade').value;const active=Object.entries(filters).filter(([id])=>$(id).value!=='all');return (decade==='all'||(Number(r.year)>0&&Math.floor(Number(r.year)/10)*10===Number(decade)))&&active.every(([id,field])=>(input.entries[r.filmUid]?.metadata?.[field]??[]).some(t=>String(t.id??t.code)===$(id).value));}
function applyFilters(){if($('decade').value==='all'&&Object.keys(filters).every(id=>$(id).value==='all')){stats=originalStats;render();return;}const diaries=Object.fromEntries(input.members.map(u=>[u,{diary:input.diaries[u].diary.filter(matchesAdvanced)}]));stats={...analyzeStatistics(input.seasons,input.members,diaries,input.entries),sourceCacheGeneratedAt:originalStats.sourceCacheGeneratedAt};render();}
function initAdvanced(){const rows=Object.values(input.diaries).flatMap(d=>d.diary);const decades=[...new Set(rows.map(r=>Number(r.year)).filter(y=>Number.isInteger(y)&&y>0).map(y=>Math.floor(y/10)*10))].sort((a,b)=>a-b);options('decade',[['all','Todas'],...decades.map(d=>[String(d),String(d)+'s'])],'all');for(const [id,field] of Object.entries(filters)){const tags=new Map();for(const e of Object.values(input.entries))for(const t of e.metadata[field]??[])tags.set(String(t.id??t.code),t.name??String(t.id??t.code));options(id,[['all','Todos'],...[...tags].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'))],'all');}for(const id of ['decade',...Object.keys(filters)])$(id).addEventListener('change',applyFilters);$('reset-advanced').addEventListener('click',()=>{for(const id of ['decade',...Object.keys(filters)])$(id).value='all';applyFilters();});}
function options(id,items,value){const s=$(id);s.replaceChildren(...items.map(([v,t])=>{const o=el('option',t);o.value=v;return o;}));if(items.some(i=>i[0]===value))s.value=value;}
function render(){const season=stats.seasons.find(s=>String(s.year)===$('season').value),scope=season?season[$('scope').value]:stats.allTime;const selected=$('member').value,field=$('category').value,d=selected==='all'?scope.overall:scope.members[selected],names=scope.pairs.members,p=participation.seasons.find(s=>s.year===season?.year);const k=el('div');const tiles=[['Visualizações',fmt(d.viewings,0)],['Filmes únicos',fmt(d.uniqueFilms,0)],['Nota média',fmt(d.ratings.mean)],['Cobertura da categoria',pct(d.diversity[field].coverage)]];replace('member-links',...names.map(u=>{const a=el('a',u);a.href=memberHref(u,$('season').value,$('scope').value);return a;}));replace('kpis',...tiles.map(([l,v])=>{const n=el('div');n.append(el('span',l),el('strong',v));return n;}));
if(p){bars('ranking',p.ranking.map(r=>({label:r.rank+'. '+r.username,value:r.percentage,detail:r.count+' de '+p.totalFilms})),v=>fmt(v,1)+'%',100);lineChart('participation-time',p.monthly.map(m=>m.month),p.matrix.members.map(u=>({name:u,values:p.monthly.map(m=>m.members.find(x=>x.username===u)?.count??0)})));}else{bars('ranking',participation.seasons.map(s=>({label:String(s.year),value:s.percentage,detail:s.total+'/'+s.possible})),v=>fmt(v,1)+'%',100);replace('participation-time',note('Selecione uma temporada para ver a evolução dos integrantes.'));}
bars('histogram',d.histogram.map(r=>({label:fmt(r.rating,1)+' ★',value:r.count})));boxplot(d.byDecade);scatter(d);matrix('jaccard',names,scope.pairs.values,'jaccard',[0,1],pct);matrix('pearson',names,scope.pairs.values,'pearson',[0,1]);matrix('difference',names,scope.pairs.values,'meanAbsoluteDifference',[0,4.5]);consensus(scope.consensus);
const profile=d.diversity[field];bars('categories',profile.categories.slice(0,12).map(c=>({label:c.name,value:c.weight/profile.covered})),pct);bars('diversity-members',names.map(n=>({label:n,value:scope.members[n].diversity[field].effectiveDiversity,detail:'Cobertura: '+pct(scope.members[n].diversity[field].coverage)})));matrix('category-similarity',names,names.map(a=>names.map(b=>similarity(scope.members[a].diversity[field],scope.members[b].diversity[field]))),null,[0,1],pct);
if(season){const a=selected==='all'?season.club.overall:season.club.members[selected],b=selected==='all'?season.outside.overall:season.outside.members[selected];bars('diversity-scopes',[{label:'Dentro',value:a.diversity[field].effectiveDiversity,detail:'Cobertura '+pct(a.diversity[field].coverage)},{label:'Fora',value:b.diversity[field].effectiveDiversity,detail:'Cobertura '+pct(b.diversity[field].coverage)}]);}else replace('diversity-scopes',note('Selecione uma temporada.'));const months=d.monthly.map(m=>m.month);lineChart('frequency',months,[{name:'Visualizações',values:d.monthly.map(m=>m.viewings)}]);lineChart('diversity-time',months,[{name:'Diversidade efetiva',values:d.monthly.map(m=>m.diversity[field].effectiveDiversity)}]);lineChart('category-time',months,profile.categories.slice(0,5).map(c=>({name:c.name,values:d.monthly.map(m=>{const p=m.diversity[field];return p.covered?(p.categories.find(x=>x.id===c.id)?.weight??0)/p.covered*100:null;})})));renderProfiles(scope,selected,field);$('provenance').textContent='Cache TMDB: '+(stats.sourceCacheGeneratedAt??'não informado')+'. Participação oficial não muda com filtros avançados. Matrizes e consenso são coletivos; filtro individual atua nas notas e diversidade. Meses sem registros não aparecem.';}
async function start(){try{const results=await Promise.all(['statistics.json','participation.json','filter-input.json','poster-catalog.json','people-catalog.json'].map(async file=>{const r=await fetch('clube-data/'+file);if(!r.ok)throw Error(file+' HTTP '+r.status);return r.json();}));[stats,participation,input,posterCatalog,peopleCatalog]=results;originalStats=stats;initAdvanced();$('people-role').addEventListener('change',renderPeople);options('season',[['all','Histórico completo'],...stats.seasons.map(s=>[String(s.year),String(s.year)])],String(stats.seasons.at(-1)?.year??'all'));options('member',[['all','Todos'],...stats.allTime.pairs.members.map(u=>[u,u])],'all');function setScope(){const all=$('season').value==='all';options('scope',all?[['allTime','Todos os filmes']]:[['club','Dentro do clube'],['outside','Fora do clube'],['both','Ambos']],all?'allTime':'club');if(!all&&!stats.seasons.every(s=>s.both))$('scope').querySelector('option[value="both"]').remove();$('scope').disabled=all;}setScope();$('season').addEventListener('change',()=>{setScope();render();});for(const id of ['scope','member','category'])$(id).addEventListener('change',render);$('dashboard').hidden=false;render();$('status').textContent='Dados carregados.';}catch(e){$('dashboard').hidden=true;$('status').textContent='Não foi possível carregar o dashboard: '+e.message;}}
$('theme').addEventListener('click',()=>{const root=document.documentElement;root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';});start();

function radar(scope,profiles,names,selected){
  const axes=['Gêneros','Países','Diretores','Décadas','Exigência','Frequência'];
  const raw=Object.fromEntries(names.map(n=>{const d=scope.members[n],p=profiles[n];return [n,[d.diversity.genres.effectiveDiversity,d.diversity.productionCountries.effectiveDiversity,d.diversity.directors.effectiveDiversity,p.decadeDiversity,Number.isFinite(d.ratings.mean)?5-d.ratings.mean:null,p.viewings]];}));
  const maxima=axes.map((_,i)=>i===4?4.5:Math.max(1,...names.map(n=>raw[n][i]??0)));
  const shown=(selected==='all'?names:[selected]).filter(n=>raw[n].every(Number.isFinite)&&profiles[n].viewings>0);
  if(!shown.length){replace('radar',note('Sem dados suficientes para o perfil completo.'));return;}
  const s=chart('DNA cinematográfico',640,330),cx=320,cy=157,r=109,xy=(i,v)=>[cx+Math.sin(i*Math.PI/3)*r*v,cy-Math.cos(i*Math.PI/3)*r*v];
  for(const v of [.25,.5,.75,1])s.append(svgEl('polygon',{points:axes.map((_,i)=>xy(i,v).join(',')).join(' '),fill:'none',stroke:'currentColor','stroke-opacity':.2}));
  axes.forEach((a,i)=>{const p=xy(i,1),q=xy(i,1.26);line(s,cx,cy,...p);label(s,q[0],q[1]+4,a);});
  const legend=el('div',undefined,'club-legend');
  shown.forEach(n=>{const color=palette[names.indexOf(n)%palette.length],vs=raw[n].map((v,i)=>v/maxima[i]);s.append(title(svgEl('polygon',{points:vs.map((v,i)=>xy(i,v).join(',')).join(' '),fill:color,'fill-opacity':.08,stroke:color,'stroke-width':2}),n+': '+raw[n].map((v,i)=>axes[i]+' '+fmt(v)).join(' · ')));const e=el('span',n);e.style.setProperty('--series',color);legend.append(e);});
  replace('radar',s,legend,note('Escala relativa ao maior valor no grupo filtrado; exigência = (5 − nota média)/4,5. Perfis incompletos são omitidos.'));
}
function violins(scope,names,selected){
  const shown=(selected==='all'?names:[selected]).filter(n=>scope.members[n].ratings.n>0);
  if(!shown.length){replace('violins',note('Sem avaliações.'));return;}
  const w=Math.max(640,shown.length*95+70),s=chart('Distribuição de notas por integrante',w,300),y=v=>247-44*v,step=(w-70)/shown.length;
  for(let v=0;v<=5;v++){line(s,40,y(v),w-10,y(v));label(s,34,y(v)+4,v,'end');}
  shown.forEach((n,i)=>{const d=scope.members[n],x=45+step*(i+.5),grid=Array.from({length:91},(_,j)=>.5+j*.05),density=grid.map(v=>d.histogram.reduce((sum,h)=>sum+h.count*Math.exp(-.5*((v-h.rating)/.22)**2),0)),max=Math.max(...density),width=j=>density[j]/max*Math.min(30,step*.38),pts=grid.map((v,j)=>[x-width(j),y(v)]).concat(grid.map((v,j)=>[x+width(j),y(v)]).reverse()),color=palette[names.indexOf(n)%palette.length];s.append(title(svgEl('polygon',{points:pts.map(p=>p.join(',')).join(' '),fill:color,'fill-opacity':.4,stroke:color}),n+' · n='+d.ratings.n+' · mediana '+fmt(d.ratings.median)));line(s,x-12,y(d.ratings.median),x+12,y(d.ratings.median),'#ff8000',1);label(s,x,267,n);});
  const wrap=el('div',undefined,'club-scroll');s.style.minWidth=Math.min(w,shown.length*85+50)+'px';wrap.append(s);replace('violins',wrap,note('Densidade suavizada; largura normalizada por integrante. Linha laranja: mediana.'));
}
function signedBias(profiles,names){const s=chart('Diferença de nota frente aos demais',640,Math.max(105,names.length*30+50)),x=v=>350+v/4.5*205;line(s,350,8,350,names.length*30+10);names.forEach((n,i)=>{const p=profiles[n],y=20+i*30;label(s,130,y+5,n,'end');if(Number.isFinite(p.bias)){s.append(title(svgEl('rect',{x:Math.min(x(p.bias),350),y:y-6,width:Math.max(1,Math.abs(x(p.bias)-350)),height:12,fill:p.bias<0?'#ff8000':'#00b94b'}),n+' · '+fmt(p.bias)+' · n='+p.paired));label(s,575,y+5,fmt(p.bias)+' · n='+p.paired);}else label(s,575,y+5,'—');});replace('bias',s,note('Diferença média em estrelas, comparando a nota de cada membro à média dos demais para o mesmo filme.'));}
function preferences(scope,names,field){
  const cats=scope.overall.diversity[field].categories.slice(0,12);if(!cats.length){replace('preference-matrix',note('Sem categorias neste recorte.'));return;}
  const wrap=el('div',undefined,'club-scroll'),t=el('table',undefined,'club-table'),head=el('tr');head.append(el('th','Integrante'));cats.forEach(c=>head.append(el('th',c.name)));const thead=el('thead');thead.append(head);t.append(thead);const body=el('tbody');
  names.forEach(n=>{const tr=el('tr'),p=scope.members[n].diversity[field];tr.append(el('th',n));cats.forEach(c=>{const v=p.covered?(p.categories.find(x=>x.id===c.id)?.weight??0)/p.covered:null,td=el('td',pct(v),'heat');if(v!==null)td.style.background='rgba(0,185,75,'+Math.min(.85,.08+v*.77)+')';tr.append(td);});body.append(tr);});t.append(body);wrap.append(t);replace('preference-matrix',wrap,note('12 categorias mais frequentes do recorte; percentual dos registros com metadados disponíveis.'));
}
function treeChart(pairs){
  const {root,excluded}=cluster(pairs);if(!root||root.name){replace('dendrogram',note('São necessários pelo menos dois integrantes com repertório.'));return;}
  const leaves=root.indices.length,h=leaves*28+65,s=chart('Dendrograma por distância Jaccard',640,h);let pos=0;const x=v=>460-v*420;
  function visit(n){if(n.name){const y=18+pos++*28;label(s,470,y+4,n.name,'start');return {x:x(0),y};}const a=visit(n.left),b=visit(n.right),xx=x(n.height);s.append(title(svgEl('path',{d:'M'+a.x+' '+a.y+'H'+xx+'V'+b.y+'H'+b.x,fill:'none',stroke:'#40bcf4','stroke-width':1.8}),'Distância '+fmt(n.height,3)));return {x:xx,y:(a.y+b.y)/2};}
  visit(root);line(s,40,h-35,460,h-35);for(let i=0;i<=5;i++)label(s,x(i/5),h-19,fmt(i/5,1));replace('dendrogram',s,note('Distância 1 − Jaccard · ligação média.'+(excluded.length?' Sem repertório: '+excluded.join(', '):'')));
}
function mapChart(pairs){
  const {points,stress}=mds(pairs);if(points.length<2){replace('mds',note('São necessários pelo menos dois integrantes com repertório.'));return;}
  const s=chart('Mapa de afinidades por MDS',640,340),extent=Math.max(.01,...points.flatMap(p=>[Math.abs(p.x),Math.abs(p.y)])),scale=135/extent,x=v=>320+v*scale,y=v=>165-v*scale;line(s,170,165,470,165);line(s,320,15,320,315);points.forEach((p,i)=>{s.append(title(svgEl('circle',{cx:x(p.x),cy:y(p.y),r:6,fill:palette[i%palette.length]}),p.name+' ('+fmt(p.x,3)+', '+fmt(p.y,3)+')'));label(s,x(p.x)+9,y(p.y)-9,p.name,'start');});replace('mds',s,note('MDS clássico sobre distância Jaccard; distorção relativa: '+pct(stress)+'.'));
}
function renderProfiles(scope,selected,field){
  const names=scope.pairs.members,rows=selectRows(input,$('season').value,$('scope').value,matchesAdvanced),a=analyzeProfiles(rows,names),p=a.profiles;
  radar(scope,p,names,selected);violins(scope,names,selected);signedBias(p,names);preferences(scope,names,field);
  const ranking=(id,key,format=fmt,ascending=false)=>bars(id,names.map(n=>({label:n,value:p[n][key],detail:'Comparações: '+p[n].paired})).sort((a,b)=>a.value===null?1:b.value===null?-1:ascending?a.value-b.value:b.value-a.value),format);
  ranking('collective-affinity','distance',fmt,true);ranking('exclusive','exclusiveShare',pct);ranking('rewatches','rewatchRate',pct);
  const changes=(selected==='all'?names:[selected]).flatMap(n=>p[n].changes),hist=new Map();for(const v of changes)hist.set(v,(hist.get(v)??0)+1);bars('rating-changes',[...hist].sort((a,b)=>a[0]-b[0]).map(([v,count])=>({label:(v>0?'+':'')+fmt(v)+' ★',value:count})));
  const dec=selected==='all'?a.decades:analyzeProfiles(rows.filter(r=>r.username===selected),[selected]).decades;bars('decade-count',dec.map(r=>({label:r.decade+'s',value:r.count})));
  matrix('spearman',names,a.pairs.values,'spearman',[0,1]);treeChart(a.pairs);mapChart(a.pairs);renderExternal(selected==='all'?rows:rows.filter(r=>r.username===selected),selected);renderDiscoveries(names,selected,field);renderBeforeAfter(selected,field);renderGeography(scope,selected,field,rows);renderPosters(selected==='all'?rows:rows.filter(r=>r.username===selected));peopleRows=selected==='all'?rows:rows.filter(r=>r.username===selected);renderPeople();
}

function externalScatter(id,data,axis,{identity=false,log=false}={}){
  if(!data.points.length){replace(id,note('Sem metadados ou avaliações elegíveis neste recorte.'));return;}
  const s=chart(axis+' × nota',720,320),transform=v=>log?Math.log10(1+v):v,raw=data.points.map(p=>p.x);
  let min=identity?0:Math.min(...raw),max=identity?5:Math.max(...raw);
  if(min===max){min=Math.max(0,min-1);max+=1;}
  const lo=transform(min),hi=transform(max),x=v=>58+635*(transform(v)-lo)/(hi-lo||1),y=v=>265-48*v;
  for(let i=0;i<=5;i++){line(s,58,y(i),693,y(i));label(s,48,y(i)+4,i,'end');const t=lo+(hi-lo)*i/5,v=log?10**t-1:t;label(s,x(v),284,fmt(v,1));}
  label(s,375,308,axis+(log?' (escala log₁₀(1+x))':''));
  if(identity)line(s,x(0),y(0),x(5),y(5),'#ff8000',.8);
  for(const p of data.points){const delta=identity?p.y-p.x:0;s.append(title(svgEl('circle',{cx:x(p.x),cy:y(p.y),r:Math.min(7,2.5+Math.sqrt(p.members)),fill:identity?(delta>=0?'#00b94b':'#ff8000'):'#40bcf4','fill-opacity':.5}),p.title+' · nota '+fmt(p.y)+' · '+axis+' '+fmt(p.x)+' · '+p.members+' avaliador(es)'+(identity?' · '+p.votes+' votos TMDB':'')));}
  replace(id,s,note('Pearson: '+fmt(data.pearson)+' · Spearman: '+fmt(data.spearman)+' · '+data.n+'/'+data.total+' filmes avaliados com dados válidos.'+(identity?' Linha diagonal: mesma nota.':'')));
}
function renderExternal(rows,selected){
  const a=analyzeExternal(rows,input.entries);
  externalScatter('tmdb-ratings',a.series.publicRating,'Nota TMDB (0–5)',{identity:true});
  externalScatter('tmdb-popularity',a.series.popularity,'Popularidade TMDB',{log:true});
  externalScatter('tmdb-runtime',a.series.runtime,'Duração (min)');
  for(const [id,points] of [['tmdb-positive',a.positive],['tmdb-negative',a.negative]]){
    const eligible=points.filter(p=>p.members>=(selected==='all'?4:1)).slice(0,10);
    bars(id,eligible.map(p=>({label:p.title,value:Math.abs(p.delta),detail:'Clube '+fmt(p.y)+' · TMDB '+fmt(p.x)+' · '+p.members+' avaliador(es) · '+p.votes+' votos'})),v=>(id==='tmdb-negative'?'−':'+')+fmt(v)+' ★',5);
  }
  $('tmdb-ratings').append(note('Mínimo de '+a.minVotes+' votos no TMDB. Uma observação por filme; última nota disponível de cada integrante. Rankings coletivos exigem quatro avaliadores.'));
  if(selected!=='all')$('tmdb-ratings').append(note('Recorte individual: comparação da nota do integrante com o público.'));
}

function renderDiscoveries(names,selected,field){
  const a=analyzeDiscoveries(input,$('season').value,$('scope').value,matchesAdvanced,selected);
  const labels={directors:'Diretores',productionCountries:'Países',genres:'Gêneros'},fields=Object.keys(labels),months=a.monthly.map(m=>m.month);
  lineChart('discovery-time',months,fields.map(f=>({name:labels[f],values:a.monthly.map(m=>m[f].discoveries)})));
  lineChart('discovery-rate-time',months,fields.map(f=>({name:labels[f],values:a.monthly.map(m=>m[f].rate===null?null:100*m[f].rate)})));
  $('discovery-rate-time').append(note('Percentual de visualizações com pelo menos uma categoria inédita no histórico observado, entre as visualizações com metadados. Datas sem registros não aparecem.'));
  const ranking=names.map(n=>({name:n,...a.members[n][field]}));
  bars('discovery-ranking',ranking.map(p=>({label:p.name,value:p.discoveries,detail:p.covered+'/'+p.viewings+' registros com metadados'})).sort((x,y)=>y.value-x.value));
  bars('discovery-rate-ranking',ranking.map(p=>({label:p.name,value:p.rate,detail:p.novelViewings+'/'+p.covered+' visualizações com descoberta; cobertura '+pct(p.coverage)})).sort((x,y)=>(y.value??-1)-(x.value??-1)),pct,1);
  $('discovery-ranking').append(note(labels[field]+' · rankings coletivos; cada categoria é contada uma vez por integrante no primeiro dia observado.'));
  $('discovery-rate-ranking').append(note(labels[field]+' · cobertura individual disponível nos detalhes das barras.'));
  const recent=[...a.overall[field].categories].sort((x,y)=>y.date.localeCompare(x.date)||x.username.localeCompare(y.username)||x.name.localeCompare(y.name)).slice(0,15);
  if(!recent.length){replace('discovery-recent',note('Nenhuma descoberta registrada neste recorte.'));return;}
  const wrap=el('div',undefined,'club-scroll'),t=el('table',undefined,'club-table'),thead=el('thead'),head=el('tr');
  ['Data','Integrante',labels[field]].forEach(v=>head.append(el('th',v)));thead.append(head);t.append(thead);
  const body=el('tbody');recent.forEach(r=>{const tr=el('tr');[r.date,r.username,r.name].forEach(v=>tr.append(el('td',v)));body.append(tr);});t.append(body);wrap.append(t);
  replace('discovery-recent',wrap,note('Primeira ocorrência no diário disponível, não necessariamente a primeira da vida. O histórico anterior ao recorte é mantido na comparação. Registros do mesmo dia são simultâneos; o total coletivo soma descobertas individuais.'));
}

let comparisonInitialized=false;
const comparisonIds=['comparison-coverage','comparison-diversity','comparison-decades','comparison-preferences','comparison-ratings','comparison-members'];
const comparisonNames={directors:'Diretores',productionCountries:'Países',genres:'Gêneros',decades:'Décadas'};
function comparisonTable(id,headers,rows,footer){
  const wrap=el('div',undefined,'club-scroll'),t=el('table',undefined,'club-table'),head=el('tr'),thead=el('thead'),body=el('tbody');
  headers.forEach(v=>head.append(el('th',v)));thead.append(head);t.append(thead);
  rows.forEach(row=>{const tr=el('tr');row.forEach((v,i)=>tr.append(el(i===0?'th':'td',String(v))));body.append(tr);});t.append(body);wrap.append(t);
  replace(id,wrap,...(footer?[note(footer)]:[]));
}
function pairedBars(id,rows,format=fmt,max=null){
  const valid=rows.filter(r=>Number.isFinite(r.before)&&Number.isFinite(r.after));
  if(!valid.length){replace(id,note('Amostra insuficiente nos dois períodos.'));return;}
  const limit=max??Math.max(1,...valid.flatMap(r=>[r.before,r.after])),box=el('div');
  for(const r of valid){
    const title=el('p',r.label,'club-note');box.append(title);
    for(const [side,c] of [['before','#40bcf4'],['after','#00b94b']]){
      const row=el('div',undefined,'club-bar-row'),track=el('div',undefined,'club-track'),fill=el('span');
      fill.style.width=Math.max(0,Math.min(100,100*r[side]/limit))+'%';fill.style.background=c;track.append(fill);
      row.append(el('span',side==='before'?'Antes':'Depois','club-bar-label'),track,el('span',format(r[side])));if(r.detail)row.title=r.detail;box.append(row);
    }
  }replace(id,box);
}
function renderBeforeAfter(selected,field){
  if(!comparisonInitialized){
    const first=Math.min(...input.seasons.map(s=>Number(s.year)).filter(Number.isFinite));
    if(Number.isFinite(first))$('comparison-date').value=String(first)+'-01-01';
    for(const id of ['comparison-date','comparison-days'])$(id).addEventListener('change',()=>renderBeforeAfter($('member').value,$('category').value));
    comparisonInitialized=true;
  }
  const a=analyzeBeforeAfter(input,{cutoff:$('comparison-date').value,days:Number($('comparison-days').value),match:matchesAdvanced,selected});
  if(!a.valid){$('comparison-periods').textContent='Selecione uma data válida.';for(const id of comparisonIds)replace(id,note('Período inválido.'));return;}
  replace('comparison-periods',note('Antes: '+a.start+' a '+a.lastBefore+' · Depois: '+a.reference+' a '+a.lastAfter+' · '+a.days+' dias por período.'),note('A data inicial padrão é 1º de janeiro da primeira temporada cadastrada, não uma data de fundação confirmada. Esta seção compara todos os filmes dos períodos, independentemente dos filtros de temporada e escopo; mantém integrante e filtros avançados. Não demonstra causalidade.'));
  comparisonTable('comparison-coverage',['Integrante','Filmes antes','Filmes depois','Com metadados antes','Com metadados depois','Extensão do diário'],a.members.map(m=>[m.username,m.before.films,m.after.films,m.before.profiles[field].covered+' ('+pct(m.before.profiles[field].coverage)+')',m.after.profiles[field].covered+' ('+pct(m.after.profiles[field].coverage)+')',m.firstDate?(m.firstDate+' a '+m.lastDate+(m.spansWindows?'':' · janela não coberta pelos extremos')):'Sem registros']),comparisonNames[field]+': mínimo de '+a.minFilms+' filmes distintos com dados válidos em cada período para comparação. As datas extremas não comprovam que o diário esteja completo.');
  const fields=Object.keys(comparisonNames);
  pairedBars('comparison-diversity',fields.map(f=>({label:comparisonNames[f]+' · '+a.fields[f].eligible.length+' integrante(s)',before:a.fields[f].before.diversity,after:a.fields[f].after.diversity})));
  $('comparison-diversity').append(note('Média das diversidades efetivas individuais, com o mesmo conjunto de integrantes elegíveis em cada par.'));
  const d=a.fields.decades;
  pairedBars('comparison-decades',[...d.categories].sort((x,y)=>Number(x.id)-Number(y.id)).map(t=>({label:t.name,before:t.before,after:t.after})),pct,1);
  $('comparison-decades').append(note(d.eligible.length+' integrante(s) elegíveis · proporções médias individuais.'));
  const p=a.fields[field],top=p.categories.slice(0,12);
  pairedBars('comparison-preferences',top.map(t=>({label:t.name+' · '+(t.after>=t.before?'+':'')+fmt((t.after-t.before)*100,1)+' p.p.',before:t.before,after:t.after})),pct,1);
  $('comparison-preferences').append(note(comparisonNames[field]+' · '+p.eligible.length+' integrante(s) elegíveis · distância entre distribuições: '+pct(p.shift)+'. Até 12 maiores mudanças; categorias fracionadas nos filmes com múltiplos créditos.'));
  comparisonTable('comparison-ratings',['Métrica','Antes','Depois','Integrantes'],[['Nota média',fmt(a.ratings.before),fmt(a.ratings.after),a.ratings.eligible.length],['Média das medianas do ano de lançamento',fmt(a.years.before,1),fmt(a.years.after,1),a.years.eligible.length]],'Pares com pelo menos '+a.minFilms+' filmes distintos com nota ou ano válido em ambos os períodos, conforme a métrica.');
  comparisonTable('comparison-members',['Integrante','Antes','Depois','Diferença'],a.members.map(m=>{const eligible=p.eligible.includes(m.username),b=m.before.profiles[field].diversity,c=m.after.profiles[field].diversity;return [m.username,eligible?fmt(b):'—',eligible?fmt(c):'—',eligible?(c-b>=0?'+':'')+fmt(c-b):'Amostra insuficiente'];}),comparisonNames[field]+' · diversidade efetiva.');
}

function renderGeography(scope,selected,field,rows){
  const d=selected==='all'?scope.overall:scope.members[selected],a=geographicProfile(d.diversity.productionCountries,worldCountries);
  const byCode=new Map(a.mapped.map(c=>[c.code,c])),max=Math.max(0,...a.mapped.map(c=>c.share??0));
  const s=svgEl('svg',{viewBox:'0 0 720 290',role:'img','aria-label':'Mapa de países de produção dos filmes',class:'club-world'});
  const scale=v=>Math.max(.15,Math.sqrt(v/(max||1)));
  for(const c of worldCountries){
    const data=byCode.get(c.code),active=Boolean(data&&data.share>0);
    const p=svgEl('path',{d:c.path,fill:active?'#00b94b':'var(--surface-elevated)','fill-opacity':active?scale(data.share):1,'stroke':'var(--text-primary)','stroke-opacity':.42,'stroke-width':.55,'fill-rule':'evenodd','data-country':c.code??'','data-active':active?'true':'false'});
    s.append(title(p,(data?.name??c.name)+(data?' · '+pct(data.share)+' · '+fmt(data.weight,1)+' visualizações ponderadas':' · sem registros neste recorte')));
  }
  const legend=el('div',undefined,'club-map-legend');
  for(const [v,t] of [[0,'Sem registros'],[.15,'Baixa'],[.5,'Média'],[1,'Alta']]){const sw=el('span');sw.style.background=v?'#00b94b':'var(--surface-elevated)';sw.style.opacity=v||1;const item=el('span');item.append(sw,el('span',t));legend.append(item);}
  replace('world-map',s,legend,note('Cobertura: '+a.covered+'/'+a.total+' visualizações ('+pct(a.coverage)+'). Intensidade relativa ao maior percentual do recorte (raiz quadrada). Coproduções dividem o peso entre países.'),note('Limites cartográficos: Natural Earth, escala 1:110 milhões, domínio público. Antártida omitida; fronteiras generalizadas.'));
  if(a.unmapped.length)$('world-map').append(note('Sem polígono nesta escala, mas incluídos no ranking: '+a.unmapped.map(c=>c.name+' ('+pct(c.share)+')').join(', ')+'.'));
  const ranking=a.categories.sort((x,y)=>y.weight-x.weight||x.name.localeCompare(y.name));
  bars('country-ranking',ranking.slice(0,20).map(c=>({label:c.name,value:c.share,detail:fmt(c.weight,1)+' visualizações ponderadas · '+c.count+' registros'})),pct,1);
  $('country-ranking').append(note(ranking.length+' países com registros · até 20 mais frequentes.'));
  if(ranking.length>20){
    const details=el('details'),summary=el('summary','Ver todos os países'),list=el('div',undefined,'club-scroll'),table=el('table',undefined,'club-table'),body=el('tbody'),head=el('thead'),tr=el('tr');
    ['País','Participação','Visualizações ponderadas'].forEach(t=>tr.append(el('th',t)));head.append(tr);table.append(head);
    for(const c of ranking){const row=el('tr');[c.name,pct(c.share),fmt(c.weight,1)].forEach(t=>row.append(el('td',t)));body.append(row);}
    table.append(body);list.append(table);details.append(summary,list);$('country-ranking').append(details);
  }
  const r=analyzeCategoryRatings(selected==='all'?rows:rows.filter(r=>r.username===selected),input.entries,field);
  bars('category-ratings',r.slice(0,15).map(c=>({label:c.name,value:c.mean,detail:c.films+' filmes distintos · '+c.ratings+' notas individuais'})),v=>fmt(v)+' ★',5);
  $('category-ratings').append(note(comparisonNames[field]+' · mínimo de três filmes distintos avaliados. Média das notas por filme, com peso igual por filme; uma nota por integrante e filme.'));
}

function renderPosters(rows){
  const a=posterGallery(rows,posterCatalog),grid=el('div',undefined,'club-posters');
  for(const f of a.films){
    const card=el('article',undefined,'club-poster-card'),frame=el('div',undefined,'club-poster-frame'),fallback=el('span','Pôster indisponível','club-poster-fallback');
    frame.append(fallback);
    if(f.thumbnail){
      const img=el('img');img.alt='Pôster de '+f.title;img.loading='lazy';img.decoding='async';img.width=342;img.height=513;img.referrerPolicy='no-referrer';img.style.opacity='0';
      img.addEventListener('load',()=>{img.hidden=false;img.style.opacity='1';fallback.hidden=true;});
      img.addEventListener('error',()=>{img.hidden=true;fallback.hidden=false;});
      img.src=f.thumbnail;frame.append(img);
    }
    card.dataset.filmUid=f.filmUid;
    card.append(frame,el('h3',f.title+(f.year?' ('+f.year+')':'')),note(f.viewings+' visualização(ões) · '+f.members+' integrante(s)'));
    if(f.large){const link=el('a','Pôster em alta resolução');link.href=f.large;link.target='_blank';link.rel='noopener noreferrer';card.append(link);}
    grid.append(card);
  }
  replace('poster-gallery',note('Até 12 obras distintas com mais visualizações no recorte, incluindo revisualizações. Desempate: número de integrantes, título e ID.'),note('Pôster registrado no catálogo: '+a.available+'/'+a.total+' filmes distintos. Imagens servidas pelo TMDB; disponibilidade do arquivo pode variar.'),a.total?grid:note('Nenhum filme neste recorte.'));
}

function renderPeople(){
  const role=$('people-role').value,a=analyzePeople(peopleRows,peopleCatalog,role);
  bars('people-ranking',a.ranking.slice(0,15).map(p=>({label:p.name,value:p.films,detail:p.viewings+' visualizações · '+p.members+' integrantes'})));
  const coverage=Object.entries(peopleRoles).filter(([k])=>!['actors','actresses','all'].includes(k)).map(([k,label])=>({label,value:analyzePeople(peopleRows,peopleCatalog,k).covered}));
  bars('people-coverage',coverage,v=>fmt(v,0)+' / '+a.total,a.total);
  $('people-coverage').append(note('Créditos obtidos: '+a.complete+'/'+a.total+' obras distintas. Cobertura indica ao menos um profissional registrado, não completude da ficha técnica.'));
  const t=el('table',undefined,'club-table'),head=el('tr'),body=el('tbody'),wrap=el('div',undefined,'club-scroll');
  ['Profissional','Filmes distintos','Visualizações','Integrantes'].forEach(v=>head.append(el('th',v)));const thead=el('thead');thead.append(head);t.append(thead);
  for(const p of a.ranking.slice(0,30)){const r=el('tr');[p.name,p.films,p.viewings,p.members].forEach(v=>r.append(el('td',String(v))));body.append(r);}
  t.append(body);wrap.append(t);replace('people-table',a.ranking.length?wrap:note('Sem créditos neste recorte.'),note(peopleRoles[role]+': '+a.uniquePeople+' profissionais distintos; '+a.covered+'/'+a.total+' obras com registros nesta função. Contagem por ID TMDB e obra distinta, sem duplicar múltiplos cargos; revisualizações apenas na coluna própria. Atores/atrizes usam código TMDB informado; desconhecidos e conflitos não são inferidos.'));
}
