'use strict';
// Bounded, in-flight de-duplicated cache for public, source-backed HTML.
// No user/session data or per-request prices may be cached.
function createRegionalHtmlCache(options={}){
 const maxEntries=options.maxEntries??96;
 const ttlMs=options.ttlMs??120000;
 const clock=options.clock??Date.now;
 if(!Number.isInteger(maxEntries)||maxEntries<1||!Number.isFinite(ttlMs)||ttlMs<=0)throw Error('invalid cache policy');
 const cache=new Map();
 const metrics={hits:0,pendingHits:0,readyHits:0,misses:0,evictions:0,expired:0,renderFailures:0,renderCount:0,renderTotalMs:0};
 function diagnostics(){
  const now=clock();
  let pendingEntries=0,estimatedHtmlPayloadBytes=0,expiredEntries=0,expiredEstimatedHtmlPayloadBytes=0;
  for(const value of cache.values()){
   if(!value.settled)pendingEntries++;
   estimatedHtmlPayloadBytes+=value.estimatedPayloadBytes;
   if(value.expiresAt<=now){expiredEntries++;expiredEstimatedHtmlPayloadBytes+=value.estimatedPayloadBytes;}
  }
  return {...metrics,entries:cache.size,maxEntries,ttlMs,pendingEntries,expiredEntries,estimatedHtmlPayloadBytes,expiredEstimatedHtmlPayloadBytes,
   payloadEstimateScope:'Retained HTML string code units times two (or buffer length); excludes object overhead, shared backing storage and process heap.',
   averageRenderMs:metrics.renderCount?metrics.renderTotalMs/metrics.renderCount:null};
 }
 function get(key,makePage){
  const now=clock(),stored=cache.get(key);
  if(stored&&stored.expiresAt>now){
   metrics.hits++;
   if(stored.settled)metrics.readyHits++;else metrics.pendingHits++;
   cache.delete(key);cache.set(key,stored);
   return stored.promise;
  }
  metrics.misses++;
  if(stored)metrics.expired++;
  cache.delete(key);
  // Store the promise *before* the rendering begins so concurrent SEO
  // crawls or customer requests don't repeat the same costly HTML build.
  const value={expiresAt:now+ttlMs,settled:false,estimatedPayloadBytes:0,promise:Promise.resolve().then(async()=>{
   const started=process.hrtime.bigint();
   try{
    const page=await makePage();
    value.estimatedPayloadBytes=typeof page==='string'?page.length*2:Buffer.isBuffer(page)?page.length:0;
    return page;
   }catch(error){metrics.renderFailures++;throw error;}
   finally{value.settled=true;metrics.renderCount++;metrics.renderTotalMs+=Number(process.hrtime.bigint()-started)/1e6;}
  })};
  cache.set(key,value);
  while(cache.size>maxEntries){cache.delete(cache.keys().next().value);metrics.evictions++;}
  value.promise.catch(()=>{if(cache.get(key)===value)cache.delete(key)});
  return value.promise;
 }
 return {get,diagnostics,stats:()=>({entries:cache.size,maxEntries,ttlMs})};
}
module.exports={createRegionalHtmlCache};
