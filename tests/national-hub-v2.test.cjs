'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{render,preservedDiscovery}=require('../lib/national-hub-v2.cjs'),{provinces}=require('../lib/homepage-v2.cjs'),owners=require('../data/sitemap-url-owners.json');
for(const kind of ['daeri','taksong'])test('national canonical '+kind+' preserves exact head, province links and booking functions',()=>{
 const head='<html><head><title>existing title</title><link rel="canonical" href="https://jeongukdaeri.kr/'+kind+'/"><meta name="robots" content="index,follow">';
 const html=render({legacy:head+'</head><body>old</body></html>',kind});
 assert.ok(html.startsWith(head));assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.ok(html.includes('name="service" value="'+kind+'"'));
 assert.ok(html.includes('action="/fare/"')&&html.includes('action="/region/"'));
 assert.ok(html.includes('/reviews/history/?kind='+kind)&&html.includes('id="reservation-guide"'));
 for(const [,p] of provinces){const route='/'+kind+'/'+p+'/';assert.ok(owners[route]);assert.ok(html.includes('href="'+route+'"'));}
 assert.ok((html.match(/<a\b/g)||[]).length<90);
 assert.doesNotMatch(html,/<img\b|1670-3385|U전국서비스/);
});


test('forward and reverse estimates keep the historical evidence in its actual direction',()=>{
 const row={service:'taksong',path:'/reviews/verified/0123456789abcdef/',rideDate:'2026-11-30',departure:'검사 출발',destination:'검사 도착',fare:'50,000원'};
 const quote=x=>'/fare/?'+new URLSearchParams({service:x.service,from:x.departure,to:x.destination});
 const out=render({legacy:'<html><head><title>test</title></head><body></body></html>',kind:'taksong',cases:[row],rideFareUrl:quote});
 assert.ok(out.includes(quote(row).replace(/&/g,'&amp;')));
 assert.ok(out.includes(quote({...row,departure:row.destination,destination:row.departure}).replace(/&/g,'&amp;')));
 assert.ok(out.includes('반대 방향은 별도 예상요금 조회'));
 assert.equal((out.match(/당시 50,000원/g)||[]).length,1);
});

// Preserve all exact links missing from the staged depth-two audit.
test('existing sitemap-owned regional and public ride links remain reachable via national hubs',()=>{
 const expected=["/activities/","/daeri/jeonbuk/jeonju-si/wansan-gu/","/daeri/route/changwon-woryeong-busan-busanjin/","/daeri/route/gwangju-chowol-gonjiam/","/daeri/route/incheon-samsan-goyang-juyeop/","/daeri/route/seoul-gangseo-incheon-gyeyang/","/places/","/reviews/0fcd530e9e13a4d9/","/reviews/39d4e263e3edd9ea/","/reviews/804482fc3a3b052b/","/reviews/80595cf6f57fb714/","/reviews/a8674b9b49eeee7e/","/reviews/a95d963305cac0ca/","/reviews/c5c878c06e314fd2/","/reviews/c6d9798fef7730a0/","/reviews/history/excel-0051/","/reviews/history/excel-0160/","/reviews/history/excel-0220/","/reviews/history/excel-0238/","/reviews/history/excel-0434/","/reviews/history/excel-0774/","/reviews/history/excel-0988/","/reviews/history/excel-1070/","/reviews/history/excel-1077/","/reviews/history/excel-1126/","/reviews/history/excel-1179/","/reviews/history/excel-1404/","/reviews/history/excel-1429/","/reviews/history/excel-1824/","/taksong/route/busan-gijang-gyeongsan/","/taksong/route/daegu-daemyeong-busan/","/taksong/seoul/gangnam-gu/suseo-dong/"];
 const paths=Object.values(preservedDiscovery).flatMap(group=>group.map(([p])=>p));
 assert.deepEqual([...paths].sort(),[...expected].sort());
 assert.equal(new Set(paths).size,paths.length);
 for(const kind of ['daeri','taksong']){const out=render({legacy:'<html><head><title>test</title></head><body></body></html>',kind});for(const [p] of preservedDiscovery[kind]){assert.ok(owners[p],p);assert.ok(out.includes('href="'+p+'"'),p);}}
});

test('year-end booking stays on existing canonical driver hubs and connects to real corporate section without delaying the primary phone action',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const head='<html><head><title>test</title></head><body></body></html>';
 const daeri=render({legacy:head,kind:'daeri'}),taksong=render({legacy:head,kind:'taksong'});
 const section=daeri.match(/<section id="year-end-daeri-booking-20261209">[\s\S]*?<\/section>/)?.[0];
 assert.ok(section);
 for(const term of ['송년회','망년회','신년회','자정','tel:18114294','/service/corporate/#corporate-year-end-booking-20261209','/service/long-distance-daeri/'])assert.ok(section.includes(term),term);
 assert.ok(daeri.indexOf('id="national-daeri-night-call-v2"')<daeri.indexOf('id="year-end-daeri-booking-20261209"'));
 assert.ok(!taksong.includes('id="year-end-daeri-booking-20261209"'));
 const corporate=fs.readFileSync(path.join(__dirname,'../service/corporate/index.html'),'utf8');
 assert.ok(corporate.includes('id="corporate-year-end-booking-20261209"'));
 assert.ok(corporate.indexOf('id="corporate-primary-call-20261206"')<corporate.indexOf('id="corporate-year-end-booking-20261209"'));
 assert.ok(owners['/service/corporate/']&&owners['/service/long-distance-daeri/']);
});

test('national transport hub gives a native phone action before quote form and links existing 24-hour transport canonical',()=>{
 const legacy='<html><head><title>test</title></head><body></body></html>';
 const html=render({legacy,kind:'taksong'});
 const call=html.match(/<div id="national-taksong-direct-call-v2">[\s\S]*?<\/div>/)?.[0];
 assert.ok(call&&call.includes('href="tel:18114294"'));
 assert.ok(call.includes('주소 입력 없이')&&call.includes('장거리·새벽·심야'));
 assert.ok(html.indexOf(call)<html.indexOf('id="national-hub-fare-v2"'));
 assert.match(html,/#national-taksong-direct-call-v2>a\{[^}]*min-height:56px/);
 assert.ok(owners['/special/24-hour-service/']&&html.includes('href="/special/24-hour-service/"'));
 assert.ok(!render({legacy,kind:'daeri'}).includes('id="national-taksong-direct-call-v2"'));
});

test('shared production service-intent hero prioritizes native telephone action on legacy and compact national hubs',()=>{
 const {enhance}=require('../lib/service-keyword-entry');
 const legacy='<html><head><title>test</title></head><body><header><h1>test</h1></header><main><form action="/fare/"></form></main></body></html>';
 for(const kind of ['daeri','taksong']){
  for(const source of [legacy,render({legacy,kind})]){
   const page=enhance(source,'/'+kind+'/');
   const call=page.match(/<a id="national-service-primary-call-20261209"[^>]*>[\s\S]*?<\/a>/)?.[0];
   assert.ok(call&&call.includes('href="tel:18114294"')&&call.includes('누르면 전화 연결'));
   assert.ok(page.indexOf(call)<page.indexOf('class="smart24-intent-actions"'));
   assert.ok(page.indexOf(call)<page.indexOf('<form'));
   assert.equal((page.match(/id="national-service-primary-call-20261209"/g)||[]).length,1);
   assert.equal(enhance(page,'/'+kind+'/'),page);
  }
 }
 assert.ok(!enhance(legacy,'/service/golf/').includes('id="national-service-primary-call-20261209"'));
});

test('compact national daeri exposes four booking shortcuts after telephone and quote without altering taksong',()=>{
 const legacy='<html><head><title>test</title></head><body></body></html>';
 const html=render({legacy,kind:'daeri'});
 const nav=html.match(/<nav id="national-daeri-quick-reservation-20261212"[^>]*>[\s\S]*?<\/nav>/)?.[0];
 assert.ok(nav);
 const routes=['/service/corporate/#corporate-year-end-booking-20261209','/service/corporate/#corporate-card-daeri-20261210','/service/long-distance-daeri/','/special/24-hour-service/'];
 for(const route of routes){assert.ok(owners[route.split('#')[0]],route);assert.ok(nav.includes('href="'+route+'"'),route);}
 const corporate=require('node:fs').readFileSync(require('node:path').join(__dirname,'../service/corporate/index.html'),'utf8');
 for(const route of routes.filter(x=>x.includes('#')))assert.ok(corporate.includes('id="'+route.split('#')[1]+'"'));
 assert.equal((nav.match(/<a\b/g)||[]).length,4);
 assert.ok(html.indexOf('id="national-daeri-night-call-v2"')<html.indexOf('id="national-hub-fare-v2"'));
 assert.ok(html.indexOf('id="national-hub-fare-v2"')<html.indexOf(nav));
 assert.ok(!render({legacy,kind:'taksong'}).includes('id="national-daeri-quick-reservation-20261212"'));
});

test('shared national daeri first screen links year-end, corporate card, long-distance and night reservations in both layouts',()=>{
 const {enhance}=require('../lib/service-keyword-entry');
 const legacy='<html><head><title>test</title></head><body><header>test</header></body></html>';
 for(const input of [legacy,render({legacy,kind:'daeri'})]){
  const html=enhance(input,'/daeri/');
  const nav=html.match(/<nav id="national-daeri-booking-intents-20261210"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav);
  for(const route of ['/service/corporate/#corporate-year-end-booking-20261209','/service/corporate/#corporate-card-daeri-20261210','/service/long-distance-daeri/','/special/24-hour-service/'])assert.ok(nav.includes('href="'+route+'"'),route);
  assert.ok(html.indexOf('id="national-service-primary-call-20261209"')<html.indexOf(nav));
  assert.ok(!html.includes('>24시탁송 예약 안내</a>'));
 }
 assert.ok(!enhance(legacy,'/taksong/').includes('id="national-daeri-booking-intents-20261210"'));
});

test('overnight canonical offers direct service-specific phone and fare choices without creating new index targets',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../special/24-hour-service/index.html'),'utf8');
 const section=html.match(/<section id="overnight-direct-booking-20261212"[^>]*>[\s\S]*?<\/section>/)?.[0];
 assert.ok(section);
 assert.equal((section.match(/href="tel:18114294"/g)||[]).length,2);
 for(const term of ['24시탁송','24시간대리','24시간대리운전','전국대리운전','/fare/?service=daeri','/fare/?service=taksong','/daeri/','/service/long-distance-taksong/','즉시 배차를 보장하지 않습니다'])assert.ok(section.includes(term),term);
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr/special/24-hour-service/"'));
 assert.ok(owners['/special/24-hour-service/']);
 assert.ok(html.indexOf('id="service-direct-call-20261203"')<html.indexOf(section));
});
