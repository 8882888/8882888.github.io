'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
for(const slug of ['yeongsan','seomjin','eastcoast','geumgang','ocheon','nakdonggang']){
 const html=fs.readFileSync(path.join(root,'route-taksong/courses',slug,'index.html'),'utf8');
 assert.match(html,/<meta name="viewport" content="width=device-width,initial-scale=1">/,'mobile viewport: '+slug);
 assert.match(html,/\.cycle-course-mobile-call\{display:none\}/,'hide on desktop: '+slug);
 assert.ok(html.includes('body{padding-bottom:calc(84px + env(safe-area-inset-bottom))}'),'reserve mobile bottom space: '+slug);
 assert.ok(html.includes('.cycle-course-mobile-call{position:fixed;display:flex;left:0;right:0;bottom:0;z-index:11000;min-height:56px'),'fixed 56px touch target: '+slug);
 assert.match(html,/<a class="cycle-course-mobile-call" href="tel:18114294" aria-label="[^"]+">☎ [^<]+<\/a><\/body>/,'native telephone call: '+slug);
 assert.equal((html.match(/class="cycle-course-mobile-call"/g)||[]).length,1,'one CTA per page: '+slug);
}
console.log('PASS mobile direct-call CTA on all six cycling courses');

const priorityOwners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
const priorityGroups=[["/route-taksong/courses/eastcoast/","eastcoast",[["yeongdeok","영덕 해맞이공원 인증센터","gyeongbuk/yeongdeok-gun"],["uljin","울진 은어다리 인증센터","gyeongbuk/uljin-gun"],["gyeongpo","경포대·경포해변 인증센터","gangwon/gangreung-si"],["tongil","고성 통일전망대 인증센터","gangwon/goseong-gun"]]],["/route-taksong/courses/nakdonggang/","nakdong",[["andong","안동댐","gyeongbuk/andong-si"],["sangpung","상주 상풍교","gyeongbuk/sangju-si"],["sangjubo","상주보","gyeongbuk/sangju-si"],["nakdan","낙단보","gyeongbuk/uiseong-gun"],["gumi","구미보","gyeongbuk/gumi-si"],["chilgok","칠곡보","gyeongbuk/chilgok-gun"],["gangjeong","강정고령보","daegu/dalseong-gun"],["dalseong","달성보","daegu/dalseong-gun"],["hapcheon","합천창녕보","gyeongnam/changnyeong-gun"],["haman","창녕함안보","gyeongnam/haman-gun"],["yangsan","양산 물문화관","gyeongnam/yangsan-si"],["estuary","낙동강하굿둑","busan/saha-gu"]]],["/special/national-cycling-tour/","national",[["ara","인천 아라서해갑문",null],["hangang","한강·남한강",null],["chungju","충주 탄금대","chungbuk/chungju-si"],["ihwa","새재·이화령휴게소",null],["sangpung","상주 상풍교","gyeongbuk/sangju-si"],["busan","부산 낙동강하굿둑","busan/saha-gu"]]]];
for(const [url,prefix,rows] of priorityGroups){const html=fs.readFileSync(path.join(root,url,'index.html'),'utf8');assert.ok(priorityOwners[url],url);assert.ok(html.includes('https://jeongukdaeri.kr'+url));for(const [id,name,region] of rows){assert.ok(html.includes('id="'+prefix+'-'+id+'"'),name);assert.ok(html.includes(name));if(region){assert.ok(priorityOwners['/taksong/'+region+'/'],region);assert.ok(html.includes('href="/taksong/'+region+'/"'));}for(const hub of ['route-taksong/index.html','route-taksong/centers/index.html'])assert.ok(fs.readFileSync(path.join(root,hub),'utf8').includes('href="'+url+'#'+prefix+'-'+id+'"'),hub+' '+name);}}
const baekUrl='/special/cycling-trail-transport/';const baek=fs.readFileSync(path.join(root,baekUrl,'index.html'),'utf8');assert.ok(priorityOwners[baekUrl]);for(const v of ['id="baekdu-cycling-priority-20261128"','상주 화북','추풍령','공식 국토종주 인증코스와 동일한 의미가 아니며','예약 상담 예시'])assert.ok(baek.includes(v),v);for(const hub of ['route-taksong/index.html','route-taksong/centers/index.html'])assert.ok(fs.readFileSync(path.join(root,hub),'utf8').includes('href="'+baekUrl+'#baekdu-cycling-priority-20261128"'));console.log('PASS 4 priority cycling canonicals and 22 local handover anchors plus Baekdu consultation');

// Check the reciprocal link in the actual Nakdanbo subsection, not elsewhere on the page.
const nakdanHtml=fs.readFileSync(path.join(root,'route-taksong/courses/nakdonggang/index.html'),'utf8');
const nakdanSection=nakdanHtml.match(/<h3 id="nakdong-nakdan">[^]*?(?=<h3\b)/);
assert.ok(nakdanSection,'Nakdanbo subsection exists');
assert.ok(nakdanSection[0].includes('href="/taksong/gyeongbuk/uiseong-gun/"'),'Nakdanbo links to Uiseong existing canonical');
assert.ok(priorityOwners['/taksong/gyeongbuk/uiseong-gun/'],'Uiseong sitemap ownership');
assert.ok(nakdanSection[0].includes('단밀면'),'Nakdanbo local pickup guidance');
console.log('PASS Nakdanbo reciprocal link and local handover guidance');

for(const p of ['설악산탁송/index.html','지리산탁송/index.html','special/cycling-trail-transport/index.html']){const html=fs.readFileSync(path.join(root,p),'utf8');const form=html.match(/<form id="priority-outdoor-quote-20261215"[^]*?<\/form>/)?.[0];assert.ok(form,p);for(const v of ['action="/fare/"','method="get"','name="service" value="taksong"','name="from" required','name="to" required','min-height:48px'])assert.ok(form.includes(v),p+' '+v);assert.ok(!form.includes('name="auto"'));assert.ok(html.includes('외관 8컷'));assert.ok(html.includes('계기판'));}

const priorityBooking=require('../lib/priority-booking-nav-20261215.cjs');
for(const k of ['daeri','taksong','home']){const html=priorityBooking.render(k);assert.ok(html.includes('id="priority-booking-nav-20261215"'));const additions={daeri:[['/service/long-distance-daeri/','장거리대리운전 예약·요금'],['/special/24-hour-service/','심야·새벽·24시대리운전'],['/fare/','대리운전 비용 조회']],taksong:[['/fare/','자동차탁송 비용 조회']],home:[]};const entries=k==='home'?[...priorityBooking.groups.daeri,...priorityBooking.groups.taksong]:[...priorityBooking.groups[k],...additions[k]];assert.equal(new Set(entries.map(([url])=>url)).size,entries.length);for(const [p,l] of entries){assert.ok(priorityOwners[p],p);assert.ok(html.includes('href="'+p+'"'));assert.ok(html.includes(l));}assert.equal((html.match(/<a href=/g)||[]).length,entries.length);}

// Protect the requested national keyword discovery and existing mountain canonicals.
const requiredNational=['/special/24-hour-service/','/설악산탁송/','/지리산탁송/','/special/cycling-trail-transport/','/special/national-cycling-tour/','/route-taksong/centers/'];
for(const url of requiredNational){assert.ok(priorityOwners[url]);assert.ok(priorityBooking.render('home').includes('href="'+url+'"'));assert.ok(priorityBooking.render('taksong').includes('href="'+url+'"'));}
assert.equal(new Set(priorityBooking.groups.taksong.map(x=>x[0])).size,priorityBooking.groups.taksong.length);
for(const name of ['설악산탁송','지리산탁송']){const html=fs.readFileSync(path.join(root,name,'index.html'),'utf8');const title=html.match(/<title>([^<]+)<\/title>/)[1];const desc=html.match(/<meta name="description" content="([^"]+)"/)[1];assert.ok(title.startsWith(name)&&title.endsWith('전국대리운전'));assert.ok(html.includes('property="og:title" content="'+title+'"'));assert.ok(html.includes('property="og:description" content="'+desc+'"'));assert.ok([...desc].length<=80&&desc.includes('1811-4294'));assert.ok(html.includes('href="https://jeongukdaeri.kr/'+name+'/"'));}

for(const [url,target] of [['/special/24-hour-service/','/taksong/'],['/special/cycling-trail-transport/','/special/national-cycling-tour/'],['/special/national-cycling-tour/','/special/cycling-trail-transport/']]){const html=fs.readFileSync(path.join(root,url,'index.html'),'utf8');const head=html.split('</head>')[0];const title=head.match(/<title>([^<]+)<\/title>/)[1];assert.equal((head.match(/<meta property="og:title"/g)||[]).length,1);assert.ok(head.includes('property="og:title" content="'+title+'"'));assert.ok(priorityOwners[url]&&priorityOwners[target]);assert.ok(html.includes('href="'+target+'"')&&html.includes('tel:18114294'));}

// Keep the national course guide distinct from the specialist booking page.
{const hub=fs.readFileSync(path.join(root,'route-taksong/index.html'),'utf8');const head=hub.split('</head>')[0];const title=head.match(/<title>([^<]+)<\/title>/)[1];assert.equal(title,"전국자전거종주완벽정리 | 자전거길 종주탁송·정역코스 13개");assert.ok(head.includes('property="og:title" content="'+title+'"'));const schemas=[...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));assert.ok(schemas.some(x=>x['@type']==='WebPage'&&x.name===title));assert.ok(hub.includes('href="https://jeongukdaeri.kr/route-taksong/"'));assert.ok(hub.includes('href="tel:18114294"'));assert.ok(!/스마트24|스마트전국대리운전/.test(hub));}

const outdoor=require('../lib/outdoor-course-booking-20261216.cjs');
for(const [q,target] of Object.entries(outdoor.courseAliases)){assert.equal(outdoor.resolve(q),target);assert.equal(outdoor.resolve(q,'daeri'),null);const [url,id]=target.split('#');assert.ok(priorityOwners[url],url);const html=fs.readFileSync(path.join(root,url,'index.html'),'utf8');if(id)assert.ok(html.includes('id="'+id+'"'));else{for(const marker of ['outdoor-course-booking-20261216','outdoor-course-regions-20261216','smart24-course-handover-20261128','외관 8컷','계기판','코스별 탁송요금표'])assert.ok(html.includes(marker),url+' '+marker);}}
for(const q of ['담양탁송','광양탁송','세종자전거길','강원랜드','강원랜드탁송'])assert.equal(outdoor.resolve(q),null);
assert.equal(outdoor.resolve('강원랜드대리운전빠른배차'),"/daeri/gangwon/jeongseon-gun/sabuk-eup/#gangwonland-quick-dispatch-20261216");assert.equal(outdoor.resolve('강원랜드대리운전빠른배차','taksong'),null);
for(const name of ['설악산탁송','지리산탁송']){const html=fs.readFileSync(path.join(root,name,'index.html'),'utf8');assert.ok(html.includes('id="outdoor-mountain-shortcuts-20261216"'));assert.ok(html.includes('href="#mountain-route-fare-table-202611"'));}
console.log('PASS outdoor course regional aliases, fare shortcuts and handover checks');
