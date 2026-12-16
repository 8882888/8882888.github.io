'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=JSON.parse(read('data/external-live-daeri-order-snapshot-20261123.json'));
const fare=read('fare/index.html');
const begin=fare.indexOf('<section id="fare-local-daeri-corridors-20261123"');
const end=fare.indexOf('</section>',begin);
const section=begin>=0&&end>begin?fare.slice(begin,end):'';

test('external live intake is a dated snapshot, not Smart24 completed rides',()=>{
 assert.equal(source.records.length,5,'exactly five observed order intake records');
 assert.match(source.source,/order intake snapshot/i);
 assert.match(source.caution,/not verified dispatch/i);
 assert.match(source.caution,/or Smart24 order/i);
 assert.match(source.publication_policy,/not present source.s recommended prices as Smart24/i);
 const unique=new Set();
 for(const record of source.records){
  assert.match(record.received_at,/^2026-11-23 \d{2}:\d{2}:\d{2}$/);
  assert(Number.isFinite(record.distance_km_external)&&record.distance_km_external>0);
  assert(Number.isInteger(record.recommended_fare_krw_external)&&record.recommended_fare_krw_external>0);
  assert(Array.isArray(record.regional_keywords)&&record.regional_keywords.length>=3);
  assert(!/\d{2,}-\d+$/.test(record.origin+record.destination),
   'do not publish the external order street-building-number details');
  const route=record.origin+' → '+record.destination;
  assert(!unique.has(route),'no duplicate origin-destination observations');
  unique.add(route);
 }
});

test('five observed regional corridors are all daeri-only calculator presets',()=>{
 assert(section,'existing canonical /fare/ must contain source-derived section');
 const buttons=[...section.matchAll(/<button type="button" data-fare-service="daeri" data-fare-from="([^"]+)" data-fare-to="([^"]+)">/g)];
 assert.equal(buttons.length,5);
 const terms=['예산군 삽교읍 목리','서해구 청라동','중구 봉래동2가','강남구 역삼동','삼척시 남양동'];
 terms.forEach(term=>assert(section.includes(term),'missing live order area '+term));
 assert(fare.includes("button.dataset.fareService==='daeri'?'daeri':'taksong'"),
   'route presets must pick daeri while pre-existing mountain/cycling ones remain taksong');
 assert(fare.includes('data-fare-from="양양 오색 주차장"'),
   'do not remove mountain transport presets');
 assert(fare.indexOf('id="quote-form"')<begin,
   'customer calculator remains above long SEO text');
});

test('real, pre-existing regional guide links connect the five corridors',()=>{
 const paths=[
  '/daeri/chungnam/yesan-gun/','/daeri/chungnam/seosan-si/',
  '/daeri/incheon/seohae-gu/','/daeri/gyeonggi/siheung-si/',
  '/daeri/seoul/jung-gu/','/daeri/chungnam/cheonan-si/',
  '/daeri/seoul/gangnam-gu/','/daeri/chungbuk/cheongju-si/',
  '/daeri/gangwon/samcheok-si/'
 ];
 for(const p of paths)assert(section.includes('href="'+p+'"'),'missing verified guide link '+p);
 assert.equal([...section.matchAll(/<a href="\/daeri\//g)].length,paths.length);
 assert(!section.includes('rel="nofollow"'),'regional internal links should remain crawlable');
});

test('historical third-party displayed fares are not advertised as current 전국대리운전 quotes',()=>{
 assert.match(section,/오더 접수 ≠ 배차·운행완료/);
 assert.match(section,/실시간 연동 피드가 아닌/);
 assert.match(section,/전국대리운전에 접수·배차되거나 운행 완료된 주문을 의미하지 않습니다/);
 assert.match(section,/전국대리운전 현재 요금이나 확정 배차금액으로 사용하지 않습니다/);
 assert.match(section,/전국대리운전 확정요금·실적으로 표시하지 않으며/);
 assert.doesNotMatch(section,/스마트24/);
 assert(!/32\.83|23\.95|109\.78|124\.13|25\.68/.test(section),
   'third-party distance should not masquerade as the calculated current route');
 assert(!/40,000원|35,000원|100,000원/.test(section),
   'third-party displayed fares cannot be advertised as Smart24 quote');
 assert(section.includes('href="tel:18114294"'),'customer has actual consultation path');
});

test('first-screen fare telephone and four latest real completed quote presets remain separate from historical and estimated fares',()=>{
 const batch=JSON.parse(read('data/owner-completed-rides-20261212.json'));
 const header=fare.slice(fare.indexOf('<body><header>'),fare.indexOf('</header>'));
 assert.match(header,/<a id="fare-first-call-20261212" class="fare-first-call" href="tel:18114294"/);
 assert(fare.indexOf('id="fare-first-call-20261212"')<fare.indexOf('id="quote-form"'));
 assert.match(fare,/header \.fare-first-call\{[^}]*min-height:48px/);
 assert.match(fare,/html\.regional-fare-embed body>header/);
 const start=fare.indexOf('<section id="fare-owner-completed-presets-20261212"');
 const stop=fare.indexOf('</section>',start);
 assert(start>fare.indexOf('id="quote-form"')&&stop>start);
 const html=fare.slice(start,stop);
 assert.match(html,/2026년 12월 11일/);
 assert.match(html,/당시 기록요금이며 현재 확정요금이 아닙니다/);
 const buttons=[...html.matchAll(/<button type="button" data-fare-service="(daeri|taksong)" data-fare-from="([^"]+)" data-fare-to="([^"]+)">([^]*?)<\/button>/g)];
 assert.equal(buttons.length,4);
 assert.equal(new Set(buttons.map(x=>x.slice(1,4).join('|'))).size,4);
 for(const [,kind,from,to,body] of buttons){
  const row=batch.records.find(x=>x.service===kind&&x.departure===from&&x.destination===to);
  assert(row&&row.verified&&row.status==='completed'&&row.date==='2026-12-11');
  assert(body.includes('기록거리 '+row.recordedDistanceKm+'km'));
  assert(body.includes('당시 '+row.fare));
  assert.equal(body.includes('통행료 포함'),row.conditions?.includes('통행료 포함')===true);
  if(row.vehicleType)assert(body.includes(row.vehicleType));
  if(row.paymentType)assert(body.includes(row.paymentType));
  assert(body.includes('새 예상요금 조회'));
 }
 assert.equal(buttons.filter(x=>x[1]==='daeri').length,2);
 assert.equal(buttons.filter(x=>x[1]==='taksong').length,2);
 assert(html.includes('href="tel:18114294"'));
});
