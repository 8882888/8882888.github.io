'use strict';
// Bounded, in-flight de-duplicated cache for public, source-backed HTML.
// No user/session data or per-request prices may be cached.
function createRegionalHtmlCache(options={}){
 const maxEntries=options.maxEntries??96;
 const ttlMs=options.ttlMs??120000;
 const clock=options.clock??Date.now;
 if(!Number.isInteger(maxEntries)||maxEntries<1||!Number.isFinite(ttlMs)||ttlMs<=0)throw Error('invalid cache policy');
 const cache=new Map();
 const metrics={hits:0,misses:0,evictions:0,expired:0,renderFailures:0,renderCount:0,renderTotalMs:0};
 function diagnostics(){return {...metrics,entries:cache.size,maxEntries,ttlMs,averageRenderMs:metrics.renderCount?metrics.renderTotalMs/metrics.renderCount:null};}
 function get(key,makePage){
  const now=clock(),stored=cache.get(key);
  if(stored&&stored.expiresAt>now){
   metrics.hits++;
   cache.delete(key);cache.set(key,stored);
   return stored.promise;
  }
  metrics.misses++;
  if(stored)metrics.expired++;
  cache.delete(key);
  // Store the promise *before* the rendering begins so concurrent SEO
  // crawls or customer requests don't repeat the same costly HTML build.
  const value={expiresAt:now+ttlMs,promise:Promise.resolve().then(async()=>{
   const started=process.hrtime.bigint();
   try{return await makePage();}catch(error){metrics.renderFailures++;throw error;}
   finally{metrics.renderCount++;metrics.renderTotalMs+=Number(process.hrtime.bigint()-started)/1e6;}
  })};
  cache.set(key,value);
  while(cache.size>maxEntries){cache.delete(cache.keys().next().value);metrics.evictions++;}
  value.promise.catch(()=>{if(cache.get(key)===value)cache.delete(key)});
  return value.promise;
 }
 return {get,diagnostics,stats:()=>({entries:cache.size,maxEntries,ttlMs})};
}
module.exports={createRegionalHtmlCache};
