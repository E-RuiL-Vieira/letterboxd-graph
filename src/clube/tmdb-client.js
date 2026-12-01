const API='https://api.themoviedb.org/3';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export class TmdbError extends Error {
  constructor(status){super('TMDB HTTP '+status);this.status=status;}
}
export function createTmdbClient(token,{fetchImpl=fetch,wait=sleep,intervalMs=140,attempts=4}={}){
  if(typeof token!=='string'||!token.trim())throw new Error('TMDB_API_READ_ACCESS_TOKEN is missing');
  let next=0, queue=Promise.resolve();
  async function throttle(){
    const slot=queue.then(async()=>{
      await wait(Math.max(0,next-Date.now()));
      next=Date.now()+intervalMs;
    });
    queue=slot.catch(()=>{});
    await slot;
  }
  return async function request(path,params={}){
    if(!/^\/[a-zA-Z0-9_/]+$/.test(path)||path.includes('//'))throw new Error('Invalid TMDB route');
    const url=new URL(API+path);
    for(const [key,value] of Object.entries(params))url.searchParams.set(key,String(value));
    for(let attempt=0;attempt<attempts;attempt++){
      await throttle();
      let response;
      try {
        response=await fetchImpl(url,{headers:{Authorization:'Bearer '+token.trim(),Accept:'application/json'},signal:AbortSignal.timeout(20000),redirect:'error'});
      } catch {
        if(attempt===attempts-1)throw new Error('TMDB network failure');
        await wait(500*2**attempt);continue;
      }
      if(response.ok){
        try{return await response.json();}catch{throw new Error('TMDB invalid JSON');}
      }
      if(![429,500,502,503,504].includes(response.status)||attempt===attempts-1)throw new TmdbError(response.status);
      const retry=Number(response.headers?.get('retry-after'));
      await wait(Math.max(1000*2**attempt,Number.isFinite(retry)?Math.min(120000,retry*1000):0));
    }
  };
}
