'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('index.html'),fare=read('fare/index.html'),server=read('server.js');
const keywords=require('../lib/keyword-card-expansion');
const seo=JSON.parse(read('data/seo-pages.json'));
const rows=[
 ['대리비','daeri'],['대리비견적','daeri'],
 ['탁송비','taksong'],['탁송견적','taksong'],['탁송비견적','taksong']
];
const quote=home.indexOf('id="homepage-fare-form"');
const services=home.indexOf('id="keyword-service-navigation-20261106"');
assert(!home.includes('id="homepage-primary-services-20261106"'),'Duplicate sticky service navigation must remain removed');
assert(quote>0&&services>quote,'Existing mobile fare form must precede category browsing without changing the approved homepage top');
assert(home.includes('action="/fare/" method="get" id="homepage-fare-form"'),'Homepage fare form must open the canonical calculator');
const form=home.match(/<form\b[^>]*id="homepage-fare-form"[^>]*>[\s\S]*?<\/form>/)?.[0];
assert(form,'Homepage quote form must exist');
assert.match(form,/<select name="service" required[^>]*><option value="" selected disabled>/,'Require explicit service selection');
assert(form.includes('<option value="taksong">자동차탁송 (차량만 이동)</option>')&&form.includes('<option value="daeri">대리운전 (고객 동승)</option>'),'Homepage must offer both real service types with clear labels');
assert.equal((form.match(/<option[^>]*\bselected\b/g)||[]).length,1,'Neither paid service may be preselected');
assert(home.includes('href="tel:18114294"'),'Homepage phone consultation must remain available');
assert(fare.indexOf('id="fare-cost-quote-keywords-20261107"')>fare.indexOf('id="quote-form"'),
 'Keep the mobile calculator above search guidance');
assert(fare.indexOf('id="fare-cost-quote-keywords-20261107"')<fare.indexOf('id="regional-route-keyword-search"'),
 'Fare search guide must not be buried below unrelated regional content');
assert(fare.includes('현재 확정')||fare.includes('상담으로 확정'),'Do not imply reference prices are guaranteed');
for(const [term,service] of rows){
 const resolved=keywords.resolve(term);
 assert(resolved,'Keyword not recognized: '+term);
 assert.equal(resolved.kind,service,term+' must identify the correct service');
 assert.equal(resolved.url,'/fare/?service='+service,term+' must open the calculator');
 // Search-intent aliases resolve to the calculator; the approved homepage top does not require five redundant chips.
 assert(fare.includes('<strong>'+term+'</strong>'),term+' must have an honest explanation on the canonical fare page');
 assert(server.includes("'"+term+"':'/fare/?service="+service+"'"),term+' missing from direct keyword routing');
}
const homeDescription=seo.pages.find(p=>p.path==='/').description;
assert(homeDescription.includes('예상요금'),'Homepage short metadata must retain the quote intent');
assert(Array.from(homeDescription).length<=80,'Do not force five repeated quote aliases into Naver homepage metadata');
assert(server.includes("card.displayKeyword=query+' · 예상 참고요금 조회'"),
 'Cost estimates should not be incorrectly labelled mountain or cycling courses');
for(const route of ['/daeri/','/taksong/']){
 const description=seo.pages.find(p=>p.path===route).description;
 assert(/대리비|탁송비|예상요금/.test(description),'Main service SEO metadata must retain an understandable fare intent');
 if(route==='/taksong/')assert(Array.from(description).length<=80,'National taksong description must meet the same concise guidance');
}
console.log('PASS five quote keywords route to canonical fare page, visible mobile links and correct services');

// National price/quote aliases must open real calculators or specialist guides, not the homepage.
const priceAliases=[
  [
    "대리비조회",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전비용조회",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전요금조회",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전견적",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전가격",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전비용",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전요금",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리비계산",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전요금계산",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "대리운전비용계산",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "전국대리운전비용조회",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "전국대리운전요금조회",
    "daeri",
    "/fare/?service=daeri"
  ],
  [
    "자동차탁송비용조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "차량탁송비용조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "탁송비용조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "탁송요금조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "탁송비조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "자동차탁송가격",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "차량탁송가격",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "자동차탁송비용",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "차량탁송비용",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "자동차탁송요금조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "차량탁송요금조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "자동차탁송견적",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "차량탁송견적",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "탁송비계산",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "자동차탁송비용계산",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "전국자동차탁송비용조회",
    "taksong",
    "/fare/?service=taksong"
  ],
  [
    "장거리대리운전비용조회",
    "daeri",
    "/service/long-distance-daeri/"
  ],
  [
    "장거리대리운전요금조회",
    "daeri",
    "/service/long-distance-daeri/"
  ],
  [
    "장거리대리운전견적",
    "daeri",
    "/service/long-distance-daeri/"
  ],
  [
    "장거리자동차탁송비용조회",
    "taksong",
    "/service/long-distance-taksong/"
  ],
  [
    "장거리탁송비용조회",
    "taksong",
    "/service/long-distance-taksong/"
  ],
  [
    "장거리탁송요금조회",
    "taksong",
    "/service/long-distance-taksong/"
  ],
  [
    "장거리차량탁송비용조회",
    "taksong",
    "/service/long-distance-taksong/"
  ],
  [
    "장거리탁송견적",
    "taksong",
    "/service/long-distance-taksong/"
  ]
];
const priceCatalog=JSON.parse(read('data/seo-keywords.json'));
for(const [name,kind,destination] of priceAliases){
 const actual=keywords.resolve(name);
 assert(actual&&actual.kind===kind&&actual.url===destination,'Wrong price intent: '+name);
 assert(priceCatalog.keywords.some(k=>k.keyword===name),'Missing search target: '+name);
}
assert.equal(priceCatalog.total,priceCatalog.keywords.length);
assert.equal(new Set(priceCatalog.keywords.map(k=>k.keyword)).size,priceCatalog.total);
assert.equal(keywords.resolve('자동차 탁송 비용 조회').url,'/fare/?service=taksong');
assert.equal(keywords.resolve('차량 탁송 비용 조회').url,'/fare/?service=taksong');
assert.equal(keywords.resolve('대리운전 비용 조회').url,'/fare/?service=daeri');
assert(fare.includes('장거리 자동차탁송 비용 조회')&&fare.includes('장거리대리운전 비용 조회'));
console.log('PASS '+priceAliases.length+' additional national price aliases and canonical destinations');

// Source-backed provincial fare query examples: no new indexable doorway or guaranteed price.
const provincialTerms=["지방대리운전요금","지방대리운전비용","지방대리운전요금조회","지방대리비","지방대리비조회","지방대리운전비용조회"];
for(const term of provincialTerms){const resolved=keywords.resolve(term);assert.equal(resolved.kind,"daeri");assert.equal(resolved.url,"/fare/?service=daeri");assert(priceCatalog.keywords.some(k=>k.keyword===term));}
const {loadPublishedCases}=require("../lib/published-case-feed");
const published=loadPublishedCases(root);const provincialSection=fare.match(/<div id="regional-daeri-fare-evidence-20270101">[\s\S]*?<\/div>/)?.[0]||"";
for(const [id,date,amount] of [["65dc22063e5ec59b","2026-12-29","20,000원"],["ec74a1e2713859f9","2026-11-19","30,000원"],["b1fd02ada77c49f1","2026-11-18","30,000원"]]){const x=published.find(p=>p.id===id);assert(x&&x.service==="daeri"&&x.rideDate===date&&x.fare===amount,id);assert(provincialSection.includes(x.path)&&provincialSection.includes(date+" 당시 "+amount),id);}
assert(provincialSection.includes("현재 확정요금")&&provincialSection.includes("동일 금액 배차를 보장하지 않습니다"));
assert(fare.indexOf('id="quote-form"')<fare.indexOf('id="regional-daeri-fare-evidence-20270101"'));
console.log("PASS provincial price intent aliases and three published source examples");


 // Distinguish price calculation from service booking in contextual discovery links.
 const contextual=require('../lib/priority-contextual-search-links-20261231.cjs');
 const costContexts=['/service/taksong/','/service/taksong-purpose/','/business/auction/','/business/used-car/','/business/export-port/','/taksong/types/','/blog/guides/service-center-car-transfer/'];
 for(const route of costContexts){
   const guide=contextual.guides.get(route);
   assert(guide,route);
   assert.equal(guide.items.filter(([url,label])=>url==='/fare/'&&/요금|비용/.test(label)).length,1,route);
   assert.equal(guide.items.filter(([url,label])=>url==='/taksong/'&&/예약|상담/.test(label)).length,1,route);
   assert(!guide.items.some(([url,label])=>url==='/taksong/'&&/비용 조회|비용조회|참고요금 조회/.test(label)),route);
   const page='<html><head><link rel="canonical" href="https://jeongukdaeri.kr'+route+'"></head><body><main><h1>기존 안내</h1></main></body></html>';
   const enhanced=contextual.enhance(page,route);
   assert(enhanced.includes('href="/fare/"')&&enhanced.includes('href="/taksong/"')&&enhanced.includes('<h1>기존 안내</h1>'),route);
   assert.equal(contextual.enhance(enhanced,route),enhanced,route+' idempotence');
   assert.equal(contextual.enhance(page.replace('</head>','<meta name="robots" content="noindex"></head>'),route),page.replace('</head>','<meta name="robots" content="noindex"></head>'),route+' noindex protection');
 }
 console.log('PASS seven contextual price-vs-booking canonical link checks');
