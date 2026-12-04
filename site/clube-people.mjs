export const roles={cast:'Elenco',actors:'Atores',actresses:'Atrizes',crew:'Equipe técnica',directors:'Direção',writers:'Roteiro',cinematographers:'Fotografia',editors:'Montagem',producers:'Produção',composers:'Composição musical',all:'Todos os profissionais'};
const valid=p=>Number.isSafeInteger(p?.id)&&p.id>0&&typeof p.name==='string'&&p.name.trim();
const creditFields=['cast','crew','directors','writers','cinematographers','editors','producers','composers'];
export function buildPeopleCatalog(ids,entries,sourceCacheGeneratedAt=null){
  const films={},people={};let matched=0,creditsFetched=0;
  const coverage=Object.fromEntries(Object.keys(roles).map(k=>[k,0]));
  for(const uid of [...new Set(ids)].sort()){
    const e=entries[uid];if(e?.status!=='matched')continue;
    matched++;const m=e.metadata??{},f={complete:m.creditsVersion===1&&Array.isArray(m.cast)&&Array.isArray(m.crew)};
    if(f.complete)creditsFetched++;
    for(const key of creditFields){
      f[key]=Array.isArray(m[key])?[...new Set(m[key].filter(valid).map(p=>{
        const old=people[p.id]??{name:p.name,gender:null};const g=Number.isInteger(p.gender)&&p.gender>=0&&p.gender<=3?p.gender:null;
        if(g!==null&&g!==0){if(old.gender!==null&&old.gender!==0&&old.gender!==g)old.conflict=true;else old.gender=g;}
        else if(old.gender===null)old.gender=g;
        people[p.id]=old;return p.id;
      }))].sort((a,b)=>a-b):null;
    }
    films[uid]=f;
  }
  for(const p of Object.values(people))if(p.conflict)p.gender=null;
  for(const f of Object.values(films)){
    f.actors=f.cast?.filter(id=>people[id].gender===2)??null;f.actresses=f.cast?.filter(id=>people[id].gender===1)??null;
    f.all=[...new Set(creditFields.flatMap(k=>f[k]??[]))].sort((a,b)=>a-b);
    for(const key of Object.keys(coverage))if(f[key]?.length)coverage[key]++;
  }
  return {schemaVersion:1,sourceCacheGeneratedAt,total:new Set(ids).size,matched,creditsFetched,coverage,people,films};
}
export function analyzePeople(rows,catalog,role='all'){
  if(!Object.hasOwn(roles,role))throw Error('Unknown credit role');
  const films=new Map();for(const r of rows){if(!r.filmUid)continue;const f=films.get(r.filmUid)??{members:new Set(),viewings:0};f.viewings++;if(r.username)f.members.add(r.username);films.set(r.filmUid,f);}
  const people=new Map();let covered=0,complete=0;
  for(const [uid,film] of films){
    const f=catalog?.films?.[uid];if(!f)continue;if(f.complete)complete++;
    const ids=new Set(f[role]??[]);if(ids.size)covered++;
    for(const id of ids){const person=catalog.people[id];if(!person)continue;
      const p=people.get(id)??{id,name:person.name,films:0,viewings:0,members:new Set()};p.films++;p.viewings+=film.viewings;for(const u of film.members)p.members.add(u);people.set(id,p);
    }
  }
  const ranking=[...people.values()].map(p=>({...p,members:p.members.size})).sort((a,b)=>b.films-a.films||a.name.localeCompare(b.name)||a.id-b.id);
  return {total:films.size,covered,complete,uniquePeople:ranking.length,ranking};
}
