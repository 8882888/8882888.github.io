'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {render,provinces}=require('../lib/homepage-v2.cjs');
const original=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const owners=require('../data/sitemap-url-owners.json');
const html=render({original,publishedCases:[]});
test('compact candidate preserves original exact head and canonical ownership',()=>{
 assert.equal(html.slice(0,html.indexOf('<style>')),original.slice(0,original.indexOf('<style>')));
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
 assert.ok(Buffer.byteLength(html)<Buffer.byteLength(original)*0.45);
 assert.ok((html.match(/<a\b/g)||[]).length<300);
 for(const [,p] of provinces)for(const kind of ['daeri','taksong']){
 const route='/'+kind+'/'+p+'/';assert.equal(owners[route],'/sitemap-priority.xml');assert.ok(html.includes('href="'+route+'"'));}
});
test('keep working forms, both service choices and full evidence discovery',()=>{
 for(const s of ['action="/fare/"','action="/region/"','name="from"','name="to"','name="service"','value="daeri"','value="taksong"','smart24_explicit_quote_submit','/reviews/history/','/reviews/verified/','/route-taksong/centers/'])assert.ok(html.includes(s),s);
 assert.doesNotMatch(html,/1670-3385|U전국서비스/);
 const images=[...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(images,['/assets/kakao-consult-icon.svg','/assets/seoraksan-taksong-fares.svg','/assets/jirisan-taksong-fares.svg','/assets/cycling-routes/nationwide-taksong.svg']);
 for(const s of ['id="mobile-direct-image-priority"','mobile-direct-image-priority-20261102','class="mobile-consult-actions"','id="ride-history"','id="ride-history-rows"','/api/public-rides','IntersectionObserver','slice(0,80)','id="contact"','https://open.kakao.com/'])assert.ok(html.includes(s),s);
 assert.ok(!html.includes('/rest/v1/ride_history?'),'compact history only reads the privacy-filtered server endpoint');
});
test('only safe published ride links and historical amounts appear',()=>{
 const row={service:'taksong',path:'/reviews/verified/example/',rideDate:'2026-11-30',departure:'지역 A',destination:'지역 B',fare:'50,000원'};
 const out=render({original,publishedCases:[row,{...row,path:'https://example.com/',fare:'999,999원'},{...row,destination:'지역 비공개',fare:'888,888원'}],rideFareUrl:()=>'/fare/?service=taksong&from=A&to=B'});
 assert.ok(out.includes(row.path));assert.ok(out.includes('당시 50,000원'));assert.ok(!out.includes('999,999원'));assert.ok(!out.includes('888,888원'));
});
test('root-only rollout defaults to compact and has an explicit legacy rollback',()=>{
 const server=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
 assert.ok(server.includes("const compactHomepageEnabled=process.env.HOMEPAGE_LAYOUT_V2===undefined||process.env.HOMEPAGE_LAYOUT_V2==='1';"));
 assert.ok(server.includes("&&compactHomepageEnabled){"));
 assert.ok(server.includes("layoutModes:{homepage:compactHomepageEnabled?'compact':'legacy'"));
 assert.ok(server.includes("if(process.env.NATIONAL_HUB_LAYOUT_V2==='1')"));
 assert.ok(server.includes("if(pathname==='/'||pathname==='/index.html'){const homepageStat="));
});


test('preserve existing local suggestions and source-controlled card preview',()=>{
 for(const token of ['data-card-preview-form','data-card-preview-output','nationwide-live-query-20261107','nationwide-live-kind-20261107','nationwide-live-results-20261107','/api/locality-suggest?','/assets/region-card-preview.js','/daeri/gangwon/gangreung-si/','/taksong/gangwon/gangreung-si/'])assert.ok(html.includes(token),token);
});


test('forward and reverse estimates keep the historical evidence in its actual direction',()=>{
 const row={service:'taksong',path:'/reviews/verified/0123456789abcdef/',rideDate:'2026-11-30',departure:'검사 출발',destination:'검사 도착',fare:'50,000원'};
 const quote=x=>'/fare/?'+new URLSearchParams({service:x.service,from:x.departure,to:x.destination});
 const out=render({original,publishedCases:[row],rideFareUrl:quote});
 assert.ok(out.includes(quote(row).replace(/&/g,'&amp;')));
 assert.ok(out.includes(quote({...row,departure:row.destination,destination:row.departure}).replace(/&/g,'&amp;')));
 assert.ok(out.includes('반대 방향은 별도 예상요금 조회'));
 assert.equal((out.match(/당시 50,000원/g)||[]).length,1);
});


test('production national SEO release fingerprint includes compact homepage source files',()=>{
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
 const {seoRelease}=require('../lib/national-seo-release-proof.cjs');
 const source=fs.readFileSync(path.join(__dirname,'../lib/national-seo-release-proof.cjs'),'utf8');
 const fixed=[...source.match(/const fixed=\[([^\]]+)\]/)[1].matchAll(/(['"])([^'"]+)\1/g)].map(m=>m[2]);
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'compact-release-proof-'));
 try{
  const completedBatches=['20261129','20261204','20261205','20261206','20261208','20261209','20261210'].map(date=>'data/owner-completed-rides-'+date+'.json');
  const files=[...new Set([...fixed,...completedBatches,'lib/national-seo-release-proof.cjs','data/public-reviewed-rides-202610.json','data/published-ride-case-ids.json',...Array.from({length:17},(_,i)=>'data/legal-regions/'+String(i+1).padStart(2,'0')+'.json'),'data/naver-regional-focus-fixture.json'])];
  for(const file of files){const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,'fixture');}
  const before=seoRelease(root);
  const latest=path.join(root,completedBatches.at(-1));
  fs.unlinkSync(latest);
  assert.throws(()=>seoRelease(root),/Missing required public completed batch 20261210/);
  fs.writeFileSync(latest,'fixture');
  assert.deepEqual(seoRelease(root),before);
  for(const file of ["index.html","lib/homepage-v2.cjs","assets/homepage-service-layout.css","assets/kakao-consult-icon.svg","lib/national-hub-v2.cjs","lib/priority-discovery-v2.cjs","lib/regional-answer-v2.cjs","assets/cycling-routes/vehicle-handover-20261217.svg","assets/cycling-routes/visual-national-20261217.svg"]){assert.ok(fixed.includes(file),file);const target=path.join(root,file);fs.writeFileSync(target,'updated');assert.notEqual(seoRelease(root).revision,before.revision,file);fs.writeFileSync(target,'fixture');assert.equal(seoRelease(root).revision,before.revision);}
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});


test('compact homepage retains original analytics, original-source editorials, route evidence and service navigation',()=>{
 for(const id of ["traffic-stats-panel","exclude-my-visits","home-food-travel-map","homepage-long-distance-compare-149","field-notes","jeju-blog-spotlight","gangwon-blog-spotlight","priority-verified-routes","southeast-priority-regions","seoul-seven-editorial-links","real-completed-service-hubs-202611","home-monday-weather-24h"])assert.ok(html.includes('id="'+id+'"'),id);
 for(const path of ["/activities/","/places/","/blog/archive/categories/","/blog/daeri-regions/","/blog/guides/","/travel/food-map/","/fare/?service=daeri","/fare/?service=taksong"])assert.ok(html.includes('href="'+path+'"'),path);
 for(const post of ["224445451429","224420736659","224386422952","224452987205","224441226524"])assert.ok(html.includes("https://blog.naver.com/wjdtnr4757/"+post),post);
 assert.ok(html.includes('href="tel:18775245" aria-label="제주탁송 대표번호 1877-5245 전화 상담"'));
 assert.ok(html.includes('/assets/traffic-summary.css?v=20261030'));
 const order=['id="homepage-fare-top"','id="nationwide-live-locality-form-20261107"','class="hero hero-with-photo"','id="mobile-direct-image-priority"','id="real-completed-service-hubs-202611"','id="top-fare-calculator"','id="field-notes"','id="priority-verified-routes"'].map(x=>html.indexOf(x));assert.ok(order.every((n,i)=>n>=0&&(!i||n>order[i-1])),JSON.stringify(order));
 assert.ok(Buffer.byteLength(html)<90000,'absolute compact HTML budget retained');
});


test('region card script and stylesheet share the exact maintained original version',()=>{
 const version=(doc,ext)=>doc.match(new RegExp('region-card-preview\\.'+ext+'\\?v=([^"]+)'))?.[1];
 const v=version(original,'js');assert.match(v,/^20\d{6}-[a-z0-9-]+$/);
 assert.equal(version(original,'css'),v);
 assert.equal(version(html,'js'),v);assert.equal(version(html,'css'),v);
 assert.equal((html.match(/region-card-preview\.css\?v=/g)||[]).length,1);
 assert.equal((html.match(/region-card-preview\.js\?v=/g)||[]).length,1);
 const next=original.replaceAll('region-card-preview.css?v='+v,'region-card-preview.css?v=20261203-test-next').replaceAll('region-card-preview.js?v='+v,'region-card-preview.js?v=20261203-test-next');
 const updated=render({original:next,publishedCases:[]});
 assert.equal(version(updated,'js'),'20261203-test-next');assert.equal(version(updated,'css'),'20261203-test-next');
 assert.throws(()=>render({original:original.replace('region-card-preview.css?v='+v,'region-card-preview.css?v=20261203-test-next'),publishedCases:[]}),/asset versions must match/);
});


test('compact runtime uses existing separate national completed ride sections in original service order',()=>{
 const leads='<section id="national-daeri-completed-cases"><p><time datetime="2026-11-30">2026-11-30</time> 당시 요금</p></section><section id="national-taksong-completed-cases"><p>당시 요금</p></section>';
 const out=render({original,publishedCases:[],completedLeads:leads});
 assert.equal((out.match(/id="national-daeri-completed-cases"/g)||[]).length,1);
 assert.ok(out.indexOf('id="national-daeri-completed-cases"')<out.indexOf('id="national-taksong-completed-cases"'));
 assert.ok(out.includes(leads));
 const server=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
 assert.ok(server.includes("completedLeads:nationalRideReviewLead('daeri',{reverseQuote:true})+nationalRideReviewLead('taksong',{reverseQuote:true})"));
});


test('mobile core service navigation remains two columns',()=>{
 assert.ok(html.includes('.top-nav>.top-nav-inner{grid-template-columns:repeat(2,minmax(0,1fr))!important}'));
});
test('compact source section styling does not discard links or visible source text',()=>{
 for(const id of ['priority-region-shortcuts-20261103','southeast-priority-regions','seoul-seven-editorial-links','home-food-travel-map','long-distance-driver-focus','home-monday-weather-24h','priority-verified-routes']){
  const get=s=>s.match(new RegExp('<section id="'+id+'"[\\s\\S]*?<\\/section>'))?.[0];
  assert.ok(get(html),id);
  const strip=s=>s.replace(/ style="[^"]+"/g,'');
  assert.equal(strip(get(html)),strip(get(original)),id);
 }
});


test('existing professional driver and business entry remain visible and priority directory does not repeat existing exact hrefs',()=>{
 for(const marker of ['href="/special/24-hour-service/"','전국화물차탁송 비용·요금','id="four-driver-intents-20261103"','골프대리운전','일일기사','법인대리운전','법인카드대리운전','id="nationwide-b2b-entry-20261114"','href="/business/"'])assert.ok(html.includes(marker),marker);
 const directory=html.match(/<section id="priority-discovery-v2"[\s\S]*?<\/section>/)[0];
 const outside=html.replace(directory,'');
 const paths=require('../lib/priority-discovery-v2.cjs').groups.flatMap(g=>g.links.map(x=>x[0]));
 for(const p of paths){
  assert.ok(html.includes('href="'+p+'"'),p);
  if(outside.includes('href="'+p+'"'))assert.ok(!directory.includes('href="'+p+'"'),p);
 }
});


test('mobile consultation links retain at least 48px height and 112px width',()=>{assert.match(html,/\.mobile-consult-actions a\{[^}]*min-height:48px;min-width:112px/);});


test('compact homepage satisfies live mobile fare and four-field privacy contracts',()=>{
 for(const marker of ['id="homepage-mobile-first-20261107"','id="homepage-primary-services-20261106"','action="/fare/" method="get" id="homepage-fare-form"','<select name="service" required>','<option value="" selected disabled>대리운전 또는 탁송 선택</option>','<option value="taksong">자동차탁송 (차량만 이동)</option>','<option value="daeri">대리운전 (고객 동승)</option>','v.length===4','v.every(x=>String(x??\'\').trim())','allowed.map(k=>r[k])','phonePattern.test','rrnPattern.test'])assert.ok(html.includes(marker),marker);
 assert.ok(html.indexOf('id="homepage-fare-top"')<html.indexOf('id="homepage-primary-services-20261106"'));
});


test('fare details and completed-record links preserve source content when redundant inline decoration is removed',()=>{
 const strip=s=>s.replace(/ style="[^"]*"/g,'');
 for(const pattern of [/<div class="fare-above-photos" id="top-fare-calculator">[\s\S]*?<\/section>\s*<\/div>/,/<section id="real-completed-service-hubs-202611"[\s\S]*?<\/section>/]){assert.ok(original.match(pattern));assert.ok(html.match(pattern));assert.equal(strip(html.match(pattern)[0]),strip(original.match(pattern)[0]));}
});


test('homepage uses requested phone click wording and a visual Kakao button without changing the contact or traffic ids',()=>{
 assert.ok(html.includes('전화클릭 <strong id="phone-click-number"'));
 assert.ok(!html.includes('전화버튼 클릭 <strong id="phone-click-number"'));
 const kakao=html.match(/<a[^>]*class="header-kakao-button"[^>]*>[\s\S]*?<\/a>/)?.[0]||'';
 assert.ok(kakao.includes('href="https://open.kakao.com/o/sGV88r7h"'));
 assert.ok(kakao.includes('src="/assets/kakao-consult-icon.svg"'));
 assert.ok(kakao.includes('카카오톡 상담 바로가기'));
 assert.ok(html.includes('08:00~20:00')&&html.includes('010-3471-7001'));
 assert.ok(html.includes('href="/assets/homepage-service-layout.css?v=20261229-first-impression"'));
 assert.ok(html.includes('class="home-service-group"'));
});


test('approved Kakao consultation icon survives production visual policy without allowing arbitrary assets',()=>{
 const {isSafeVisual,stripPersonVehicleImages}=require('../lib/visual-policy');
 assert.equal(isSafeVisual('/assets/kakao-consult-icon.svg'),true);
 assert.equal(isSafeVisual('https://other.example/assets/kakao-consult-icon.svg'),false);
 assert.equal(isSafeVisual('/assets/unreviewed-photo.png'),false);
 assert.ok(stripPersonVehicleImages(html).includes('src="/assets/kakao-consult-icon.svg"'));
});

test('homepage native one-tap telephone action is visible before scrolling and fixed on mobile',()=>{
 const top=html.match(/<a class="header-call"[^>]*>[\s\S]*?<\/a>/)?.[0];
 assert.ok(top&&top.includes('background:#174b80;color:#fff!important')&&top.includes('href="tel:18114294"')&&top.includes('누르면 전화 연결')&&top.includes('min-height:68px'));
 assert.ok(html.indexOf(top)<html.indexOf('id="traffic-stats-panel"'));
 const details=html.match(/<details id="homepage-traffic-operator-details"[^>]*>[\s\S]*?<\/details>/)?.[0];
 assert.ok(details&&details.includes('id="traffic-stats-panel"')&&details.includes('id="exclude-my-visits"'));
 assert.ok(html.indexOf(details)>html.indexOf('</main>'));
 assert.doesNotMatch(details.split('>')[0],/\bopen\b/);
 assert.doesNotMatch(html.match(/<header>[\s\S]*?<\/header>/)[0],/id="traffic-stats-panel"/);
 const direct=html.match(/<div id="homepage-direct-booking-20261203"[\s\S]*?<\/div>/)?.[0];
 assert.ok(direct&&direct.includes('href="tel:18114294"'));
 assert.ok(html.indexOf(direct)<html.indexOf('id="homepage-fare-form"'));
 const sticky=html.match(/<a class="homepage-one-tap-call"[^>]*>[\s\S]*?<\/a>/)?.[0];
 assert.ok(sticky&&sticky.includes('href="tel:18114294"')&&sticky.includes('바로 전화상담'));
 assert.doesNotMatch(sticky,/onclick=|target=|javascript:/i);
 assert.match(html,/<link rel="stylesheet" id="homepage-one-tap-call-style-20261203" href="\/assets\/homepage-one-tap-call\.css\?v=20261227">/);
 const stickyCss=fs.readFileSync(path.join(__dirname,"../assets/homepage-one-tap-call.css"),"utf8");
 assert.match(stickyCss,/\.homepage-one-tap-call\{position:fixed;left:0;right:0;bottom:0;z-index:11000/);
 assert.match(stickyCss,/min-height:60px/);
});

test('original fallback and compact homepage require an explicit quote service before submission',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const original=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const template=fs.readFileSync(path.join(__dirname,'../lib/homepage-v2.cjs'),'utf8');
 for(const html of [original,template]){
  const form=html.match(/<form\b[^>]*id="homepage-fare-form"[^>]*>[\s\S]*?<\/form>/)?.[0];
  assert.ok(form);
  assert.match(form,/<select name="service" required[^>]*><option value="" selected disabled>/);
  assert.equal((form.match(/<option[^>]*\bselected\b/g)||[]).length,1);
  for(const kind of ['daeri','taksong'])assert.ok(form.includes('value="'+kind+'"'));
  assert.match(form,/name="auto" value="1"/);
 }
});

test('home directly discovers each existing priority cycling course',()=>{const section=html.match(/<p id="home-cycling-course-links">[\s\S]*?<\/p>/)?.[0];assert.ok(section);for(const route of ['/route-taksong/courses/nakdonggang/','/route-taksong/courses/seomjin/','/route-taksong/courses/eastcoast/','/route-taksong/courses/yeongsan/','/route-taksong/courses/geumgang/','/route-taksong/courses/ocheon/','/special/national-cycling-tour/']){assert.ok(owners[route],route);assert.ok(section.includes('href="'+route+'"'),route);}});


test('root shows daeri call first and Kakao before the fare shortcuts; daeri landing has direct Kakao',()=>{
 const header=html.match(/<header>[\s\S]*?<\/header>/)[0];
 assert.match(header,/비용 조회·전화예약 \| 심야·장거리·24시/);
 const phone=header.indexOf('href="tel:18114294"'), kakao=header.indexOf('href="https://open.kakao.com/o/sGV88r7h"'), shortcuts=header.indexOf('class="home-task-links"');
 assert.ok(phone>=0&&phone<kakao&&kakao<shortcuts);
 assert.match(header,/지금 대리운전 전화 호출/);
 const nav=html.match(/<nav class="top-nav"[\s\S]*?<\/nav>/)[0];
 for(const route of ['/daeri/','/taksong/','/service/corporate/','/service/golf/','/service/long-distance-daeri/'])assert.ok(nav.includes('href="'+route+'"'),route);
 const {intro}=require('../lib/service-keyword-entry');
 const daeri=intro('daeri');
 assert.match(daeri,/<a id="national-daeri-kakao-consult" href="https:\/\/open\.kakao\.com\/o\/sGV88r7h"/);
 assert.ok(daeri.indexOf('national-service-primary-call-20261209')<daeri.indexOf('national-daeri-kakao-consult'));
 assert.ok(daeri.includes('카카오톡 상담 바로가기 (08:00~20:00)'));
 assert.ok(!intro('taksong').includes('national-daeri-kakao-consult'));
});

test('customer-first header styling is root scoped and preserves native actions',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../assets/homepage-service-layout.css'),'utf8');
 assert.match(css,/body#page-start \.header-call\{[^}]*background:#174b80!important;color:#fff!important/);
 assert.match(css,/body#page-start \.home-task-links\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/body#page-start \.header-kakao-button\{min-height:48px/);
 assert.ok(html.indexOf('class="header-call"')<html.indexOf('id="header-kakao-consult"'));
});

test('home and national route hub lead Jirisan booking intent to its owned canonical page',()=>{
 const route='/지리산탁송/';
 const hub=fs.readFileSync(path.join(__dirname,'../route-taksong/index.html'),'utf8');
 const detail=fs.readFileSync(path.join(__dirname,'../지리산탁송/index.html'),'utf8');
 assert.equal(owners[route],'/sitemap-priority.xml');
 for(const label of ["지리산 종주탁송","지리산탁송: 성중종주·성대종주·화중종주·화대종주 차량회수"])assert.ok(original.includes('href="'+route+'">'+label+'</a>'),label);
 for(const label of ["지리산종주 완벽정리","지리산 탁송 안내"])assert.ok(hub.includes('href="'+route+'">'+label+'</a>'),label);
 assert.ok(html.includes('href="'+route+'"'));
 assert.ok(detail.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'));
 assert.match(detail,/<meta name="robots" content="index,follow/);
 assert.ok(detail.includes('tel:18114294'));
 for(const endpoint of ['성중','성대','화중','화대','성삼재','중산리'])assert.ok(detail.includes(endpoint),endpoint);
 for(const sub of ['seongdae-jongju','hwadae-jongju','seongjung-jongju','hwajung-jongju','baekmudong','jungsanri'])assert.ok(original.includes('./special/'+sub+'/'),sub);
});

test('added river course navigation keeps verified canonical booking destinations',()=>{
 for(const slug of ['yeongsan','geumgang','ocheon']){
  const route='/route-taksong/courses/'+slug+'/';
  const detail=fs.readFileSync(path.join(__dirname,'..'+route+'index.html'),'utf8');
  assert.equal(owners[route],'/sitemap-priority.xml');
  assert.ok(original.includes('href="'+route+'"'),route);
  assert.ok(html.includes('href="'+route+'"'),route);
  assert.ok(detail.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route);
  assert.match(detail,/<meta name="robots" content="index,follow/);
  assert.ok(detail.includes('tel:18114294'),route);
 }
});
