'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const net=require('node:net');

const root=path.resolve(__dirname,'..');
const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
const {loadPublishedCases}=require('../lib/published-case-feed');
const ns='http://www.sitemaps.org/schemas/sitemap/0.9';

async function unusedPort(){
 const server=net.createServer();
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 const port=server.address().port;
 await new Promise(resolve=>server.close(resolve));
 return port;
}
async function get(url){
 const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
 assert.equal(response.status,200,'Expected HTTP 200 for '+url);
 return response.text();
}
function locs(xml,tag){
 return [...xml.matchAll(new RegExp(`<${tag}[^>]*>[\\s\\S]*?<loc>([^<]+)<\\/loc>[\\s\\S]*?<\\/${tag}>`,'g'))].map(x=>x[1]);
}

test('live sitemap output preserves all registered canonical URLs exactly once under one owner',async t=>{
 const port=await unusedPort();
 const child=spawn(process.execPath,['server.js'],{
  cwd:root,
  env:{...process.env,PORT:String(port),PUBLIC_HOST:'example.com'},
  stdio:'ignore'
 });
 t.after(()=>{if(!child.killed)child.kill('SIGTERM')});
 const base='http://127.0.0.1:'+port;
 let ready=false,lastError;
 for(let i=0;i<100;i++){
  if(child.exitCode!==null)throw new Error('server exited before readiness: '+child.exitCode);
  try{await get(base+'/health');ready=true;break}catch(error){lastError=error;await new Promise(resolve=>setTimeout(resolve,250))}
 }
 assert.ok(ready,'server did not become ready: '+lastError);
 const restored=[
  "/taksong/gangwon/yangyang-gun/seo-myeon/osaek-ri/",
  "/daeri/gangwon/yangyang-gun/seo-myeon/osaek-ri/",
  "/daeri/gyeonggi/gapyeong-gun/jojong-myeon/hyeon-ri/",
  "/taksong/gyeonggi/gapyeong-gun/jojong-myeon/hyeon-ri/",
  "/taksong/busan/busanjin-gu/bujeon-dong/",
  "/taksong/busan/suyeong-gu/gwangan-dong/",
  "/daeri/busan/haeundae-gu/u-dong/",
  "/daeri/busan/busanjin-gu/bujeon-dong/",
  "/daeri/busan/suyeong-gu/gwangan-dong/",
  "/daeri/ulsan/ulju-gun/eonyang-eup/"
];
 for(const route of restored)assert.equal(owners[route],'/sitemap-locality-evidence.xml',route);
 const inspect=process.env.CHECK_ALL_REGIONAL_OWNERS==='1'
  ?Object.keys(owners).filter(route=>/^\/(?:daeri|taksong)\/.+\/$/.test(route)):restored;
 const failures=[];
 for(const route of inspect){
  try{
   const response=await fetch(base+route,{redirect:'manual',signal:AbortSignal.timeout(30000)});
   const html=await response.text();
   assert.equal(response.status,200);
   if(route==='/taksong/gangwon/yangyang-gun/seo-myeon/osaek-ri/')assert.ok(html.includes('id="osaek-hiking-pickup"')&&html.includes('백담사 입구까지 8만원'));
   const head=html.split(/<\/head>/i)[0];
   const tags=head.match(/<meta\b[^>]*>/gi)||[];
   const directives=tags.filter(tag=>/\bname=["'](?:robots|yeti|naverbot|googlebot|bingbot)["']/i.test(tag));
   assert.doesNotMatch([response.headers.get('x-robots-tag'),...directives].join(' '),/\b(?:noindex|none)\b/i);
   const links=(head.match(/<link\b[^>]*>/gi)||[]).filter(tag=>/rel=["']canonical["']/i.test(tag));
   assert.equal(links.length,1);
   assert.equal(decodeURI(new URL(links[0].match(/href=["']([^"']+)/i)[1]).pathname),route);
  }catch(error){failures.push([route,error.message.slice(0,180)])}
 }
 assert.deepEqual(failures,[]);
 // Independently reviewed booking pages must remain indexable with either
 // a regular browser or a simulated Yeti UA; this is not proof of Naver indexing.
 const reviewedVillageMarkers={
  '/daeri/gangwon/yangyang-gun/seo-myeon/osaek-ri/':'osaek-return-driver',
  '/taksong/gangwon/yangyang-gun/seo-myeon/osaek-ri/':'osaek-hiking-pickup',
  '/daeri/gyeonggi/gapyeong-gun/jojong-myeon/hyeon-ri/':'hyeon-ri-driver',
  '/taksong/gyeonggi/gapyeong-gun/jojong-myeon/hyeon-ri/':'hyeon-ri-transfer'
 };
 for(const [route,marker] of Object.entries(reviewedVillageMarkers)){
  for(const ua of ['Mozilla/5.0','Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)']){
   const response=await fetch(base+route,{headers:{'User-Agent':ua},redirect:'manual',signal:AbortSignal.timeout(30000)});
   assert.equal(response.status,200,route+' '+ua);
   const html=await response.text(),head=html.split(/<\/head>/i)[0];
   assert.ok(html.includes('id="'+marker+'"'),route+' reviewed content must be visible');
   const robots=(head.match(/<meta\b[^>]*>/gi)||[]).filter(tag=>/\bname=["'](?:robots|yeti|naverbot|googlebot|bingbot)["']/i.test(tag));
   assert.doesNotMatch([response.headers.get('x-robots-tag'),...robots].join(' '),/\b(?:noindex|none)\b/i,route+' '+ua);
  }
 }
 // Check robots delivery and the high-intent business hubs with the same
 // browser/crawler probes. A simulated Yeti UA is not a search-engine index.
 const discoveryUas=['Mozilla/5.0','Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)'];
 const businessHubs=[
  '/','/daeri/','/taksong/','/fare/','/fare/jeju/',
  '/service/long-distance-daeri/','/service/long-distance-taksong/',
  '/service/golf/','/service/corporate/','/service/card-daeri/',
  '/service/taksong/','/service/heavy-truck-taksong/',
  '/설악산탁송/','/지리산탁송/',
  '/route-taksong/courses/eastcoast/','/route-taksong/courses/seomjin/'
 ];
 let baselineRobots;
 for(const ua of discoveryUas){
  const robotsResponse=await fetch(base+'/robots.txt',{headers:{'User-Agent':ua},redirect:'manual',signal:AbortSignal.timeout(30000)});
  assert.equal(robotsResponse.status,200,'robots response: '+ua);
  assert.match(robotsResponse.headers.get('content-type')||'',/^text\/plain\b/i);
  const robotsText=await robotsResponse.text();
  assert.match(robotsText,/^User-agent:\s*\*\s*$/mi);
  assert.match(robotsText,/^Allow:\s*\/\s*$/mi);
  assert.doesNotMatch(robotsText,/^Disallow:\s*\/\s*$/mi);
  assert.match(robotsText,/^Sitemap:\s*https:\/\/example\.com\/sitemap-all\.xml\s*$/mi);
  if(baselineRobots===undefined)baselineRobots=robotsText;else assert.equal(robotsText,baselineRobots,'robots must not vary for Yeti');
  for(const route of businessHubs){
   assert.ok(owners[route],'business hub must be sitemap-owned: '+route);
   const response=await fetch(base+route,{headers:{'User-Agent':ua},redirect:'manual',signal:AbortSignal.timeout(30000)});
   assert.equal(response.status,200,route+' '+ua);
   assert.match(response.headers.get('content-type')||'',/^text\/html\b/i,route);
   const html=await response.text(),head=html.split(/<\/head>/i)[0];
   const directives=(head.match(/<meta\b[^>]*>/gi)||[]).filter(tag=>/\bname=["'](?:robots|yeti|naverbot|googlebot|bingbot)["']/i.test(tag));
   assert.doesNotMatch([response.headers.get('x-robots-tag'),...directives].join(' '),/\b(?:noindex|none)\b/i,route+' '+ua);
   const canonicals=(head.match(/<link\b[^>]*>/gi)||[]).filter(tag=>/\brel=["']canonical["']/i.test(tag));
   assert.equal(canonicals.length,1,route+' canonical count '+ua);
   const href=canonicals[0].match(/\bhref=["']([^"']+)/i);
   assert.ok(href,route+' canonical href');
   const canonicalUrl=new URL(href[1]);
   assert.equal(canonicalUrl.protocol,'https:',route+' canonical protocol');
   assert.ok(['example.com','jeongukdaeri.kr'].includes(canonicalUrl.hostname),route+' canonical site');
   assert.equal(decodeURI(canonicalUrl.pathname),route,route+' canonical path '+ua);
   assert.equal(canonicalUrl.search,'',route+' canonical query');
   assert.equal(canonicalUrl.hash,'',route+' canonical fragment');
   assert.match(html,/<h1\b[^>]*>[\s\S]*?<\/h1>/i,route+' server-rendered H1');
  }
 }
 const diagnostic=await fetch(base+'/health/locality-sitemaps.json',{signal:AbortSignal.timeout(30000)});
 assert.match(diagnostic.headers.get('x-robots-tag')||'',/\bnoindex\b/i,'keep diagnostics excluded');
 async function verifyRevalidation(feedPath){
  const url=base+feedPath;
  const headers={'X-Smart24-Monitor':'github-health-probe','User-Agent':'Smart24-Sitemap-Regression/1.0'};
  const initial=await fetch(url,{headers,signal:AbortSignal.timeout(15000)});
  assert.equal(initial.status,200,feedPath);
  const tag=initial.headers.get('etag');
  assert.match(tag||'',/^W\/"[a-f0-9]{64}"$/,feedPath+' final XML ETag');
  const xml=await initial.text();
  assert(xml.length>0);
  const again=await fetch(url,{headers:{...headers,'If-None-Match':tag},signal:AbortSignal.timeout(15000)});
  assert.equal(again.status,304,feedPath+' unchanged feed');
  assert.equal(again.headers.get('etag'),tag);
  assert.equal(await again.text(),'');
  if(feedPath==='/sitemap-all.xml'){
   const changed=await fetch(url,{headers:{...headers,'If-None-Match':'"different"'},signal:AbortSignal.timeout(15000)});
   assert.equal(changed.status,200);
   assert.equal(await changed.text(),xml);
  }
  return xml;
 }
 const index=await verifyRevalidation('/sitemap-all.xml');
 const feedPaths=locs(index,'sitemap').map(value=>new URL(value).pathname);
 assert.equal(feedPaths.length,21,'integrated index lists only URL-set feeds with owned URLs');
 const emitted=[];
 for(const feedPath of feedPaths){
  const xml=await verifyRevalidation(feedPath);
  assert.match(xml,/<urlset\b/,'expected a URL-set at '+feedPath);
  for(const value of locs(xml,'url')){
   const route=decodeURIComponent(new URL(value).pathname);
   assert.equal(owners[route],feedPath,'wrong or missing owner for '+route);
   emitted.push(route);
  }
 }
 const emittedSet=new Set(emitted);
 const missing=Object.keys(owners).filter(route=>!emittedSet.has(route));
 const missingDetails=[];
 for(const route of missing){
  const response=await fetch(base+route,{redirect:'manual',signal:AbortSignal.timeout(15000)});
  const head=(await response.text()).split(/<\/head>/i)[0];
  const canonical=(head.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i)||[])[0]||'';
  const robots=(head.match(/<meta\b[^>]*name=["']robots["'][^>]*>/i)||[])[0]||'';
  missingDetails.push({route,status:response.status,location:response.headers.get('location'),canonical,robots,xRobots:response.headers.get('x-robots-tag')});
 }
 assert.deepEqual(missing,[],'registered URLs missing from feeds: '+JSON.stringify(missingDetails));
 assert.equal(emitted.length,Object.keys(owners).length,'all registered URLs must remain in feeds');
 assert.equal(new Set(emitted).size,emitted.length,'a URL must be listed in only one feed');
 assert.deepEqual(new Set(emitted),new Set(Object.keys(owners)),'the unique URL set must be unchanged');
 assert.ok(Object.keys(owners).length>=4308,'preserve the 4,303 baseline URLs and five restored cases');
 for(const ride of loadPublishedCases(root))assert.equal(owners[ride.path],'/sitemap-published.xml','published case must have dedicated owner: '+ride.path);
 assert.equal(ns,'http://www.sitemaps.org/schemas/sitemap/0.9');
});
