import test from 'node:test';
import assert from 'node:assert/strict';
import {awardDefinitions,calculateAwards} from '../src/clube/awards.js';
const event=(id,rating,date='2026-02-01')=>({filmUid:'film:'+id,title:'Film '+id,year:2000+id,date,rating});
test('exactly 29 approved awards, tied participation and no fabricated winners',()=>{
 const season={year:2026,films:[event(1,4)]},members=['a','b'],diaries={a:{diary:[event(1,4)]},b:{diary:[event(1,3)]}};
 const a=calculateAwards(season,members,diaries,{});
 assert.deepEqual(awardDefinitions.map(d=>d.id),Array.from({length:29},(_,i)=>String(i+1).padStart(2,'0')));
 assert.equal(a.awards.length,29);assert.deepEqual(a.awards[0].winners.map(w=>w.id),['a','b']);
 assert.equal(a.awards.find(x=>x.id==='09').status,'insufficient_data');
 assert.equal(a.awards.find(x=>x.id==='24').winners.length,0);
});
test('awards deduplicate people, convert TMDB ratings, and account for historical rewatches',()=>{
 const season={year:2026,films:[event(1,4),event(2,3)]},members=['a','b'];
 const diaries={a:{diary:[event(1,2,'2025-12-31'),event(1,5),event(2,4)]},b:{diary:[event(1,4),event(2,2)]}};
 const person={id:5,name:'Actor',gender:2},entry=(voteAverage,popularity)=>({status:'matched',metadata:{creditsVersion:1,cast:[person,person],crew:[person],runtimeMinutes:100,popularity,voteAverage,voteCount:100}});
 const a=calculateAwards(season,members,diaries,{'film:1':entry(6,1),'film:2':entry(8,5)},{minFilms:2,minPairRatings:2,minPeerRatings:2,minConditional:1,minFilmRatings:2,minPersonFilms:2});
 const get=id=>a.awards.find(x=>x.id===id);
 assert.equal(get('19').winners[0].value,2);assert.equal(get('27').winners[0].value,2);
 assert.equal(get('18').winners[0].id,'a');assert.equal(get('18').winners[0].value,.5);
 assert.equal(get('24').winners[0].value,1.5);assert.equal(get('25').winners[0].value,-1);
 assert.equal(get('23').winners[0].id,'film:1');assert.equal(get('26').winners.length,0);
});

test('approved editorial names are exact and ordered',()=>{assert.deepEqual(awardDefinitions.map(a=>a.name),["Membro de Ouro","Maior Desocupado","Maior Desocupado (em dias)","Maior Diversidade de décadas","Maior Diversidade de países","Maior Diversidade de gêneros","Fã De Filme Velho","Cérebro de TIktok","Almas Gêmeas","Os Inseparáveis","Arqui-inimigos","Advogado do Diabo","Pior Gosto","Inimigo do Consenso","O Equilibrado","Mau Coração","Bom Coração","Maior taxa de revisualizações","Ator Mais Presente","Gosto mais cult","Gosto mais próximo","Fã","Cult Classic","Injustiçado pelo Público","Superestimado pelo Público","Atriz Mais Presente","Profissional mais frequente no repertório","Menor duração mediana","Maior duração mediana"]);});
