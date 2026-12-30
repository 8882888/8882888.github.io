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
 const reviewedDiscoveryMarkers={
  "/taksong/seoul/yeongdeungpo-gu/dorim-dong/": "도림동자치회관",
  "/taksong/gyeonggi/namyangju-si/onam-eup/": "오남 제1공영",
  "/taksong/seoul/songpa-gu/pungnap-dong/": "풍납유수지",
  "/taksong/chungnam/asan-si/songak-myeon/": "거산1리회관",
  "/taksong/gyeonggi/yeoju-si/gangcheon-myeon/": "긴골마을회관",
  "/taksong/busan/haeundae-gu/seokdae-dong/": "해운대수목원 야외주차장",
  "/taksong/seoul/geumcheon-gu/doksan-dong/": "독산1동 공영주차장",
  "/taksong/gangwon/chuncheon-si/gyo-dong/": "시청별관 공영주차장",
  "/taksong/gyeongnam/yangsan-si/deokgye-dong/": "덕계종합상설시장 주차장",
  "/daeri/seoul/geumcheon-gu/doksan-dong/": "독산1동 공영주차장",
  "/daeri/gangwon/chuncheon-si/gyo-dong/": "시청별관 공영주차장",
  "/daeri/jeonbuk/wanju-gun/bongdong-eup/": "봉동시장 공영주차장",
  "/taksong/daegu/dong-gu/hyomok-dong/": "효목시장",
  "/daeri/daegu/dong-gu/hyomok-dong/": "효목시장",
  "/taksong/daejeon/yuseong-gu/sinseong-dong/": "연구단지종합운동장",
  "/daeri/daejeon/yuseong-gu/sinseong-dong/": "연구단지종합운동장",
  "/taksong/ulsan/ulju-gun/seosaeng-myeon/": "진하해수욕장",
  "/taksong/seoul/gwangjin-gu/gwangjang-dong/": "비스타 워커힐 서울",
  "/taksong/gyeonggi/gwacheon-si/makgye-dong/": "서울대공원",
  "/daeri/seoul/gwangjin-gu/gwangjang-dong/": "비스타 워커힐 서울",
  "/daeri/gyeonggi/gwacheon-si/makgye-dong/": "서울대공원",
  "/daeri/gangwon/yeongwol-gun/yeongwol-eup/": "영월공설시장",
  "/taksong/gangwon/hwacheon-gun/hwacheon-eup/": "화천 산천어축제",
  "/taksong/gangwon/inje-gun/nam-myeon/": "소양호 인제 구간",
  "/taksong/jeonbuk/wanju-gun/samrye-eup/": "삼례문화예술촌",
  "/daeri/gangwon/hwacheon-gun/hwacheon-eup/": "화천 산천어축제",
  "/daeri/gangwon/inje-gun/nam-myeon/": "소양호 인제 구간",
  "/daeri/jeonbuk/wanju-gun/samrye-eup/": "삼례문화예술촌",
  "/daeri/gyeonggi/gwangmyeong-si/soha-dong/": "기아로 음식문화거리",
  "/daeri/seoul/dongdaemun-gu/jegi-dong/": "서울약령시 공영주차장",
  "/daeri/daegu/dong-gu/pyeonggwang-dong/": "평광동 사과마을",
  "/taksong/daegu/dong-gu/pyeonggwang-dong/": "평광동 사과마을",
  "/daeri/gangwon/yeongwol-gun/nam-myeon/": "동서강정원 연당원"
};
 const restored=[
  ...Object.keys(reviewedDiscoveryMarkers),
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
   if(reviewedDiscoveryMarkers[route])assert.ok(html.includes(reviewedDiscoveryMarkers[route]),route+' source-backed location must be visible');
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
 for(const route of Object.keys(reviewedDiscoveryMarkers)){
  const parent=route.replace(/[^/]+\/$/,'');
  assert.ok(owners[parent],'parent should be discoverable: '+parent);
  const parentHtml=await get(base+parent);
  assert.ok(parentHtml.includes('href="'+route+'"'),parent+' must link to '+route);
 }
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

test('four additional reviewed source localities have precise evidence and one existing discovery owner',()=>{
 const rows=[
  {
    "file": "data/naver-regional-focus-twenty-first-daeri-100.json",
    "id": 2811,
    "path": "/daeri/seoul/dongdaemun-gu/jegi-dong/",
    "key": "daeri|서울특별시 동대문구 제기동",
    "name": "서울약령시 공영주차장",
    "source": "https://www.seoulyak.com/about/location"
  },
  {
    "file": "data/naver-regional-focus-twenty-first-daeri-100.json",
    "id": 2845,
    "path": "/daeri/daegu/dong-gu/pyeonggwang-dong/",
    "key": "daeri|대구광역시 동구 평광동",
    "name": "평광동 사과마을",
    "source": "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=84107793-29b5-4395-8cd7-950731e615a6"
  },
  {
    "file": "data/naver-regional-focus-twenty-first-taksong-100.json",
    "id": 2745,
    "path": "/taksong/daegu/dong-gu/pyeonggwang-dong/",
    "key": "taksong|대구광역시 동구 평광동",
    "name": "평광동 사과마을",
    "source": "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=84107793-29b5-4395-8cd7-950731e615a6"
  },
  {
    "file": "data/naver-regional-focus-twentieth-daeri-100.json",
    "id": 2666,
    "path": "/daeri/gangwon/yeongwol-gun/nam-myeon/",
    "key": "daeri|강원특별자치도 영월군 남면",
    "name": "동서강정원 연당원",
    "source": "https://www.yw.go.kr/garden/yeondang/information"
  }
];
 const refs=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-owned-location-references.json'),'utf8'));
 for(const row of rows){
  const guide=JSON.parse(fs.readFileSync(path.join(root,row.file),'utf8')).priority.find(x=>x.id===row.id);
  assert.ok(guide&&guide.localEvidenceReviewed===true,row.path);
  assert.equal(guide.kind+'|'+guide.region,row.key);
  assert.ok(guide.pickup.includes(row.name)&&guide.pickup.length>=80&&guide.handover.length>=75,row.path);
  assert.equal(guide.bookingBody.pickup,guide.pickup);
  assert.equal(guide.bookingBody.handover,guide.handover);
  assert.equal(refs[row.key].name,row.name);
  assert.equal(refs[row.key].source,row.source);
  assert.equal(owners[row.path],'/sitemap-locality-evidence.xml');
  assert.ok(owners[row.path.replace(/[^/]+\/$/,'')]);
 }
});
