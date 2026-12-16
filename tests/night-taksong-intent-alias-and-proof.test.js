'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=x=>fs.readFileSync(path.join(root,x),'utf8');
const keyword=require('../lib/keyword-card-expansion');
const night=read('special/24-hour-service/index.html');
const home=read('index.html');
const seo=JSON.parse(read('data/seo-pages.json'));
for(const term of ['24시탁송','24시탁소','전국24시탁소','24시간탁소','전국24시탁송','24탁송']){
 const hit=keyword.resolve(term);
 assert(hit&&hit.url==='/special/24-hour-service/','24-hour typo/keyword must reach relevant transport page: '+term);
}
assert(night.includes('24시탁송·전국24시탁송'),'Night page has specific search title and copy');
assert(night.includes('id="night-taksong-review-discovery-20261106"'),'Visible evidence-first night transport section missing');
assert(night.includes('href="/reviews/history/?kind=taksong"'),'Night page needs real completed-transport evidence link');
assert(night.includes('href="/fare/?service=taksong"'),'Night page needs matching estimated fare');
assert(night.includes('24시·야간 운행을 완료했다는 증거가 아니며'),'Do not imply every historical taksong case was completed at night');
assert(night.includes('<link rel="canonical" href="https://jeongukdaeri.kr/special/24-hour-service/"'),'Original canonical must remain');
assert(home.includes('href="/special/24-hour-service/"'),'Home needs navigable 24-hour link');
const driver=seo.pages.find(x=>x.path==='/daeri/');
assert(driver?.title.startsWith('전국대리운전 요금조회·예약')&&driver.description.includes('출발·도착지별 예상요금')&&[...driver.description].length<=80,'National driver page prioritizes regional fare and booking intent');
console.log('PASS: nationwide 24-hour taksong, typo alias, evidence-first route and canonical');

const nationalBooking=require('../lib/national-24h-booking-20261216.cjs');
const owners=JSON.parse(read('data/sitemap-url-owners.json'));
for(const [term,[kind,target]] of Object.entries(nationalBooking.terms)){assert.equal(nationalBooking.resolve(term),target);assert.equal(nationalBooking.resolve(term,kind==='daeri'?'taksong':'daeri'),null);assert.ok(owners[target.split(/[?#]/)[0]],target);}
for(const term of ['대구24시탁송','강원랜드대리운전','영산강자전거길종주탁송','24시탁송기사모집','24시탁송법령'])assert.equal(nationalBooking.resolve(term),null);
const section=night.match(/<section id="overnight-route-quote-20261216"[^]*?<\/section>/)?.[0];assert.ok(section);
for(const term of ['action="/fare/"','method="get"','name="service"','value="taksong"','value="daeri"','name="from" required','name="to" required','min-height:48px','href="#overnight-national-regions-20261129"','href="#overnight-booking-choice-20261209"','href="/service/card-daeri/"','href="tel:18114294"'])assert.ok(section.includes(term),term);
assert.ok(!section.includes('name="auto"'));assert.ok(night.indexOf('id="overnight-direct-booking-20261212"')<night.indexOf(section));
console.log('PASS exact national booking aliases and explicit 24-hour route fare form');

// National driver hub: direct fare entry and complete province discovery, without new URLs.
const entry=require('../lib/service-keyword-entry.js');
const shell='<html><head></head><body><header></header><main>existing</main></body></html>';
const hub=entry.enhance(shell,'/daeri/');
const quote=hub.match(/<section id="national-daeri-route-quote-20261216"[^]*?<\/section>/)?.[0];
assert.ok(quote,'National driver fare form');
for(const token of ['action="/fare/"','method="get"','name="service" value="daeri"','name="from" required','name="to" required','min-height:48px','href="tel:18114294"','개인정보는 입력하지 않아도 됩니다'])assert.ok(quote.includes(token),token);
assert.ok(!quote.includes('name="auto"'));
assert.ok(hub.indexOf('id="national-service-primary-call-20261209"')<hub.indexOf(quote));
const provincePaths=["/daeri/seoul/","/daeri/busan/","/daeri/daegu/","/daeri/incheon/","/daeri/gwangju/","/daeri/daejeon/","/daeri/ulsan/","/daeri/sejong/","/daeri/gyeonggi/","/daeri/gangwon/","/daeri/chungbuk/","/daeri/chungnam/","/daeri/jeonbuk/","/daeri/jeonnam/","/daeri/gyeongbuk/","/daeri/gyeongnam/","/daeri/jeju/"];
assert.equal(new Set(provincePaths).size,17);
for(const url of provincePaths){assert.ok(owners[url],url);assert.ok(hub.includes('href="'+url+'"'),url);}
assert.ok(hub.includes('href="/service/card-daeri/"'));
assert.equal(entry.enhance(hub,'/daeri/'),hub,'Enhancement is idempotent');
for(const url of ['/taksong/','/service/golf/','/service/corporate/','/service/long-distance-daeri/','/daeri/daegu/'])assert.ok(!entry.enhance(shell,url).includes('id="national-daeri-route-quote-20261216"'),url);
console.log('PASS national driver direct fare entry and 17 province links');

// Outdoor directional variants and visible handover procedure, existing URLs only.
const outdoor=require('../lib/outdoor-course-booking-20261216.cjs');
assert.equal(Object.keys(outdoor.directionAliases).length,796);
for(const [q,url] of Object.entries(outdoor.directionAliases)){assert.equal(outdoor.resolve(q,'taksong'),url,q);assert.equal(outdoor.resolve(q,'daeri'),null,q);const [p,fragment]=url.split('#');assert.ok(owners[p],p);assert.ok(read(decodeURI(p).slice(1)+'index.html').includes('id="'+fragment+'"'),url);}
for(const q of ['대구탁송','설악산대리운전','자전거길탁송기사모집','지리산탁송법령'])assert.equal(outdoor.resolve(q),null,q);
for(const p of ["설악산탁송/index.html","지리산탁송/index.html","route-taksong/index.html","route-taksong/courses/yeongsan/index.html","route-taksong/courses/seomjin/index.html","route-taksong/courses/eastcoast/index.html","route-taksong/courses/nakdonggang/index.html","route-taksong/courses/geumgang/index.html","route-taksong/courses/ocheon/index.html"]){const html=read(p);for(const token of ['id="outdoor-direction-handover-20261216"','외관 총 8컷','계기판','열쇠','역방향','href="tel:18114294"','/special/24-hour-service/','/daeri/'])assert.ok(html.includes(token),p+' '+token);}
console.log('PASS outdoor directional aliases and handover guides');

// Center-stage exact matching with visible fragment and direction-specific fare links.
assert.equal(Object.keys(outdoor.partialAliases).length,1080);
for(const [q,url] of Object.entries(outdoor.partialAliases)){assert.equal(outdoor.resolve(q,'taksong'),url,q);assert.equal(outdoor.resolve(q,'daeri'),null,q);const [p,fragment]=url.split('#');assert.ok(owners[p],p);assert.ok(read(decodeURI(p).slice(1)+'index.html').includes('id="'+fragment+'"'),url);}
for(const q of ['중삼종주탁송','승촌보탁송','성중종주기사모집'])assert.ok(!Object.hasOwn(outdoor.partialAliases,q),q);
console.log('PASS exact partial cycling and Jirisan directional aliases');

// Parking and road-riding exact booking intents.
assert.equal(Object.keys(outdoor.parkingAliases).length,188);
for(const [q,url] of Object.entries(outdoor.parkingAliases)){assert.equal(outdoor.resolve(q,'taksong'),url,q);assert.equal(outdoor.resolve(q,'daeri'),null,q);const [p,id]=url.split('#');assert.ok(owners[p],p);assert.ok(read(decodeURI(p).slice(1)+'index.html').includes('id="'+id+'"'),url);}
for(const q of ['오색공영주차장대리운전','백두대간자전거길기사모집','백두대간자전거길법령'])assert.ok(!Object.hasOwn(outdoor.parkingAliases,q),q);
console.log('PASS exact parking and Baekdu road-riding aliases');

// Preserve the existing concise mountain heading budget and fare-first order.
const seorakParkingHtml=read('설악산탁송/index.html');
assert.ok((seorakParkingHtml.match(/<h2\b/g)||[]).length<=12);
assert.ok(seorakParkingHtml.indexOf('id="mountain-route-fare-table-202611"')<seorakParkingHtml.indexOf('id="seorak-parking-guide-20261216"'));
assert.ok(seorakParkingHtml.includes('<div id="seorak-parking-guide-20261216"><h3>'));

// Card booking intent is exact; never collect card credentials or assume completed payment.
assert.equal(Object.keys(nationalBooking.cardTerms).length,150);
for(const [q,[kind,target]] of Object.entries(nationalBooking.cardTerms)){assert.equal(kind,'daeri');assert.equal(nationalBooking.resolve(q,'daeri'),target,q);assert.equal(nationalBooking.resolve(q,'taksong'),null,q);const [p,id]=target.split('#');assert.ok(owners[p],p);assert.ok(read(p.slice(1)+'index.html').includes('id="'+id+'"'),target);}
for(const q of ['대구카드대리운전','광주카드대리운전','카드대리운전기사모집','카드대리운전법령'])assert.ok(!Object.hasOwn(nationalBooking.cardTerms,q));
const cardGuideHtml=read('service/card-daeri/index.html');assert.ok(cardGuideHtml.includes('id="card-first-screen-call-20261215"'));assert.ok(cardGuideHtml.includes('카드번호 전체, 비밀번호 또는 보안코드'));assert.equal((cardGuideHtml.match(/<form\b/g)||[]).length,1);
console.log('PASS card booking exact aliases and privacy-safe phone guidance');
