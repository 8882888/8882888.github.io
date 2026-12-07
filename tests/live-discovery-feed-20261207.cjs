'use strict';
const assert=require('node:assert/strict');
const entries=require('../data/verified-priority-lastmod.json').entries;
const owners=require('../data/sitemap-url-owners.json');
const base=process.env.DISCOVERY_AUDIT_BASE||'https://jeongukdaeri.kr';
const headers={'User-Agent':'Smart24-Discovery-Health-Probe/1.0','X-Smart24-Monitor':'github-health-probe','Accept-Encoding':'gzip'};
async function get(path,extra={}){
 return fetch(base+path,{headers:{...headers,...extra},signal:AbortSignal.timeout(12000),redirect:'error'});
}
function priorityRows(xml){
 const rows=new Map();
 for(const [,loc,tail] of xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)){
  const u=new URL(loc);assert.equal(u.origin,'https://jeongukdaeri.kr');
  const p=decodeURIComponent(u.pathname);
  assert.equal(owners[p],'/sitemap-priority.xml',p);assert.ok(!rows.has(p),p);
  rows.set(p,[...tail.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(x=>x[1]));
 }
 return rows;
}
async function main(){
 let ready=false;
 for(let i=0;i<36;i++){
  try{
   const res=await get('/sitemap-priority.xml',{'Cache-Control':'no-cache'});
   if(res.ok){
    const rows=priorityRows(await res.text());
    if(Object.entries(entries).every(([p,x])=>rows.has(p)&&rows.get(p).length===1&&rows.get(p)[0]===x.date)){ready=true;break}
   }else await res.arrayBuffer();
  }catch(e){console.log('DISCOVERY_WAIT',i+1,e.message)}
  if(i<35)await new Promise(r=>setTimeout(r,10000));
 }
 assert.ok(ready,'Expected priority modification dates not observed; deployment may be pending');
 console.log('DISCOVERY_ROLLOUT_READY',Object.keys(entries).length);
 for(const [path,pattern] of [['/sitemap-priority.xml',/<urlset\b/],['/sitemap-all.xml',/<sitemapindex\b/],['/rss.xml',/<rss\b/]]){
  const res=await get(path);assert.equal(res.status,200,path);
  assert.match(res.headers.get('content-type')||'',/xml|rss/i,path);
  const body=await res.text();assert.match(body,pattern,path);
  if(path==='/sitemap-priority.xml'){
   const rows=priorityRows(body);
   for(const [p,x] of Object.entries(entries))assert.deepEqual(rows.get(p),[x.date],p);
  }
  const etag=res.headers.get('etag');assert.ok(etag,path);
  const conditional=await get(path,{'If-None-Match':etag});assert.equal(conditional.status,304,path);
  assert.equal(conditional.headers.get('etag'),etag,path);
  assert.equal((await conditional.text()).length,0,path);
  console.log('DISCOVERY_FEED_PASS',path,'200 XML; conditional 304; stable ETag');
 }
 console.log('PASS public discovery feed response checks; not a Naver crawl or indexing result');
}
main().catch(e=>{console.error(e);process.exitCode=1});
