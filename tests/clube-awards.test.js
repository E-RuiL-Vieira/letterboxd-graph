import test from 'node:test';
import assert from 'node:assert/strict';
import {awardDefinitions,calculateAwards} from '../src/clube/awards.js';
const event=(id,rating,date='2026-02-01')=>({filmUid:'film:'+id,title:'Film '+id,year:2000+id,date,rating});
test('exactly 27 approved awards, tied participation and no fabricated winners',()=>{
 const season={year:2026,films:[event(1,4)]},members=['a','b'],diaries={a:{diary:[event(1,4)]},b:{diary:[event(1,3)]}};
 const a=calculateAwards(season,members,diaries,{});
 assert.deepEqual(awardDefinitions.map(d=>d.id),["02","03","18","04","05","06","07","08","28","29","20","09","10","11","12","13","14","16","17","21","30","31","32","23","24","25","01"]);
 assert.equal(a.awards.length,27);assert.deepEqual(a.awards.at(-1).winners.map(w=>w.id),['a','b']);
 assert.equal(a.awards.find(x=>x.id==='09').status,'insufficient_data');
 assert.equal(a.awards.find(x=>x.id==='24').winners.length,0);
});
test('awards convert TMDB ratings, and account for historical rewatches',()=>{
 const season={year:2026,films:[event(1,4),event(2,3)]},members=['a','b'];
 const diaries={a:{diary:[event(1,2,'2025-12-31'),event(1,5),event(2,4)]},b:{diary:[event(1,4),event(2,2)]}};
 const person={id:5,name:'Actor',gender:2},entry=(voteAverage,popularity)=>({status:'matched',metadata:{creditsVersion:1,cast:[person,person],crew:[person],runtimeMinutes:100,popularity,voteAverage,voteCount:100}});
 const a=calculateAwards(season,members,diaries,{'film:1':entry(6,1),'film:2':entry(8,5)},{minFilms:2,minPairRatings:2,minPeerRatings:2,minConditional:1,minFilmRatings:2,minPersonFilms:2});
 const get=id=>a.awards.find(x=>x.id===id);
 assert.equal(get('18').winners[0].id,'a');assert.equal(get('18').winners[0].value,.5);
 assert.equal(get('24').winners[0].value,1.5);assert.equal(get('25').winners[0].value,-1);
 assert.equal(get('23').winners[0].id,'film:1');
});

test('approved editorial names are exact and ordered',()=>assert.deepEqual(awardDefinitions.map(a=>a.name),["Maior Desocupado","Maior Desocupado (em dias)","Maior taxa de revisualizações","Maior Diversidade de décadas","Maior Diversidade de países","Maior Diversidade de gêneros","Fã de Filme Velho","Fã de Novidade","Cérebro de TikTok","Fã de Satantango","Gosto mais cult","Almas Gêmeas","Os Inseparáveis","Arqui-inimigos","Advogado do Diabo","Pior Gosto","Inimigo do Consenso","Mau Coração","Bom Coração","Em Cima do Muro","O Nerd","O Hater","Relação Tóxica","Cult Classic","Injustiçado pelo Público","Superestimado pelo Público","Membro de Ouro"]));
test('genre awards use latest rated films, fractional viewing frequency and signed preference',()=>{
 const rs=Array.from({length:20},(_,i)=>event(i+1,i<5?5:i<10?1:3));
 const entries=Object.fromEntries(rs.map((r,i)=>[r.filmUid,{status:'matched',metadata:{genres:[{id:i<5?1:i<10?2:3,name:i<5?'High':i<10?'Low':'Mid'}]}}]));
 const a=calculateAwards({year:2026,films:rs},['a'],{a:{diary:rs}},entries);
 const get=id=>a.awards.find(x=>x.id===id).winners[0];
 assert.equal(get('30').genre,'High');assert.equal(get('30').value,2);
 assert.equal(get('31').genre,'Low');assert.equal(get('31').value,-2);
 assert.equal(get('32').value,.5);assert.equal(get('32').frequency,.25);
});
