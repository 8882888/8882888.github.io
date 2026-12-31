#!/usr/bin/env node
'use strict';
// Second 50 of Smart24's 100-point full-site audit.
// Test real HTTP output, not only source snippets, in addition to site-full-50.test.js.
const assert=require('node:assert/strict');
const base=new URL(process.argv[2]||'http://127.0.0.1:3000/');
const checks=[];
const samples=[
 ['01','설악산탁송','taksong','/assets/seoraksan-taksong-fares.svg'],
 ['02','오색탁송','taksong','/assets/seoraksan-taksong-fares.svg'],
 ['03','한계령소공원탁송','taksong','/assets/seoraksan-taksong-fares.svg'],
 ['04','지리산탁송','taksong','/assets/jirisan-taksong-fares.svg'],
 ['05','성삼재탁송','taksong','/assets/jirisan-taksong-fares.svg'],
 ['06','덕유산탁송','taksong','/keyword-card/deogyusan.svg'],
 ['07','육십령탁송','taksong','/keyword-card/deogyusan.svg'],
 ['08','동해안자전거길탁송','taksong','/assets/cycling-routes/eastcoast-taksong.svg'],
 ['09','경포대탁송','taksong','/assets/cycling-routes/eastcoast-taksong.svg'],
 ['10','영산강길종주탁송','taksong','/assets/cycling-routes/yeongsan-taksong.svg'],
 ['11','담양댐탁송','taksong','/assets/cycling-routes/yeongsan-taksong.svg'],
 ['12','섬진강종주탁송','taksong','/assets/cycling-routes/seomjin-taksong.svg'],
 ['13','배알도탁송','taksong','/assets/cycling-routes/seomjin-taksong.svg'],
 ['14','금강종주탁송','taksong','/assets/cycling-routes/geumgang-taksong.svg'],
 ['15','오천길종주탁송','taksong','/assets/cycling-routes/ocheon-taksong.svg'],
 ['16','낙동강길종주탁송','taksong','/assets/cycling-routes/nakdonggang-taksong.svg'],
 ['17','국토종주탁송','taksong','/assets/cycling-routes/nationwide-taksong.svg'],
 ['18','자전거길종주탁송','taksong','/assets/cycling-routes/nationwide-taksong.svg'],
 ['19','골프장대리운전','daeri','/keyword-card/golf-daeri.svg'],
 ['20','법인대리운전','daeri','/keyword-card/corporate-daeri.svg'],
 ['21','프리미엄대리운전','daeri','/keyword-card/premium-daeri.svg'],
 ['22','장거리대리운전','daeri','/keyword-card/long-daeri.svg'],
 ['23','일일기사','daeri','/keyword-card/daily-driver.svg'],
 ['24','심야대리운전','daeri','/keyword-card/night-daeri.svg'],
 ['25','렌트카탁송','taksong','/keyword-card/rent-taksong.svg'],
 ['26','렌터카탁송','taksong','/keyword-card/rent-taksong.svg'],
 ['27','사고대차탁송','taksong','/keyword-card/accident-taksong.svg'],
 ['28','서비스센터탁송','taksong','/keyword-card/service-center-taksong.svg'],
 ['29','중고차탁송','taksong','/keyword-card/usedcar-taksong.svg'],
 ['30','경매장탁송','taksong','/keyword-card/auction-taksong.svg'],
 ['31','수출단지탁송','taksong','/keyword-card/export-taksong.svg'],
 ['32','장거리탁송','taksong','/keyword-card/long-taksong.svg'],
 ['33','특장차탁송','taksong','/keyword-card/truck-taksong.svg'],
 ['34','25톤탁송','taksong','/keyword-card/truck-taksong.svg'],
 ['35','공항탁송','taksong','/keyword-card/airport-taksong.svg'],
 ['36','인천공항탁송','taksong','/keyword-card/airport-taksong.svg'],
 ['37','전국대리운전','daeri','/keyword-card/general-daeri.svg']
];
const pages=[
 ['38','/설악산탁송/','seoraksan'],
 ['39','/지리산탁송/','jirisan'],
 ['40','/special/cycling-trail-transport/','cycling'],
 ['41','/special/national-bicycle-road/','cycling'],
 ['42','/service/golf/','golf-daeri'],
 ['43','/service/corporate/','corporate-daeri'],
 ['44','/service/daily-driver/','daily-driver'],
 ['45','/service/long-distance-taksong/','long-taksong'],
 ['46','/service/heavy-truck-taksong/','truck-taksong'],
 ['47','/business/auction/','auction-taksong']
];
const get=async(path)=>{
 const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(25000)});
 return {res:response,body:await response.text()};
};
for(const [number,query,kind,image] of samples)checks.push([number,query+' matched keyword image',async()=>{
 const result=await get('/api/region-card-preview?q='+encodeURIComponent(query));
 assert.equal(result.res.status,200,query);
 assert.match(result.res.headers.get('content-type')||'',/application\/json/);
 const data=JSON.parse(result.body);
 assert.equal(data.status,'matched',query);
 assert.equal(data.cards.length,1,'exactly one service visual for '+query);
 assert.equal(data.cards[0].kind,kind,'no driver/taksong swapping '+query);
 assert.equal(data.cards[0].image,image,'wrong keyword image '+query);
 assert.ok(data.cards[0].description.includes('실제 운행완료 사진이 아닙니다')||
  data.cards[0].description.includes('실제 운행사진이 아닙니다'),'illustrative provenance '+query);
}]);
// Original mountain fare posters and existing specialist illustrations have
// deliberate image priority. Do not force a duplicate dynamic card above them.
const establishedVisuals={
 '/설악산탁송/':'/assets/seoraksan-taksong-fares.svg',
 '/지리산탁송/':'/assets/jirisan-taksong-fares.svg',
 '/special/cycling-trail-transport/':'/assets/cycling-routes/nationwide-taksong.svg',
 '/service/golf/':'/assets/service-golf-visual.svg',
 '/service/corporate/':'/assets/service-daeri-visual.svg',
 '/service/daily-driver/':'/assets/service-golf-visual.svg'
};
for(const [number,path,topic] of pages)checks.push([number,path+' visible topic image, original poster or expandable card',async()=>{
 const result=await get(path);
 assert.equal(result.res.status,200,path);
 // The nationwide cycling guide intentionally uses its original factual course
 // cards and fare table instead of an invented nationwide SVG illustration.
 if(path==='/special/cycling-trail-transport/'){
  assert.ok(result.body.includes('id="cycling-verified-course-visual-20261106"')&&
   result.body.includes('class="cycle-route-grid"')&&
   result.body.includes('id="cycling-route-fare-table-202611"'),'Cycling source-based course visual and verified fare table must be preserved');
  assert.ok(!result.body.includes('src="/assets/cycling-routes/nationwide-taksong.svg"'),'Do not reinsert disallowed generated nationwide art');
  return;
 }
 const original=establishedVisuals[path];
 if(original){
  assert.ok(result.body.includes('src="'+original+'"'),path+' must visibly render its original or specialist image');
  assert.ok(!result.body.includes('id="keyword-intent-dynamic-image"'),path+' must not duplicate imagery and obscure existing fares');
  assert.ok(result.body.includes('width:100%')&&result.body.includes('height:auto'),path+' image must remain mobile responsive');
  if(path==='/service/golf/')assert.ok(result.body.includes('차량·사람 사진이 아닌 안내용 텍스트 명함')&&!result.body.includes('src="/assets/photos/golf-driver.avif"'),'Golf visual must be photo-free');
  if(path==='/설악산탁송/'||path==='/지리산탁송/')
   assert.ok(result.body.includes('fetchpriority="high"'),path+' original fare image must load first');
  return;
 }
 assert.match(result.body,/id="keyword-intent-dynamic-image"/,path);
 assert.match(result.body,/class="keyword-image-enlarge"/,path);
 assert.match(result.body,/width:100%;height:auto/,path);
 const exp=topic==='cycling'?'/assets/cycling-routes/nationwide-taksong.svg':'/keyword-card/'+topic+'.svg';
 assert.ok(result.body.includes('href="'+exp+'"'),path+' links the matching service image');
 // This relevant card is inserted immediately after the H1 and should be visible promptly.
 assert.ok(result.body.includes('loading="eager"')&&result.body.includes('fetchpriority="high"'),path+' first-screen keyword card must load promptly');
}]);
checks.push(['48','Every mountain subroute, cycling itinerary and outside-area driving page matches its correct visual',async()=>{
 const r=await get('/keyword-card/golf-daeri.svg');
 assert.equal(r.res.status,200);assert.match(r.res.headers.get('content-type')||'',/image\/svg\+xml/);
 assert.ok(r.body.includes('<svg')&&r.body.includes('골프장대리운전')&&r.body.includes('1811-4294'));
 assert.ok(!r.body.includes('강릉스마트'),'never retain foreign-city card label');
 const specific=[
  ['/special/osaek/','seoraksan'],['/special/hangyeryeong/','seoraksan'],
  ['/special/baekdamsa/','seoraksan'],['/special/namgyori/','seoraksan'],
  ['/special/seoraksan/','seoraksan'],
  ['/special/jirisan/','jirisan'],['/special/seongjung-jongju/','jirisan'],
  ['/special/seongdae-jongju/','jirisan'],['/special/hwajung-jongju/','jirisan'],
  ['/special/hwadae-jongju/','jirisan'],['/special/jungsanri/','jirisan'],
  ['/special/baekmudong/','jirisan'],
  ['/special/national-cycling-tour/','cycling'],
  ['/special/pension-daeri/','pension-daeri'],['/special/valley-daeri/','valley-daeri'],
  ['/special/outskirts-service/','outskirts-daeri'],
  ['/special/camping-car-transport/','campingcar-taksong'],
  ['/special/truck-transport/','truck-taksong'],
  ['/special/24-hour-service/','night-taksong'],
  ['/special/baekdudaegan/','baekdudaegan-taksong']
 ];
 for(const [path,topic] of specific){
  const p=await get(path);assert.equal(p.res.status,200,path);
  assert.ok(p.body.includes('id="keyword-intent-dynamic-image"'),path+' missing visible keyword image');
  const expected=topic==='seoraksan'?'/assets/seoraksan-taksong-fares.svg':
   topic==='jirisan'?'/assets/jirisan-taksong-fares.svg':
   topic==='cycling'?'/assets/cycling-routes/nationwide-taksong.svg':'/keyword-card/'+topic+'.svg';
  assert.ok(p.body.includes('href="'+expected+'"'),path+' should have '+expected);
  const kind=(topic.endsWith('-daeri'))?'daeri':'taksong';
  assert.ok(p.body.includes('data-kind="'+kind+'"'),path+' must show '+kind+' not wrong industry');
 }
 for(const [q,topic] of [
  ['펜션대리운전','/keyword-card/pension-daeri.svg'],
  ['계곡대리운전','/keyword-card/valley-daeri.svg'],
  ['외곽대리운전','/keyword-card/outskirts-daeri.svg'],
  ['캠핑카탁송','/keyword-card/campingcar-taksong.svg'],
  ['백두대간탁송','/keyword-card/baekdudaegan-taksong.svg']
 ]){
  const data=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent(q))).body);
  assert.equal(data.status,'matched',q);
  assert.equal(data.cards[0].image,topic,q);
 }
 const cyclingTour=await get('/special/national-cycling-tour/');
 assert.ok(!cyclingTour.body.includes('smart24-taksong-brand.webp'),'national bicycle tour cannot show Gangneung-specific card');
}]);
checks.push(['49','Combined region + purpose yields matching local service image (not another locality)',async()=>{
 for(const [query,kind,region,keyword,phone] of [
  ['부산렌트카탁송','taksong','부산광역시','렌트카탁송','1811-4294'],
  ['대구법인대리운전','daeri','대구광역시','법인대리운전','1811-4294'],
  ['서울강남골프장대리운전','daeri','서울특별시 강남구','골프장대리운전','1811-4294'],
  ['제주도렌터카탁송','taksong','제주특별자치도','렌트카탁송','1877-5245']
 ]){
  const r=await get('/api/region-card-preview?q='+encodeURIComponent(query));
  const d=JSON.parse(r.body);
  assert.equal(d.status,'matched',query);assert.equal(d.region,region,query);
  assert.equal(d.cards.length,1);assert.equal(d.cards[0].kind,kind);
  assert.ok(d.cards[0].label.includes(keyword)&&d.cards[0].image.includes('/keyword-card/'),query);
  assert.equal(d.cards[0].phone,phone);
  const svg=await get(d.cards[0].image);
  assert.equal(svg.res.status,200,query);assert.match(svg.res.headers.get('content-type')||'',/image\/svg\+xml/);
  assert.ok(svg.body.includes(keyword)&&svg.body.includes(phone),'image itself must include correct regional service name and telephone');
 }
 const ambiguous=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent('광주렌트카탁송'))).body);
 assert.equal(ambiguous.status,'ambiguous');
 assert.equal(ambiguous.cards.length,0);
 assert.ok(ambiguous.candidates.some(x=>x.query.includes('렌트카탁송')),'region choice retains service purpose');
 const h=await get('/');assert.equal(h.res.status,200);
 assert.ok(h.body.includes('id="nationwide-live-locality-form-20261107"')&&h.body.includes('data-card-preview-form'),'homepage keeps the working current keyword search form');
 const script=await get('/assets/region-card-preview.js');
 assert.ok(script.body.includes('const imagePath=value=>')&&script.body.includes("value.startsWith('//')")&&script.body.includes("value.includes('..')")&&script.body.includes('nationwide-locality-card.svg')&&script.body.includes('service-(?:taksong|daeri|golf)-visual'),'only approved keyword-card and service-visual sources are accepted');
}]);
checks.push(['50','Non-keyword records and ambiguous city stay unmodified',async()=>{
 const history=await get('/reviews/history/');
 assert.equal(history.res.status,200);
 assert.ok(!history.body.includes('id="keyword-intent-dynamic-image"'),'do not imply record photos');
 const ambiguous=await get('/api/region-card-preview?q='+encodeURIComponent('광주'));
 const data=JSON.parse(ambiguous.body);
 assert.equal(data.status,'ambiguous');assert.equal(data.cards.length,0);
 for(const [q,target] of [['담양영산강자전거길종주탁송','/route-taksong/courses/yeongsan/'],['광양섬진강자전거길','/route-taksong/courses/seomjin/'],['강릉동해안자전거길종주','/route-taksong/courses/eastcoast/'],['안동낙동강자전거길종주탁송','/route-taksong/courses/nakdonggang/'],['공주금강자전거길탁송','/route-taksong/courses/geumgang/'],['괴산오천자전거길종주탁송','/route-taksong/courses/ocheon/'],['남한강자전거길종주탁송','/route-taksong/#national-cycle-bidirectional-3'],['강원랜드대리운전빠른배차','/daeri/gangwon/jeongseon-gun/sabuk-eup/#gangwonland-quick-dispatch-20261216']]){
  const response=await fetch(new URL('/?q='+encodeURIComponent(q),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),target,q);const result=await get(target);assert.equal(result.res.status,200,q);assert.ok(result.body.includes(target.includes('#')?'id="'+target.split('#')[1]+'"':'id="outdoor-course-booking-20261216"'),q);
 }
 for(const [q,target] of [['전국대리운전전화예약','/daeri/'],['전국24시대리운전','/daeri/'],['전국24시탁송예약','/special/24-hour-service/'],['전국24시자동차탁송','/special/24-hour-service/'],['24시탁송비용','/special/24-hour-service/#overnight-route-quote-20261216'],['전국대리운전요금조회','/fare/?service=daeri']]){
  const response=await fetch(new URL('/?q='+encodeURIComponent(q),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),target,q);
 }
 for(const [q,target] of [["영산강자전거길담양댐메타세콰이아길부분종주탁송","/route-taksong/courses/yeongsan/#partial-cycle-yeongsan-1"],["섬진강자전거길섬진강댐장군목부분종주탁송","/route-taksong/courses/seomjin/#partial-cycle-seomjin-1"],["동해안자전거길통일전망대북천철교부분종주탁송","/route-taksong/courses/eastcoast/#partial-cycle-eastcoast-1"],["낙동강자전거길안동댐상주상풍교부분종주탁송","/route-taksong/courses/nakdonggang/#partial-cycle-nakdonggang-1"],["금강자전거길대청댐세종보부분종주탁송","/route-taksong/courses/geumgang/#partial-cycle-geumgang-1"],["오천자전거길행촌교차로괴강교부분종주탁송","/route-taksong/courses/ocheon/#partial-cycle-ocheon-1"],["지리산중성종주탁송","/지리산탁송/#jirisan-abbrev-route-2"],["대화종주차량회수","/지리산탁송/#jirisan-abbrev-route-6"]]){const response=await fetch(new URL('/?q='+encodeURIComponent(q)+'&service=taksong',base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),encodeURI(target),q);const result=await get(target);assert.equal(result.res.status,200,q);assert.ok(result.body.includes('id="'+target.split('#')[1]+'"'),q);}
 for(const [q,target] of [["설악산오색공영주차장소공원탁송예약","/설악산탁송/#seorak-parking-booking-1"],["설악산한계령휴게소소공원탁송예약","/설악산탁송/#seorak-parking-booking-3"],["백두대간자전거길상주화북추풍령탁송예약","/special/cycling-trail-transport/#baekdu-hwabuk-forward-booking-20261216"],["백두대간자전거길추풍령상주화북차량회수","/special/cycling-trail-transport/#baekdu-chupung-reverse-booking-20261216"]]){const response=await fetch(new URL('/?q='+encodeURIComponent(q)+'&service=taksong',base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),encodeURI(target),q);const result=await get(target);assert.equal(result.res.status,200,q);assert.ok(result.body.includes('id="'+target.split('#')[1]+'"'),q);}
 for(const [q,target] of [["전국24시카드대리운전예약","/service/card-daeri/#card-night-booking-20261216"],["심야신용카드대리운전예약","/service/card-daeri/#card-night-booking-20261216"],["새벽체크카드대리운전","/service/card-daeri/#card-night-booking-20261216"],["전국장거리카드결제대리운전예약","/service/card-daeri/#card-long-booking-20261216"],["전국야간법인카드대리운전예약","/service/corporate/#corporate-card-daeri-20261210"],["전국카드대리운전전화예약","/service/card-daeri/#card-daeri-phone-booking-20261214"]]){const response=await fetch(new URL('/?q='+encodeURIComponent(q)+'&service=daeri',base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),target,q);const result=await get(target);assert.equal(result.res.status,200,q);assert.ok(result.body.includes('id="'+target.split('#')[1]+'"'),q);}
 for(const [q,target,id] of [["강원랜드심야신용카드대리운전예약","/daeri/gangwon/jeongseon-gun/sabuk-eup/","gangwonland-card-booking-20261216"],["고한24시체크카드대리운전전화예약","/daeri/gangwon/jeongseon-gun/gohan-eup/","gangwonland-card-booking-20261216"],["정선장거리법인카드대리운전요금조회","/daeri/gangwon/jeongseon-gun/","gangwonland-card-booking-20261216"],["강화도야간카드대리운전예약","/daeri/incheon/ganghwa-gun/","ganghwa-card-booking-20261216"],["교동도심야신용카드대리운전전화예약","/daeri/incheon/ganghwa-gun/gyodong-myeon/","ganghwa-card-booking-20261216"],["동검도새벽체크카드대리운전예약","/daeri/incheon/ganghwa-gun/gilsang-myeon/","ganghwa-card-booking-20261216"],["외포리야간법인카드대리운전요금조회","/daeri/incheon/ganghwa-gun/naega-myeon/","ganghwa-card-booking-20261216"]]){const response=await fetch(new URL('/?q='+encodeURIComponent(q)+'&service=daeri',base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),target,q);const result=await get(target);assert.equal(result.res.status,200,q);assert.ok(result.body.includes('id="'+id+'"'),q);}
 for(const [q,original] of [["현대블루핸즈입고탁송","현대블루핸즈탁송"],["기아오토큐출고탁송","기아오토큐탁송"],["BMW서비스센터수리완료탁송","BMW서비스센터탁송"],["벤츠서비스센터탁송예약","벤츠서비스센터탁송"],["볼보트럭서비스센터출고탁송","볼보트럭서비스센터탁송"],["제네시스서비스센터탁송요금조회","제네시스서비스센터탁송"]]){const fetchRoute=word=>fetch(new URL('/?q='+encodeURIComponent(word),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});const [response,existing]=await Promise.all([fetchRoute(q),fetchRoute(original)]);assert.equal(existing.status,302,original);assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),existing.headers.get('location'),q);}
 const centerGuide=await get('/service/taksong/');assert.equal(centerGuide.res.status,200);assert.ok(centerGuide.body.includes('id="center-io-handover-20261216"'));
 for(const [q,target] of [["대구광역시 수성구 야간신용카드대리운전전화예약","/daeri/daegu/suseong-gu/#local-service-booking"],["서울특별시 강남구 새벽체크카드대리운전비용조회","/fare/?service=daeri&from=%EC%84%9C%EC%9A%B8%ED%8A%B9%EB%B3%84%EC%8B%9C%20%EA%B0%95%EB%82%A8%EA%B5%AC"],["부산광역시 해운대구 서비스센터출고탁송비용조회","/fare/?service=taksong&from=%EB%B6%80%EC%82%B0%EA%B4%91%EC%97%AD%EC%8B%9C%20%ED%95%B4%EC%9A%B4%EB%8C%80%EA%B5%AC"],["인천광역시 연수구 수리완료탁송전화예약","/taksong/incheon/yeonsu-gu/#local-service-booking"]]){const response=await fetch(new URL('/?q='+encodeURIComponent(q),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),target,q);if(target.includes('#')){const result=await get(target);assert.equal(result.res.status,200,q);assert.ok(result.body.includes('id="local-service-booking"'),q);}}
 for(const [q,kind,term] of [['광주야간신용카드대리운전전화예약','daeri','야간신용카드대리운전전화예약'],['중구서비스센터출고탁송비용조회','taksong','서비스센터출고탁송비용조회']]){const url='/api/region-card-preview?q='+encodeURIComponent(q)+'&service='+kind;const res=await get(url);assert.equal(res.res.status,200,q);const data=JSON.parse(res.body);assert.equal(data.status,'ambiguous',q);assert.equal(data.cards.length,0,q);assert.ok(data.candidates.length>=2,q);for(const candidate of data.candidates){assert.ok(candidate.query.endsWith(term),q);const exact=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent(candidate.query)+'&service='+kind)).body);assert.equal(exact.status,'matched',candidate.query);assert.equal(exact.region,candidate.name,candidate.query);}for(const path of ['/','/keyword-search/','/region/']){const choice=await get(path+'?q='+encodeURIComponent(q));assert.equal(choice.res.status,200,q);assert.ok(choice.body.includes('id="combined-locality-choice-20261216"'),q);assert.match(choice.res.headers.get('x-robots-tag')||'',/noindex/);}}
 const ganghwaSpecialQuery='외포리야간법인카드대리운전요금조회',ganghwaSpecialTarget='/daeri/incheon/ganghwa-gun/naega-myeon/';
 for(const entry of ['/','/keyword-search/','/region/']){const response=await fetch(new URL(entry+'?q='+encodeURIComponent(ganghwaSpecialQuery)+'&service=daeri',base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,entry);assert.equal(response.headers.get('location'),ganghwaSpecialTarget,entry);}
 const ganghwaSpecialCard=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent(ganghwaSpecialQuery)+'&service=daeri')).body);assert.equal(ganghwaSpecialCard.status,'matched');assert.equal(ganghwaSpecialCard.cards[0].url,ganghwaSpecialTarget);assert.equal(ganghwaSpecialCard.region,'인천광역시 강화군 내가면');
 for(const [q,target] of [["대구광역시 수성구 24시대리운전전화예약","/daeri/daegu/suseong-gu/#local-service-booking"],["서울특별시 강남구 자동차탁송요금조회","/fare/?service=taksong&from=%EC%84%9C%EC%9A%B8%ED%8A%B9%EB%B3%84%EC%8B%9C%20%EA%B0%95%EB%82%A8%EA%B5%AC"],["부산광역시 해운대구 새벽장거리탁송비용조회","/fare/?service=taksong&from=%EB%B6%80%EC%82%B0%EA%B4%91%EC%97%AD%EC%8B%9C%20%ED%95%B4%EC%9A%B4%EB%8C%80%EA%B5%AC"],["인천광역시 연수구 24시간대리운전비용조회","/fare/?service=daeri&from=%EC%9D%B8%EC%B2%9C%EA%B4%91%EC%97%AD%EC%8B%9C%20%EC%97%B0%EC%88%98%EA%B5%AC"]]){const response=await fetch(new URL('/?q='+encodeURIComponent(q),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),target,q);}
 const coreChoiceData=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent('중구24시대리운전전화예약')+'&service=daeri')).body);assert.equal(coreChoiceData.status,'ambiguous');assert.ok(coreChoiceData.candidates.length>=2);assert.ok(coreChoiceData.candidates.every(c=>c.query.endsWith('24시대리운전전화예약')));
 const fareFirst=await get('/설악산탁송/');assert.ok(fareFirst.body.indexOf('id="mountain-route-fare-table-202611"')<fareFirst.body.indexOf('id="seoraksan-booking-20261214"'));assert.ok(fareFirst.body.includes('src="/assets/seoraksan-taksong-fares.svg"'));
 for(const page of ['/route-taksong/','/special/cycling-trail-transport/','/special/national-cycling-tour/',...["eastcoast","nakdonggang","geumgang","ocheon","yeongsan","seomjin"].map(x=>'/route-taksong/courses/'+x+'/')]){const result=await get(page);assert.equal(result.res.status,200,page);assert.ok(result.body.includes('src="/assets/cycling-routes/vehicle-handover-20261217.svg"'),page);assert.ok(result.body.includes('visual-'),page);}
 for(const asset of ["/assets/cycling-routes/visual-national-20261217.svg","/assets/cycling-routes/visual-hangang-20261217.svg","/assets/cycling-routes/visual-namhangang-20261217.svg","/assets/cycling-routes/visual-saejae-20261217.svg","/assets/cycling-routes/visual-nakdonggang-20261217.svg","/assets/cycling-routes/visual-bukhangang-20261217.svg","/assets/cycling-routes/visual-geumgang-20261217.svg","/assets/cycling-routes/visual-ocheon-20261217.svg","/assets/cycling-routes/visual-yeongsan-20261217.svg","/assets/cycling-routes/visual-seomjin-20261217.svg","/assets/cycling-routes/visual-east-gangwon-20261217.svg","/assets/cycling-routes/visual-east-gyeongbuk-20261217.svg","/assets/cycling-routes/visual-jeju-20261217.svg","/assets/cycling-routes/visual-baekdu-20261217.svg","/assets/cycling-routes/vehicle-handover-20261217.svg"]){const result=await get(asset);assert.equal(result.res.status,200,asset);assert.match(result.res.headers.get('content-type')||'',/image\/svg\+xml/);assert.ok(result.body.includes('<svg'),asset);}
 const jiriFareFirst=await get('/지리산탁송/');assert.ok(jiriFareFirst.body.indexOf('id="mountain-route-fare-table-202611"')<jiriFareFirst.body.indexOf('id="jirisan-traverse-abbreviations-20261106"'));assert.ok(jiriFareFirst.body.includes('src="/assets/jirisan-taksong-fares.svg"'));
 for(const [slug,name,id] of [["yeongsan","영산강","yeongsan-owner-fares-20261128"],["geumgang","금강","outdoor-course-fare-20261216"],["seomjin","섬진강","seomjin-owner-fares-20261128"]]){const page='/route-taksong/courses/'+slug+'/';for(const tail of ['','탁송요금표']){const q=name+'길자전거종주'+tail;const response=await fetch(new URL('/?q='+encodeURIComponent(q),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});assert.equal(response.status,302,q);assert.equal(response.headers.get('location'),page,q);const card=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent(q)+'&service=taksong')).body);assert.ok(card.cards.some(c=>c.url===page),q);}
 const result=await get(page);assert.equal(result.res.status,200,page);assert.ok(result.body.indexOf('id="'+id+'"')>0&&result.body.indexOf('id="'+id+'"')<result.body.indexOf('id="smart24-course-menu-20261128"'),page);}
 for(const [q,image,url] of [['설악산탁송요금표','/assets/seoraksan-taksong-fares.svg','/설악산탁송/'],['지리산탁송요금표','/assets/jirisan-taksong-fares.svg','/지리산탁송/'],['영산강길자전거종주','/assets/cycling-routes/yeongsan-taksong.svg','/route-taksong/courses/yeongsan/'],['금강길자전거종주','/assets/cycling-routes/geumgang-taksong.svg','/route-taksong/courses/geumgang/'],['섬진강길자전거종주','/assets/cycling-routes/seomjin-taksong.svg','/route-taksong/courses/seomjin/']]){const data=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent(q))).body);assert.equal(data.cards.length,1,q);assert.equal(data.cards[0].image,image,q);assert.equal(data.cards[0].url,url,q);const svg=await get(image);assert.equal(svg.res.status,200,q);assert.ok(!/fill="#(?:ffdf57|fff04b|ffe474)"/i.test(svg.body),q);}
 const overnightQuote=await get('/special/24-hour-service/');assert.equal(overnightQuote.res.status,200);assert.ok(overnightQuote.body.includes('id="overnight-route-quote-20261216"'));
 const purpose='/service/taksong-purpose/#vehicle-inspection-tuning-20261215',heavy='/service/heavy-truck-taksong/#heavy-truck-inspection-tuning-20261215';
 for(const [query,target] of [['전국자동차검사대행',purpose],['구조변경검사대행',purpose],['캠핑카 구조변경검사대행',purpose],['전기차정기검사대행',purpose],['5톤화물차검사소탁송',heavy],['25.5톤덤프트럭구조변경검사대행',heavy],['윙바디튜닝검사대행',heavy],['고소차검사소입고탁송',heavy]]){
  for(const entry of ['/','/keyword-search/','/region/']){
   const response=await fetch(new URL(entry+'?q='+encodeURIComponent(query),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});
   assert.equal(response.status,302,query+' '+entry);assert.equal(response.headers.get('location'),target,query+' '+entry);
  }
 }
 for(const target of [purpose,heavy]){const result=await get(target);assert.equal(result.res.status,200);assert.ok(result.body.includes('id="'+target.split('#')[1]+'"'));}
 for(const query of ['구조변경검사대행법령','자동차검사대행방법','광주자동차검사대행']){
  const response=await fetch(new URL('/?q='+encodeURIComponent(query),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});
  assert.ok(![purpose,heavy].includes(response.headers.get('location')),query+' must not be treated as exact nationwide booking');
 }
}]);
async function verifyProvincialFareIntent(){
 const expected='/fare/?service=daeri';
 for(const query of ['지방대리운전요금','지방 대리운전 요금','지방대리운전비용조회','지방대리비']){
  for(const entry of ['/','/keyword-search/','/region/']){
   const response=await fetch(new URL(entry+'?q='+encodeURIComponent(query),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});
   assert.equal(response.status,302,query+' '+entry);
   assert.equal(response.headers.get('location'),expected,query+' '+entry);
  }
 }
 const fare=await get(expected);
 assert.equal(fare.res.status,200);
 assert.ok(fare.body.includes('rel="canonical" href="https://jeongukdaeri.kr/fare/"'));
 assert.ok(fare.body.includes('id="regional-daeri-fare-evidence-20270101"'));
 for(const id of ['65dc22063e5ec59b','ec74a1e2713859f9','b1fd02ada77c49f1']){
  const route='/reviews/verified/'+id+'/';
  assert.ok(fare.body.includes('href="'+route+'"'),id);
  const record=await get(route);assert.equal(record.res.status,200,id);
  assert.ok(record.body.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),id);
 }
 console.log('PASS provincial fare queries and three reachable verified case pages');
}
async function verifyNationalBookingIntent(){
 for(const [query,kind,target] of [["대리운전예약","daeri","/daeri/"],["대리예약","daeri","/daeri/"],["대리운전전화예약","daeri","/daeri/"],["대리운전사전예약","daeri","/daeri/"],["자동차탁송예약","taksong","/taksong/"],["차량탁송예약","taksong","/taksong/"],["탁송예약","taksong","/taksong/"],["탁송전화예약","taksong","/taksong/"],["자동차탁송전화예약","taksong","/taksong/"],["차량탁송전화예약","taksong","/taksong/"],["자동차탁송사전예약","taksong","/taksong/"]]){
  for(const entry of ['/','/keyword-search/','/region/']){
   const response=await fetch(new URL(entry+'?q='+encodeURIComponent(query),base),{redirect:'manual',signal:AbortSignal.timeout(25000)});
   assert.equal(response.status,302,query+' '+entry);
   assert.equal(response.headers.get('location'),target,query+' '+entry);
  }
  const card=JSON.parse((await get('/api/region-card-preview?q='+encodeURIComponent(query))).body);
  assert.ok(card.cards.some(c=>c.kind===kind&&c.url===target&&c.displayKeyword===query+' · 예약 안내'),query);
 }
 for(const [target,heading] of [['/daeri/','대리운전 예약: 지금 호출과 사전예약 구분'],['/taksong/','자동차탁송 예약: 차량 인수와 수령 일정 확인']]){
  const p=await get(target);assert.equal(p.res.status,200,target);
  assert.ok(p.body.includes(heading)&&p.body.includes('href="tel:18114294"'),target);
  assert.ok(p.body.includes('rel="canonical" href="https://jeongukdaeri.kr'+target+'"'),target);
 }
 console.log('PASS national booking query and preview destinations, canonical pages and booking guidance');
}
async function main(){
 await verifyNationalBookingIntent();
 await verifyProvincialFareIntent();
 assert.equal(checks.length,50,'must have exactly 50 new keyword-specific checks');
 let passed=0;const errors=[];
 for(const [number,label,test] of checks){
  try{await test();passed++;console.log('PASS '+number+' '+label)}
  catch(error){const e=String(error?.message||error);console.error('FAIL '+number+' '+label+': '+e);errors.push(number+' '+label+' - '+e)}
 }
 console.log('SMART24_KEYWORD_50_AUDIT '+passed+'/50 passed; failed '+errors.length);
 if(process.env.GITHUB_STEP_SUMMARY){
  const fs=require('node:fs');
  const lines=['## Smart24 keyword-specific image 50-point audit','','| # | Keyword or page | Result |','|---:|---|---|'];
  for(const [number,label] of checks)lines.push('| '+number+' | '+label+' | '+(errors.some(e=>e.startsWith(number+' '))?'FAIL':'PASS')+' |');
  lines.push('','**'+passed+'/50 passed**','');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n');
 }
 if(errors.length)process.exitCode=1;
}
main().catch(err=>{console.error(err);process.exitCode=1});
