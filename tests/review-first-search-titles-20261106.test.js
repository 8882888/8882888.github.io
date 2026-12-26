'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pages=JSON.parse(read('data/seo-pages.json')).pages;
const byPath=new Map(pages.map(x=>[x.path,x]));
const home=read('index.html');
const long=read('service/long-distance-daeri/index.html');
const server=read('server.js');
for(const route of ['/','/taksong/']){
 const page=byPath.get(route);
 assert(page,'Missing service SEO metadata: '+route);
 if(route==='/') assert(/운행(?:기록·)?후기|운행기록·후기/.test(page.title),'Homepage review title must remain visible');
 else {
  assert.equal(page.title,'전국 자동차탁송 비용 조회 | 출발·도착 예상요금·예약','Preserve approved national transport CTR experiment');
  assert.match(page.description,/실제 운행(?:후기|기록)/,'Transport description must retain verified evidence signal');
  assert(server.includes('verifiedTaksongProof.length'),'Transport hub must retain verified evidence filter');
 }
 assert(page.description.includes('운행'),'Review title needs context in its search description: '+route);
 assert(page.title.length<=75,'Avoid overly long search title: '+route);
}
assert.match(byPath.get('/daeri/').title,/^전국대리운전 비용 조회·전화예약/,'Driver title should preserve approved cost and phone booking intent');
assert.doesNotMatch(byPath.get('/daeri/').title,/후기/,'Driver title should prioritize booking instead of reviews');
assert.match(byPath.get('/daeri/').description,/출발·도착지별 예상요금/,'Driver description should prioritize regional booking');
assert.equal((home.match(/<title>(.*?)<\/title>/)||[])[1],byPath.get('/').title,'Homepage source and runtime titles must match');
assert(home.includes('id="homepage-verified-reviews-first-20261106"'),'Review-first homepage section missing');
assert(home.includes('href="/reviews/history/?kind=daeri"')&&home.includes('href="/reviews/history/?kind=taksong"'),'Review-first links must route to actual evidence');
assert(home.includes('과거 요금은 현재 확정 견적이 아닙니다'),'Never present historical fares as guaranteed');
const longSeo=byPath.get('/service/long-distance-daeri/');
assert.match(longSeo.title,/장거리대리운전.*편도예약.*요금조회/,'Intercity driver title must preserve current booking intent');
assert.equal(long.match(/<title>(.*?)<\/title>/)?.[1],longSeo.title,'Static and runtime titles must agree');
const recordSection=long.match(/<section id="national-long-distance-records">([\s\S]*?)<\/section>/)?.[1]||'';
assert(recordSection.includes('장거리 대리운전 실제 운행과 요금'),'Visible verified intercity records missing');
const {loadPublishedCases}=require('../lib/published-case-feed');
const published=new Map(loadPublishedCases(root).map(row=>[row.path,row]));
const links=[...recordSection.matchAll(/href="(\/reviews\/verified\/[a-f0-9]{16}\/)"/g)].map(match=>match[1]);
assert(new Set(links).size>=2,'At least two distinct published ride examples required');
for(const route of links)assert.equal(published.get(route)?.service,'daeri','Unverified long-distance driver example '+route);
assert(recordSection.includes('해당 운행일의 기록')&&recordSection.includes('/fare/?service=daeri'),'Past fares and current quotes must remain distinct');
assert(long.includes('href="/reviews/history/?kind=daeri"'),'Long-distance actual records must remain accessible');
assert(server.includes('verifiedTaksongProof.length'),'Taksong completed cases need evidence filter');
assert(server.includes("x.verified===true&&x.status==='completed'"),'Long-distance completed cases must be verified');
console.log('PASS: review-led titles backed by actual completed records; no fabricated 24h trip');
