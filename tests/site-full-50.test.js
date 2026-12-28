#!/usr/bin/env node
'use strict';
// Smart24 exactly 50 integration checks, run against a locally started Node server.
// These assertions test public HTML, navigation, service identity, actual bytes,
// SEO plumbing and privacy. They DO NOT measure Naver ranking or prove indexing.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=new URL(process.argv[2]||'http://127.0.0.1:3000/');
const saved=new Map(),binary=new Map(),checks=[],results=[];
const timeout=25000;
const href=path=>new URL(path,base);
async function request(route,options={}){
 return fetch(href(route),{signal:AbortSignal.timeout(timeout),...options});
}
async function page(route){
 if(!saved.has(route)){
  const res=await request(route);
  saved.set(route,{res,body:await res.text()});
 }
 return saved.get(route);
}
async function bytes(route){
 if(!binary.has(route)){
  const res=await request(route);
  binary.set(route,{res,body:Buffer.from(await res.arrayBuffer())});
 }
 return binary.get(route);
}
async function json(route){
 const {res,body}=await page(route);
 assert.equal(res.status,200,'API HTTP code');
 assert.match(res.headers.get('content-type')||'',/application\/json/);
 return JSON.parse(body);
}
function check(name,action){checks.push({name,action})}
function has(text,part,message){assert.ok(text.includes(part),message||part)}
function hasAll(text,parts){parts.forEach(p=>has(text,p))}
const home=async()=>(await page('/')).body;
const asset=async(path,type)=>{
 const r=await bytes(path);
 assert.equal(r.res.status,200,path);
 assert.ok((r.res.headers.get('content-type')||'').startsWith(type),'expected MIME '+type+' for '+path);
 assert.ok(r.body.length>80,'nonempty image '+path);
 return r;
};
const card=async(query,service)=>{
 const params=new URLSearchParams({q:query});
 if(service)params.set('service',service);
 return json('/api/region-card-preview?'+params);
};
// A — hosting and search-engine entrypoints
check('01 Homepage HTTP 200 and HTML',async()=>{const {res,body}=await page('/');assert.equal(res.status,200);has(body,'<html')});
check('02 Homepage canonical primary domain',async()=>{has(await home(),'<link rel="canonical" href="https://jeongukdaeri.kr/">')});
check('03 Homepage nonempty SEO title',async()=>{assert.match(await home(),/<title>[^<]*전국대리운전[^<]*운행후기[^<]*24시탁송[^<]*<\/title>/)});
check('04 Homepage description',async()=>{assert.match(await home(),/<meta name="description" content="[^"]{40,}"/)});
check('05 Homepage robots not blocked',async()=>{const head=(await home()).split('</head>')[0];assert.doesNotMatch(head,/<meta[^>]*name="robots"[^>]*noindex/i)});
check('06 Robots public HTTP 200',async()=>{const r=await page('/robots.txt');assert.equal(r.res.status,200);has(r.body,'User-agent:')});
check('07 Robots includes priority sitemap',async()=>{has((await page('/robots.txt')).body,'Sitemap: https://jeongukdaeri.kr/sitemap-priority.xml')});
check('08 Priority sitemap valid XML URL set',async()=>{const r=await page('/sitemap-priority.xml');assert.equal(r.res.status,200);has(r.body,'<urlset')});
check('09 Taksong sitemap points to service',async()=>{has((await page('/sitemap-taksong.xml')).body,'/taksong/')});
check('10 Daeri sitemap points to service',async()=>{has((await page('/sitemap-daeri.xml')).body,'/daeri/')});
// B — mobile user experience and customer conversion
check('11 Core nav has all approved service and Kakao destinations',async()=>{
 const h=await home(),nav=h.match(/<nav class="top-nav"[\s\S]*?<\/nav>/);
 assert.ok(nav,'core nav exists');
 const links=[...nav[0].matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(x=>x[1]);
 const expected=['/daeri/','/taksong/','/service/corporate/','/service/golf/'];
 if(h.includes('id="core-services-v2"'))expected.push('/service/long-distance-daeri/');
 expected.push('https://open.kakao.com/o/sGV88r7h');
 assert.deepEqual(links,expected);
});
check('12 Mountain and southeast shortcuts preserved',async()=>{const h=await home();hasAll(h,['id="priority-region-shortcuts-20261103"','/설악산탁송/','/지리산탁송/','/taksong/busan/','/taksong/daegu/','/taksong/ulsan/','/taksong/gyeongnam/changwon-si/'])});
check('13 Mobile viewport declaration',async()=>{assert.match(await home(),/<meta name="viewport" content="width=device-width[^"]*"/)});
check('14 Mobile two-column core menu CSS',async()=>{has(await home(),'.top-nav>.top-nav-inner{grid-template-columns:repeat(2,minmax(0,1fr))!important}')});
check('15 Representative call link is dialable',async()=>{has(await home(),'href="tel:18114294"')});
check('16 Kakao open chat link retains security attrs',async()=>{const h=await home();assert.match(h,/<a[^>]*href="https:\/\/open.kakao.com\/o\/sGV88r7h"[^>]*rel="noopener noreferrer"/)});
check('17 Quote lookup preserves all three inputs',async()=>{const h=await home(),start=h.indexOf('id="homepage-fare-top"');assert.ok(start>0);const form=h.slice(start,start+2200);hasAll(form,['name="from"','name="to"','name="service"'])});
check('18 Homepage card search is an actual form',async()=>{hasAll(await home(),['id="nationwide-live-locality-form-20261107"','data-card-preview-form','data-card-preview-output'])});
check('19 Responsive card stylesheet served',async()=>{const r=await page('/assets/region-card-preview.css');assert.equal(r.res.status,200);has(r.body,'.smart24-card-grid')});
check('20 Card interaction script served',async()=>{const r=await page('/assets/region-card-preview.js');assert.equal(r.res.status,200);hasAll(r.body,['openZoom','previewImage','AbortController'])});
// C — product/service navigation and locality semantics
async function nationalHubImageMetadata(kind,label){
 const r=await page('/'+kind+'/');assert.equal(r.res.status,200);has(r.body,label);
 const head=r.body.split('</head>')[0],image='/assets/smart24-'+kind+'-brand.png';
 for(const [key,value] of [['og:image:type','image/png'],['og:image:width','1200'],['og:image:height','800'],['og:image:alt','전국 '+label+' 전용 상담 명함 1811-4294']]){
  assert.equal((head.match(new RegExp('property="'+key+'"','g'))||[]).length,1,kind+' '+key);
  has(head,'property="'+key+'" content="'+value+'"');
 }
 assert.ok(head.includes('property="og:image" content="https://jeongukdaeri.kr'+image+'"'));
 const png=await asset(image,'image/png');
 assert.equal(png.body.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(png.body.readUInt32BE(16),1200);assert.equal(png.body.readUInt32BE(20),800);
}
check('21 Daeri hub HTTP 200, service heading and exact PNG preview metadata',async()=>nationalHubImageMetadata('daeri','대리운전'));
check('22 Taksong hub HTTP 200, service heading and exact PNG preview metadata',async()=>nationalHubImageMetadata('taksong','자동차탁송'));
check('23 Corporate service hub and specialized service image metadata',async()=>{
 for(const [route,img,w,h] of [
 ['/service/corporate/','/assets/service-daeri-visual.svg',1200,630],
 ['/service/long-distance-daeri/','/keyword-card/long-daeri.svg',1200,800],
 ['/service/card-daeri/','/keyword-card/personal-card-daeri.svg',1200,800],
 ['/service/heavy-truck-taksong/','/assets/service-taksong-visual.svg',1200,630]
 ]){
  const r=await page(route);assert.equal(r.res.status,200,route);
  const head=r.body.split('</head>')[0],host='https://jeongukdaeri.kr';
  for(const [key,value] of [['og:url',host+route],['og:image',host+img],['og:image:width',String(w)],['og:image:height',String(h)]]){
   assert.equal((head.match(new RegExp('property="'+key+'"','g'))||[]).length,1,route+' '+key);
   has(head,'property="'+key+'" content="'+value+'"');
  }
  assert.match(head,/property="og:image:alt" content="[^"]+"/);
  has(head,'name="twitter:image" content="'+host+img+'"');
  const svg=(await asset(img,'image/svg+xml')).body.toString('utf8');
  const root=svg.match(/<svg\b[^>]*>/)?.[0]||'';
  has(root,'width="'+w+'"');has(root,'height="'+h+'"');
 }
 const purpose=await page('/service/taksong-purpose/');assert.equal(purpose.res.status,200);
 const h=purpose.body.split('</head>')[0];has(h,'property="og:url" content="https://jeongukdaeri.kr/service/taksong-purpose/"');
 assert.match(h,/property="og:title" content="[^"]+"/);assert.match(h,/property="og:description" content="[^"]+"/);
});
check('24 Golf driving service hub HTTP 200',async()=>{assert.equal((await page('/service/golf/')).res.status,200)});
check('25 Region directory accessible',async()=>{const r=await page('/region/');assert.equal(r.res.status,200);has(r.body,'지역')});
check('26 Exact Busan daeri search opens its canonical local driver card',async()=>{const r=await page('/region/?q='+encodeURIComponent('부산대리운전'));assert.equal(r.res.status,200);assert.equal(new URL(r.res.url).pathname,'/daeri/busan/');has(r.body,'부산대리운전');has(r.body,'/card/area-')});
check('27 Typed Busan daeri keyword chooses driver',async()=>{const r=await card('부산대리운전');assert.equal(r.status,'matched');assert.deepEqual(r.cards.map(x=>x.kind),['daeri'])});
check('28 Typed Ulsan taksong keyword chooses taksong',async()=>{const r=await card('울산탁송');assert.equal(r.status,'matched');assert.equal(r.region,'울산광역시');assert.deepEqual(r.cards.map(x=>x.kind),['taksong'])});
check('29 Ambiguous Gwangju never silently chooses',async()=>{const r=await card('광주');assert.equal(r.status,'ambiguous');assert.equal(r.cards.length,0)});
check('30 Jeju taksong dedicated consultation preserved',async()=>{const r=await card('제주도탁송');assert.equal(r.cards[0].phone,'1877-5245')});
// D — generated image correctness, delivery and caching
check('31 Busan driver PNG is genuine PNG',async()=>{const p=await asset('/card/area-494-daeri-brand-v7.png','image/png');assert.equal(p.body.subarray(0,8).toString('hex'),'89504e470d0a1a0a')});
check('32 Ulsan taksong PNG is genuine PNG',async()=>{const p=await asset('/card/area-1855-taksong-brand-v7.png','image/png');assert.equal(p.body.subarray(0,8).toString('hex'),'89504e470d0a1a0a')});
check('33 Busan driver optimized WebP delivered',async()=>{const p=await asset('/card/area-494-daeri-brand-v7.webp','image/webp');assert.equal(p.body.toString('ascii',8,12),'WEBP')});
check('34 Ulsan taksong optimized WebP delivered',async()=>{const p=await asset('/card/area-1855-taksong-brand-v7.webp','image/webp');assert.equal(p.body.toString('ascii',8,12),'WEBP')});
check('35 Optimized WebP smaller than crawler PNG',async()=>{const p=await bytes('/card/area-1855-taksong-brand-v7.png'),w=await bytes('/card/area-1855-taksong-brand-v7.webp');assert.ok(w.body.length<p.body.length,'responsive WebP size should be smaller')});
check('36 Optimized WebP has ETag',async()=>{const p=await bytes('/card/area-1855-taksong-brand-v7.webp');assert.ok(p.res.headers.get('etag'))});
check('37 Conditional image cache responds 304',async()=>{const p=await bytes('/card/area-1855-taksong-brand-v7.webp');const c=await request('/card/area-1855-taksong-brand-v7.webp',{headers:{'if-none-match':p.res.headers.get('etag')}});assert.equal(c.status,304)});
check('38 Driver and taksong cards have separate image URLs',async()=>{const r=await card('부산');assert.deepEqual(r.cards.map(x=>x.kind),['daeri','taksong']);assert.notEqual(r.cards[0].image,r.cards[1].image)});
check('39 Seoraksan text-only fare SVG available',async()=>{await asset('/assets/seoraksan-taksong-fares.svg','image/svg+xml')});
check('40 Jirisan text-only fare SVG available',async()=>{await asset('/assets/jirisan-taksong-fares.svg','image/svg+xml')});
// E — fare integrity, authentic review evidence and tracking privacy
check('41 Seoraksan six legacy price routes preserved',async()=>{const r=await page('/설악산탁송/');assert.equal(r.res.status,200);hasAll(r.body,['mountain-route-fare-table-202611','오색','한계령','백담사','남교리','7만원','8만원'])});
check('42 Jirisan six current winter fare routes preserved',async()=>{const r=await page('/지리산탁송/');assert.equal(r.res.status,200);hasAll(r.body,['mountain-route-fare-table-202611','성삼재','중산리','대원사','화엄사','13만원']);const table=r.body.match(/<section\b[^>]*id="mountain-route-fare-table-202611"[^>]*>[\s\S]*?<table\b[^>]*>([\s\S]*?)<\/table>/);assert.ok(table,"Winter fare table must exist");assert.equal((table[1].match(/13만원/g)||[]).length,6)});
check('43 Cycling historical fares and anchor preserved',async()=>{const r=await page('/special/cycling-trail-transport/');assert.equal(r.res.status,200);hasAll(r.body,['cycling-route-fare-table-202611','경포대','통일전망대','영산강','섬진강','금강','오천'])});
check('44 Current fares explicitly not guaranteed',async()=>{const h=(await page('/special/cycling-trail-transport/')).body;assert.ok(h.includes('현재 확정 견적이 아닙니다')||h.includes('현재 확정견적이 아닙니다'))});
check('45 Completed rides explicitly separated from Naver posts',async()=>{const r=await page('/reviews/history/');assert.equal(r.res.status,200);hasAll(r.body,['history-original-distinction','네이버 블로그 공개 원문 자료실'])});
check('46 Naver blog archive directory works',async()=>{const r=await page('/blog/');assert.equal(r.res.status,200);has(r.body,'네이버 블로그')});
check('47 Taksong historical reviews filter works',async()=>{const r=await page('/reviews/history/?kind=taksong');assert.equal(r.res.status,200);has(r.body,'자동차탁송')});
check('48 Daeri historical reviews filter works',async()=>{const r=await page('/reviews/history/?kind=daeri');assert.equal(r.res.status,200);has(r.body,'대리운전')});
check('49 Homepage counters labelled, not called search impressions',async()=>{const h=await home();hasAll(h,['오늘 접속기록','누적 접속기록','전화클릭','네이버 검색','id="phone-click-number"','id="traffic-call-trigger"']);assert.match(h,/전화클릭\s*<strong id="phone-click-number"/);assert.ok(!h.includes('전화버튼 클릭 <strong id="phone-click-number"'))});
check('50 Public rides API excludes precise departure times',async()=>{const data=await json('/api/public-rides');assert.ok(Array.isArray(data));assert.ok(data.every(r=>!('time' in r)&&!('departure_time' in r)))});
async function main(){
 assert.equal(checks.length,50,'Exactly 50 independent checks');
 for(const {name,action} of checks){
  try{await action();results.push({name,passed:true});console.log('PASS '+name)}
  catch(error){results.push({name,passed:false,error:String(error?.message||error)});console.error('FAIL '+name+': '+String(error?.message||error))}
 }
 const passed=results.filter(r=>r.passed).length;
 console.log('SMART24_50_AUDIT '+passed+'/50 passed; failed '+(50-passed));
 if(process.env.GITHUB_STEP_SUMMARY){
  const lines=['## Smart24 site 50-point pre-deploy audit','','| # | Check | Result |','|---:|---|---|'];
  results.forEach((r,i)=>lines.push('| '+(i+1)+' | '+r.name.replace(/^\d+ /,'')+' | '+(r.passed?'PASS':'FAIL: '+r.error.replaceAll('|','/'))+' |'));
  lines.push('', '**Passed '+passed+'/50**','');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n');
 }
 if(passed!==50)process.exitCode=1;
}
main().catch(error=>{console.error(error);process.exitCode=1});
