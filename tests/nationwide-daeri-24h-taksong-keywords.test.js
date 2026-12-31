'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('index.html');
const seo=JSON.parse(read('data/seo-pages.json'));
const catalog=JSON.parse(read('data/seo-keywords.json'));
const expansion=require('../lib/keyword-card-expansion');
const pages=new Map(seo.pages.map(p=>[p.path,p]));
for(const slug of ['/','/daeri/','/taksong/']){
 const item=pages.get(slug);
 assert(item && item.title && item.description,'Missing primary search metadata: '+slug);
 assert(item.title.length<85,'Search title must remain concise: '+slug);
}
assert(pages.get('/').title.startsWith('전국대리운전 실제 운행후기·24시탁송'),'National homepage target missing');
assert.equal(pages.get('/daeri/').title,'전국대리운전 비용 조회·전화예약 | 심야·장거리·24시','Designated-driver title must retain cost, telephone booking and 24-hour intent');
assert.match(pages.get('/daeri/').description,/출발·도착지별 예상요금/);
assert.ok([...pages.get('/daeri/').description].length<=80,'Concise national driver search snippet');
// The approved national title focuses on actual route evidence and fare intent.
// 24-hour searches have their own dedicated service guide and navigation link.
const taksongTitle=pages.get('/taksong/').title;
assert(/^전국\s*자동차탁송/.test(taksongTitle)
  && /비용 조회/.test(taksongTitle)
  && /예상요금·예약/.test(taksongTitle)
  && /실제 운행기록|실제 운행후기/.test(pages.get('/taksong/').description),
  'Vehicle transport metadata must retain national, actual ride and fare intent');
assert(home.includes('<title>'+pages.get('/').title+'</title>'),'Homepage source and runtime metadata differ');
assert(home.includes('id="keyword-service-navigation-20261106"'),'Keyword-specific customer routing missing');
assert(home.includes('실제 배차·최종 요금은 별도 확정합니다.'),'Never promise guaranteed 24-hour dispatch');
assert(home.includes('href="/special/24-hour-service/"'),'24-hour query must link to relevant service guide');
assert(home.includes('href="/daeri/"')&&home.includes('href="/taksong/"'),'Keep primary service routes');
const test=[
 ['대리','/daeri/'],['전국대리운전','/daeri/'],['전국대리','/daeri/'],['24시대리운전','/daeri/'],['24시간대리운전','/daeri/'],['전국24시대리운전','/daeri/'],['전국24시간대리운전','/daeri/'],
 ['24시탁송','/special/24-hour-service/'],['24탁송','/special/24-hour-service/'],
 ['전국24시탁송','/special/24-hour-service/'],['24시간탁송','/special/24-hour-service/'],
 ['전국24시간탁송','/special/24-hour-service/'],['심야탁송','/special/24-hour-service/'],
 ['전국자동차탁송','/taksong/']
];
for(const [word,expected] of test){
 const match=expansion.resolve(word);
 assert(match&&match.url===expected,'Bad service intent for '+word);
 assert(catalog.keywords.some(k=>k.keyword===word),'Missing editorial keyword '+word);
}
assert.equal(catalog.total,catalog.keywords.length,'Keyword catalog count must equal entries');
assert.equal(new Set(catalog.keywords.map(x=>x.keyword)).size,catalog.total,'SEO editorial keyword catalog must not contain duplicated phrases');
console.log('PASS: nationwide driver and 24-hour taksong metadata, visible copy, keyword routes and no dispatch promises');

// Exact booking wording must route to the appropriate existing national hub; no new doorway.
const nationalBooking=require('../lib/national-24h-booking-20261216.cjs');
const serviceEntry=require('../lib/service-keyword-entry');
const bookings=[["대리운전예약","daeri","/daeri/"],["대리예약","daeri","/daeri/"],["대리운전전화예약","daeri","/daeri/"],["대리운전사전예약","daeri","/daeri/"],["자동차탁송예약","taksong","/taksong/"],["차량탁송예약","taksong","/taksong/"],["탁송예약","taksong","/taksong/"],["탁송전화예약","taksong","/taksong/"],["자동차탁송전화예약","taksong","/taksong/"],["차량탁송전화예약","taksong","/taksong/"],["자동차탁송사전예약","taksong","/taksong/"]];
for(const [term,kind,url] of bookings){
 assert.equal(nationalBooking.resolve(term,kind),url,term);
 assert.equal(nationalBooking.resolve(term,kind==='daeri'?'taksong':'daeri'),null,term);
 assert.equal(expansion.resolve(term).url,url,term);
 assert.equal(expansion.resolve(term).kind,kind,term);
 assert(catalog.keywords.some(k=>k.keyword===term),term);
}
assert.equal(nationalBooking.resolve('대리운전 예약','daeri'),'/daeri/');
assert.equal(nationalBooking.resolve('강릉대리운전예약','daeri'),null);
const stub='<html><head></head><body><header></header><main></main></body></html>';
const daeriPage=serviceEntry.enhance(stub,'/daeri/'),taksongPage=serviceEntry.enhance(stub,'/taksong/');
assert(daeriPage.includes('대리운전 예약: 지금 호출과 사전예약 구분')&&!daeriPage.includes('자동차탁송 예약: 차량 인수와 수령 일정 확인'));
assert(taksongPage.includes('자동차탁송 예약: 차량 인수와 수령 일정 확인')&&!taksongPage.includes('대리운전 예약: 지금 호출과 사전예약 구분'));
console.log('PASS exact national booking terms and distinct booking preparation');
