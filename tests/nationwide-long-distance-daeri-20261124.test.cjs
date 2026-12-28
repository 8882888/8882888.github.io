'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('service/long-distance-daeri/index.html');
const seo=JSON.parse(read('data/seo-pages.json')).pages.find(p=>p.path==='/service/long-distance-daeri/');
const server=read('server.js');
const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
const desc=html.match(/<meta name="description" content="([^"]+)"/)?.[1];
const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
test('One national intercity driving canonical has exactly the same static/runtime and OG SEO metadata',()=>{
 assert.equal(title,'전국 장거리대리운전 | 새벽·심야 편도예약·요금조회');
 assert.equal(seo.title,title);
 assert.equal(seo.description,desc);
 assert.ok([...desc].length>55&&[...desc].length<=80,'shared Naver SEO head guard');
 assert.equal(html.match(/<meta property="og:title" content="([^"]+)"/)?.[1],title);
 assert.equal(html.match(/<meta property="og:description" content="([^"]+)"/)?.[1],desc);
 const url='https://jeongukdaeri.kr/service/long-distance-daeri/';
 assert.ok(html.includes('<link rel="canonical" href="'+url+'"'));
 assert.ok(html.includes('<meta property="og:url" content="'+url+'"'));
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 const page=schema.find(x=>x['@type']==='WebPage');
 const crumbs=schema.find(x=>x['@type']==='BreadcrumbList');
 const service=schema.find(x=>x['@type']==='Service');
 assert.equal(page.url,url);
 assert.equal(page.name,title);assert.equal(page.description,desc);
 assert.equal(crumbs.itemListElement.at(-1).name,title);
 assert.equal(crumbs.itemListElement.at(-1).item,url);
 assert.equal(service.provider.telephone,'1811-4294');
 assert.equal(service.areaServed.name,'대한민국');
 assert.equal('offers' in service,false);
 assert.ok(!schema.some(x=>x['@type']==='FAQPage'),'avoid deprecated Naver FAQ rich result promises');
 assert.ok(!schema.some(x=>x['@type']==='AggregateRating'),'no invented rating');
});
test('Original dated two completed long-distance rides and source blog posts survive unchanged',()=>{
 for(const id of ['beaadac165d9d73c','df8a51b8d91f2c0a'])
 assert.ok(html.includes('/reviews/verified/'+id+'/'),id);
 for(const str of ['2026-10-23','190,000원','170,000원','224388328571','224381997772'])
 assert.ok(html.includes(str),'historical evidence '+str);
 for(const section of ['national-long-distance-records','long-distance-daeri-customer-guide',
 'sokcho-long-distance-daeri-20261123'])
 assert.ok(html.includes('id="'+section+'"'),'preserved original section '+section);
 assert.ok(html.includes('실제 완료 운행 또는 확정요금이 아닙니다'));
 assert.ok(html.includes('현재 확정 견적이 아닙니다'));
 assert.ok(html.includes('기사 복귀'));
});
test('Approved completed rides have distinct current and reverse quote links using only published location fields',()=>{
 const records=JSON.parse(read('data/public-reviewed-rides-202610.json'));
 const {identifier,loadPublishedCases}=require('../lib/published-case-feed');
 const published=new Map(loadPublishedCases(root).map(x=>[x.id,x]));
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 const block=html.match(/<section id="national-long-distance-records">[\s\S]*?<\/section>/)?.[0]||'';
 assert.ok(html.indexOf(block)>html.indexOf('<main>'),'avoid white header text on white record section');
 assert.ok(block.includes('반대 방향은 별도 견적 안내이며 실제 운행완료 사례가 아닙니다'));
 const cases=[...block.matchAll(/<li data-case="([a-f0-9]{16})">([\s\S]*?)<\/li>/g)];
 assert.equal(cases.length,2);assert.equal(new Set(cases.map(x=>x[1])).size,2);
 for(const [,id,body] of cases){
  const record=records.find(x=>identifier(x)===id&&x.verified===true&&x.status==='completed'&&x.service==='daeri');
  assert.ok(record,'public approved source '+id);
  assert.equal(published.get(id)?.service,'daeri');
  assert.equal(owners['/reviews/verified/'+id+'/'],'/sitemap-published.xml');
  assert.ok(body.includes('href="/reviews/verified/'+id+'/"'));
  assert.ok(body.includes(record.date));assert.ok(body.includes(record.fare));
  const urls=[...body.matchAll(/href="(\/fare\/\?[^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),'https://jeongukdaeri.kr'));
  assert.equal(urls.length,2);
  for(const [i,[from,to]] of [[record.departure,record.destination],[record.destination,record.departure]].entries()){
   assert.equal(urls[i].searchParams.get('service'),'daeri');
   assert.equal(urls[i].searchParams.get('from'),from);
   assert.equal(urls[i].searchParams.get('to'),to);
  }
 }
});
test('Nationwide conversion guide contains 17 original region links and 12 route-specific daeri fare links',()=>{
 const regions=html.match(/<section id="national-long-daeri-regions-20261124">([\s\S]*?)<\/section>/)?.[1]||'';
 const corridors=html.match(/<section id="national-long-daeri-corridors-20261124">([\s\S]*?)<\/section>/)?.[1]||'';
 assert.ok(regions.length>1500&&corridors.length>1800);
 const codes=['seoul','incheon','gyeonggi','gangwon','busan','daegu','ulsan','gyeongnam',
 'gyeongbuk','daejeon','sejong','chungnam','chungbuk','gwangju','jeonnam','jeonbuk','jeju'];
 for(const code of codes)assert.ok(regions.includes('href="/daeri/'+code+'/"'),code);
 assert.equal((regions.match(/<li><a href="\/daeri\//g)||[]).length,17);
 const matches=[...corridors.matchAll(/href="(\/fare\/\?service=daeri&amp;from=[^"]+)"/g)];
 assert.equal(matches.length,12);
 for(const [,href] of matches)assert.ok(href.includes('&amp;to='),'both directions have a specific destination');
 for(const phrase of ['서울 → 부산','부산 → 경기','광주 → 인천','강릉 → 서울','속초 → 인천','창원 → 부산','제주 → 서귀포'])
 assert.ok(corridors.includes(phrase),'representative route '+phrase);
 assert.ok(corridors.includes('실제 완료 운행 또는 확정요금이 아닙니다'));
});
test('Visible booking workflow separates customer ride, unattended taksong, daily driver and consultation conditions',()=>{
 for(const section of ['national-long-daeri-service-choice-20261124','national-long-daeri-faq-20261124'])
 assert.ok(html.includes('id="'+section+'"'));
 for(const phrase of ['고객이 자기 차에 동승','고객이 타지 않고','일일기사','편도·왕복·경유지·대기시간',
 '고속도로 통행료','기사 이동·복귀 여건','기사 보험 적용 조건','장거리대리운전 금액은 거리만으로 확정할 수 없습니다'])
 assert.ok(html.includes(phrase),phrase);
 assert.equal((html.match(/href="https:\/\/open\.kakao\.com\/o\/sGV88r7h"/g)||[]).length,3);
 assert.ok(html.includes('min-height:52px'));
 assert.ok(html.includes(':focus-visible'));
 assert.ok(html.includes('공개 오픈채팅에는 신분증'));
 assert.ok(html.includes('href="tel:18114294"'));
});
test('Intercity intent synonyms route to one indexed hub without changing taksong or unrelated fares',()=>{
 const aliases=['장거리대리운전','전국장거리대리운전','시외대리운전',
  '전국시외대리운전','장거리대리운전예약','장거리대리운전요금',
  '심야장거리대리운전','지방장거리대리운전','장거리대리요금'];
 for(const alias of aliases)assert.ok(server.includes("'"+alias+"':'/service/long-distance-daeri/'"),alias);
 assert.ok(server.includes("'장거리탁송':'/service/long-distance-taksong/'"));
 assert.ok(server.includes("'/service/long-distance-daeri/'"));
 assert.ok(read('service/daeri/index.html').includes('href="/service/long-distance-daeri/"'));
 assert.ok(read('service/corporate/index.html').includes('href="/service/long-distance-daeri/"'));
 assert.ok(read('service/golf/index.html').includes('href="/service/long-distance-daeri/"'));
 assert.ok(read('package.json').includes('tests/nationwide-long-distance-daeri-20261124.test.cjs'));
 assert.equal((read('robots.txt').match(/^Sitemap:/gm)||[]).length,8);
});
test('Real HTTP responds with updated metadata, single WebPage, distinct route pricing and safe search intents',async()=>{
 const port=39937,base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:'ignore'});
 try{
  let ready=false;
  for(let n=0;n<110;n++){
   if(child.exitCode!==null)throw Error('server terminated unexpectedly');
   try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(1200)});if(r.ok){ready=true;break}}catch{}
   await new Promise(r=>setTimeout(r,180));
  }
  assert.ok(ready,'local source server ready');
  const r=await fetch(base+'/service/long-distance-daeri/',{signal:AbortSignal.timeout(24000)});
  assert.equal(r.status,200);
  const body=await r.text();
  assert.ok(body.includes('<title>'+title+'</title>'));
  assert.ok(body.includes('content="'+desc+'"'));
  assert.ok(body.includes('17개 시·도'));
  assert.ok(body.includes('data-case="beaadac165d9d73c"')&&body.includes('data-case="df8a51b8d91f2c0a"'));
  assert.ok(body.includes('반대 방향은 별도 견적 안내이며 실제 운행완료 사례가 아닙니다'));
  assert.ok(body.includes('전국 장거리대리운전 시외 구간 12개'));
  assert.ok(body.includes('https://open.kakao.com/o/sGV88r7h'));
  assert.ok(body.includes('id="long-distance-evidence-149"'),'published daeri distance comparison');
  const taksongResponse=await fetch(base+'/service/long-distance-taksong/',{signal:AbortSignal.timeout(24000)});assert.equal(taksongResponse.status,200);
  const taksongBody=await taksongResponse.text();assert.ok(taksongBody.includes('id="long-distance-evidence-149"'));assert.ok(taksongBody.includes('data-evidence-case="193af2e40b8a462f"'));
  assert.ok(taksongBody.includes('id="southeast-route-evidence-150"'));assert.ok(taksongBody.includes('data-southeast-case="a2a7e7fafde2f354"'));
  assert.ok(body.includes('id="southeast-route-evidence-150"'));assert.ok(body.includes('data-southeast-case="b1fd02ada77c49f1"'));
  for(const [route,marker] of [['/service/heavy-truck-taksong/','truck-quote-decision-151'],['/service/taksong-purpose/','service-center-decision-151'],['/설악산탁송/','seoraksan-handover-guide-151'],['/지리산탁송/','jirisan-handover-guide-151'],['/special/national-cycling-tour/','cycling-handover-guide-151']]){
   const res=await fetch(base+route,{signal:AbortSignal.timeout(24000)});assert.equal(res.status,200,route);assert.ok((await res.text()).includes('id="'+marker+'"'),route);
  }

  const homepageResponse=await fetch(base+'/',{signal:AbortSignal.timeout(24000)});assert.equal(homepageResponse.status,200);
  assert.ok((await homepageResponse.text()).includes('id="homepage-long-distance-compare-149"'));
  const docs=[...body.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m=>JSON.parse(m[1]));
  const pageDocs=docs.flatMap(x=>x['@graph']||[x]).filter(x=>x['@type']==='WebPage');
  assert.equal(pageDocs.length,1,'runtime should not add a duplicate WebPage');
  assert.equal(pageDocs[0].name,title);
  for(const q of ['전국장거리대리운전','시외대리운전','장거리대리운전예약','심야장거리대리운전']){
   const a=await fetch(base+'/keyword-search/?q='+encodeURIComponent(q),{redirect:'manual',signal:AbortSignal.timeout(18000)});
   assert.equal(a.status,302,q);
   assert.equal(a.headers.get('location'),'/service/long-distance-daeri/',q);
   await a.body?.cancel();
  }
  for(const [q,destination] of [["24시대리","/daeri/"],["24시간대리","/daeri/"],["24시긴대리","/daeri/"],["24시긴대리운전","/daeri/"],["24시대리운전","/daeri/"],["24시간대리운전","/daeri/"],["전국24시대리","/daeri/"],["전국24시간대리운전","/daeri/"],["새벽대리운전","/daeri/"],["새벽대리","/daeri/"],["심야대리운전","/daeri/"],["야간대리운전","/daeri/"],["24시탁송","/special/24-hour-service/"],["24시간탁송","/special/24-hour-service/"],["전국24시탁송","/special/24-hour-service/"],["전국24시간탁송","/special/24-hour-service/"],["새벽탁송","/special/24-hour-service/"],["심야탁송","/special/24-hour-service/"],["야간탁송","/special/24-hour-service/"],["24시자동차탁송","/special/24-hour-service/"],["24시간자동차탁송","/special/24-hour-service/"],["새벽자동차탁송","/special/24-hour-service/"],["새벽장거리대리운전","/service/long-distance-daeri/"],["새벽장거리대리","/service/long-distance-daeri/"],["전국새벽장거리대리운전","/service/long-distance-daeri/"],["야간장거리대리운전","/service/long-distance-daeri/"],["심야장거리대리운전","/service/long-distance-daeri/"],["24시장거리대리운전","/service/long-distance-daeri/"],["24시간장거리대리운전","/service/long-distance-daeri/"],["장거리새벽대리운전","/service/long-distance-daeri/"],["장거리탁송","/service/long-distance-taksong/"],["법인대리운전","/service/corporate/"]]){
   const a=await fetch(base+'/keyword-search/?q='+encodeURIComponent(q),{redirect:'manual',signal:AbortSignal.timeout(18000)});
   assert.equal(a.status,302,q);
   assert.equal(a.headers.get('location'),destination,q);
   await a.body?.cancel();
  }
  for(const code of ["seoul","busan","daegu","incheon","gwangju","daejeon","ulsan","sejong","gyeonggi","gangwon","chungbuk","chungnam","jeonbuk","jeonnam","gyeongbuk","gyeongnam","jeju"])for(const kind of ['daeri','taksong']){
   const page=await fetch(base+'/'+kind+'/'+code+'/',{signal:AbortSignal.timeout(24000)});assert.equal(page.status,200);
   const text=await page.text();const section=text.match(/<section id="overnight-service-discovery-20261129">([\s\S]*?)<\/section>/)?.[1]||'';
   for(const link of ['/daeri/','/special/24-hour-service/','/service/long-distance-daeri/'])assert.ok(section.includes('href="'+link+'"'),kind+'/'+code+' '+link);
  }
  for(const [region,slug] of [["서울특별시","seoul"],["부산광역시","busan"],["대구광역시","daegu"],["인천광역시","incheon"],["광주광역시","gwangju"],["대전광역시","daejeon"],["울산광역시","ulsan"],["세종특별자치시","sejong"],["경기도","gyeonggi"],["강원특별자치도","gangwon"],["충청북도","chungbuk"],["충청남도","chungnam"],["전북특별자치도","jeonbuk"],["전라남도","jeonnam"],["경상북도","gyeongbuk"],["경상남도","gyeongnam"],["제주특별자치도","jeju"]]){
   for(const [term,kind] of [['새벽장거리대리운전','daeri'],['24시간대리운전','daeri'],['24시간탁송','taksong']]){
    const q=region+term;
    const a=await fetch(base+'/keyword-search/?q='+encodeURIComponent(q),{redirect:'manual',signal:AbortSignal.timeout(18000)});
    assert.equal(a.status,302,q);assert.equal(a.headers.get('location'),'/'+kind+'/'+slug+'/',q);await a.body?.cancel();
   }
  }
  for(const [q,destination] of [["출퇴근대리운전","/service/daily-driver/"],["전국출퇴근대리운전","/service/daily-driver/"],["출근대리운전","/service/daily-driver/"],["전국출근대리운전","/service/daily-driver/"],["퇴근대리운전","/service/daily-driver/"],["전국퇴근대리운전","/service/daily-driver/"],["출퇴근대리","/service/daily-driver/"],["전국출퇴근대리","/service/daily-driver/"],["출근대리","/service/daily-driver/"],["전국출근대리","/service/daily-driver/"],["퇴근대리","/service/daily-driver/"],["전국퇴근대리","/service/daily-driver/"],["정기출퇴근대리운전","/service/daily-driver/"],["전국정기출퇴근대리운전","/service/daily-driver/"],["낮대리운전","/service/daily-driver/"],["전국낮대리운전","/service/daily-driver/"],["낮대리","/service/daily-driver/"],["전국낮대리","/service/daily-driver/"],["주간대리운전","/service/daily-driver/"],["전국주간대리운전","/service/daily-driver/"],["주간대리","/service/daily-driver/"],["전국주간대리","/service/daily-driver/"],["낮시간대리운전","/service/daily-driver/"],["전국낮시간대리운전","/service/daily-driver/"],["오전대리운전","/service/daily-driver/"],["전국오전대리운전","/service/daily-driver/"],["오후대리운전","/service/daily-driver/"],["전국오후대리운전","/service/daily-driver/"],["평일낮대리운전","/service/daily-driver/"],["전국평일낮대리운전","/service/daily-driver/"],["낮장거리대리운전","/service/long-distance-daeri/"],["전국낮장거리대리운전","/service/long-distance-daeri/"],["주간장거리대리운전","/service/long-distance-daeri/"],["전국주간장거리대리운전","/service/long-distance-daeri/"],["출퇴근일일기사","/service/daily-driver/"],["전국출퇴근일일기사","/service/daily-driver/"]]){
   const a=await fetch(base+'/keyword-search/?q='+encodeURIComponent(q),{redirect:'manual',signal:AbortSignal.timeout(18000)});
   assert.equal(a.status,302,q);assert.equal(a.headers.get('location'),destination,q);await a.body?.cancel();
  }
  for(const [region,slug] of [["서울특별시","seoul"],["부산광역시","busan"],["대구광역시","daegu"],["인천광역시","incheon"],["광주광역시","gwangju"],["대전광역시","daejeon"],["울산광역시","ulsan"],["세종특별자치시","sejong"],["경기도","gyeonggi"],["강원특별자치도","gangwon"],["충청북도","chungbuk"],["충청남도","chungnam"],["전북특별자치도","jeonbuk"],["전라남도","jeonnam"],["경상북도","gyeongbuk"],["경상남도","gyeongnam"],["제주특별자치도","jeju"]])for(const term of ['출퇴근대리운전','낮대리운전']){
   const q=region+term;const a=await fetch(base+'/keyword-search/?q='+encodeURIComponent(q),{redirect:'manual',signal:AbortSignal.timeout(18000)});
   assert.equal(a.status,302,q);assert.equal(a.headers.get('location'),'/daeri/'+slug+'/',q);await a.body?.cancel();
  }
  const day=await fetch(base+'/service/daily-driver/',{signal:AbortSignal.timeout(24000)});assert.equal(day.status,200);
  const dayBody=await day.text();assert.ok(dayBody.includes('id="daytime-commute-guide-20261129"'));assert.ok(dayBody.includes('출퇴근대리운전·낮대리운전'));
  for(const [region,slug,title,description,daytimeContext] of [["서울특별시 강북구 우이동","seoul/gangbuk-gu/ui-dong","강북 우이동대리운전 | 출퇴근·업무차량 예약","서울 강북구 우이동 출퇴근대리운전. 업무차량 주차 위치·사용 승인·희망 도착 시각과 편도 예상요금 상담 1811-4294.","회사 차량은 운전 권한과 이용 승인부터 확인하고, 교통광장 주차시설 또는 사내 주차장 등 실제 차량 소재지에서 출발할 시간을 정하세요."],["경기도 군포시 금정동","gyeonggi/gunpo-si/geumjeong-dong","군포 금정동대리운전 | 낮 출장·퇴근 예약","군포 금정동 낮대리운전·퇴근대리운전. 출장지와 차량 보관 위치·합류 시간·회사 정산 조건 상담 1811-4294.","출장을 마친 업무 장소와 차량 보관 장소가 다르면 합류 지점을 먼저 정하세요. 편도 귀가와 출장 중 대기 일정은 각각 견적을 받는 편이 좋습니다."],["서울특별시 중랑구 면목동","seoul/jungrang-gu/myeonmok-dong","중랑 면목동대리운전 | 업무 귀가·출퇴근 예약","서울 중랑구 면목동 출퇴근대리운전. 주차 위치·업무 종료 시각·법인카드 승인 및 현재 예상요금 상담 1811-4294.","업무 귀가용 법인카드 이용 시 결제 승인을 먼저 확인하고, 고객 대기 장소와 차량 주차 장소가 다르면 기사 합류 위치를 따로 알려주세요."],["대구광역시 달성군 하빈면","daegu/dalseong-gun/habin-myeon","달성 하빈면대리운전 | 낮 장거리·출장 귀가","대구 달성군 하빈면 낮 장거리대리운전. 실제 리·도로명주소, 출장 종료 시각과 기사 접근·복귀 조건 상담 1811-4294.","현내리와 하산리 등 면 안의 서로 다른 출발지를 구분하여 도로명주소를 전달하세요. 낮 출장 후 시외 귀가는 희망 출발 시각과 기사 복귀 조건을 함께 확인합니다."],["인천광역시 남동구 남촌동","incheon/namdong-gu/namchon-dong","인천 남촌동대리운전 | 출퇴근·낮 업무 예약","인천 남동구 남촌동 출퇴근대리운전·낮대리운전. 업무시설 출입구와 차량 주차 구역·합류 시각 상담 1811-4294.","회사 출입구와 차량 보관 구역이 다른 경우 실제 주차 구역에서 기사와 만날 방법을 정하세요. 반복 출퇴근 요청은 요일별 희망 시간부터 협의합니다."],["광주광역시 서구 광천동","gwangju/seo-gu/gwangcheon-dong","광주 광천동대리운전 | 임직원 출퇴근·낮 예약","광주 서구 광천동 출퇴근대리운전. 임직원별 출발 시각·차량 위치·정산 및 현재 예상요금 상담 1811-4294.","여러 임직원 차량을 요청하는 경우 담당자가 차량별 실제 주차 위치와 출발 희망 시각 및 도착지를 따로 정리하세요. 일괄 요청도 배차 확정을 뜻하지 않습니다."]]){
   const page=await fetch(base+'/daeri/'+slug+'/',{signal:AbortSignal.timeout(24000)});assert.equal(page.status,200,region);
   const source=await page.text();assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',region+' exact reviewed title with shared site suffix');assert.ok(source.includes('content="'+description+'"'),region+' exact reviewed description');
   assert.ok(source.includes(daytimeContext)&&source.includes('id="reviewed-daytime-local-context-20261129"'),region+' original local guidance');
   assert.equal([...source.matchAll(/id="reviewed-daytime-local-context-20261129"/g)].length,1);
   assert.ok(dayBody.includes('href="/daeri/'+slug+'/"'),region+' direct crawl link');
  }
  // Batch 26: only source-reviewed existing sitemap owners; test real SSR and preserve canonical/indexability.
  const dualLocalityRows=[["taksong","인천광역시 계양구 귤현동","incheon/gyeyang-gu/gyulhyeon-dong","인천 귤현동 자동차탁송 | 화물차·차고지 예약","인천 계양구 귤현동 화물차탁송. 톤급·차체 높이·면허·적재물과 차고지 진입 조건 및 인계 일정 상담 1811-4294."],["daeri","인천광역시 계양구 귤현동","incheon/gyeyang-gu/gyulhyeon-dong","인천 귤현동대리운전 | 골프장 귀가·예약","인천 계양구 귤현동 골프대리운전. 차량별 실제 주차 위치·라운드 종료 시간·하차지 및 왕복 대기 상담 1811-4294."],["taksong","경기도 고양시 일산동구 마두동","gyeonggi/goyang-si/ilsandong-gu/madu-dong","일산 마두동 자동차탁송 | 중고차 인수·인계","고양 일산동구 마두동 중고차탁송. 매도인 차량 보관 주소·차키 전달 승인·매수인 수령 시간 상담 1811-4294."],["daeri","경기도 고양시 일산동구 마두동","gyeonggi/goyang-si/ilsandong-gu/madu-dong","일산 마두동대리운전 | 법인 회식·요금 상담","고양 일산동구 마두동 법인대리운전. 회식 종료 시각·직원별 주차 위치·순차 배차와 결제 증빙 상담 1811-4294."],["taksong","경기도 용인시 기흥구 상갈동","gyeonggi/yongin-si/giheung-gu/sanggal-dong","용인 상갈동 자동차탁송 | 서비스센터 입출고","용인 기흥구 상갈동 서비스센터탁송. 실제 정비소 주소·입고 예약·주행 가능 상태·수리 후 출고 시간 상담 1811-4294."],["daeri","경기도 용인시 기흥구 상갈동","gyeonggi/yongin-si/giheung-gu/sanggal-dong","용인 상갈동대리운전 | 일일기사·왕복 예약","용인 기흥구 상갈동 일일기사 대리운전. 방문지별 체류·왕복 일정·기사 대기와 식대·통행료 조건 상담 1811-4294."],["taksong","경기도 의왕시 청계동","gyeonggi/uiwang-si/cheonggye-dong","의왕 청계동 자동차탁송 | 야간·새벽 예약","의왕 청계동 야간탁송. 차량 보관 주소·차단기 출입 승인·차키 인계 담당자와 새벽 수령 시간 상담 1811-4294."],["daeri","경기도 의왕시 청계동","gyeonggi/uiwang-si/cheonggye-dong","의왕 청계동대리운전 | 24시·심야 예약 상담","의왕 청계동 24시대리운전 상담. 실제 주차 위치·출차 가능 시간·목적지 및 심야 기사 접근·복귀 조건 확인 1811-4294."],["taksong","경기도 군포시 부곡동","gyeonggi/gunpo-si/bugok-dong","군포 부곡동 자동차탁송 | 공항·터미널 예약","군포 부곡동 공항탁송. 실제 차량 위치·이용 공항과 터미널·항공편 일정 및 수령 담당자 상담 1811-4294."],["daeri","경기도 군포시 부곡동","gyeonggi/gunpo-si/bugok-dong","군포 부곡동대리운전 | 출발 위치·요금 예약","군포 부곡동 대리운전. 동명 지역 혼동 방지를 위한 상세 주소·합류 위치·목적지·대기 및 예상요금 상담 1811-4294."]];
  const owners=JSON.parse(read('data/sitemap-url-owners.json'));
  const titles=new Set(),descriptions=new Set();
  for(const [kind,region,slug,title,description] of dualLocalityRows){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing canonical sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Batch 32: existing source-reviewed dual locality snippets, not new URLs.
  for(const [kind,region,slug,title,description] of [["daeri","서울특별시 금천구 시흥동","seoul/geumcheon-gu/siheung-dong","금천 시흥동대리운전 | 장거리·경유 예약","서울 금천구 시흥동 장거리대리운전. 실제 주차 위치·최종 하차지·경유 순서와 기사 복귀 조건 상담 1811-4294."],["taksong","서울특별시 금천구 시흥동","seoul/geumcheon-gu/siheung-dong","금천 시흥동 자동차탁송 | 사고대차 회수·반납","서울 금천구 시흥동 사고대차탁송. 차량 보관 주소·반납 담당자·운행 승인과 계약 종료 시각 상담 1811-4294."],["daeri","서울특별시 강서구 가양동","seoul/gangseo-gu/gayang-dong","강서 가양동대리운전 | 단체 행사·귀가 예약","서울 강서구 가양동 단체대리운전. 행사장과 차량별 주차 위치·종료 시각·목적지 및 정산 상담 1811-4294."],["taksong","서울특별시 강서구 가양동","seoul/gangseo-gu/gayang-dong","강서 가양동 화물차탁송 | 차고지·차량 제원","서울 강서구 가양동 화물차탁송. 실제 차고지·차량 높이·길이·톤급과 면허 및 도착지 진입 조건 상담 1811-4294."],["daeri","부산광역시 사상구 괘법동","busan/sasang-gu/gwaebeop-dong","부산 괘법동대리운전 | 골프 일정·차량별 귀가","부산 사상구 괘법동 골프대리운전. 골프장과 별도 모임 장소 구분·차량별 출발 시간·왕복 대기 상담 1811-4294."],["taksong","부산광역시 사상구 괘법동","busan/sasang-gu/gwaebeop-dong","부산 괘법동 자동차탁송 | 정비센터 출고·인계","부산 사상구 괘법동 서비스센터탁송. 실제 정비소 주소·출고 승인·주행 가능 여부와 차량 수령 일정 상담 1811-4294."],["daeri","경기도 안양시 동안구 관양동","gyeonggi/anyang-si/dongan-gu/gwanyang-dong","안양 관양동대리운전 | 심야·주차장 출차","안양 동안구 관양동 심야대리운전. 평촌지하 등 실제 주차시설·출차 가능 시간과 기사 합류 위치 상담 1811-4294."],["taksong","경기도 안양시 동안구 관양동","gyeonggi/anyang-si/dongan-gu/gwanyang-dong","안양 관양동 자동차탁송 | 정비 예약·입고","안양 동안구 관양동 서비스센터탁송. 차량 보관 장소·차키 전달 방법·입고 예약 및 정상 주행 여부 상담 1811-4294."],["daeri","경기도 의정부시 민락동","gyeonggi/uijeongbu-si/minrak-dong","의정부 민락동대리운전 | 프리미엄 기사 상담","의정부 민락동 프리미엄대리운전. 민락2지구 등 실제 주차 위치·기사 선호 조건·경유와 대기 비용 상담 1811-4294."],["taksong","경기도 의정부시 민락동","gyeonggi/uijeongbu-si/minrak-dong","의정부 민락동 자동차탁송 | 중고차 거래·인도","의정부 민락동 중고차탁송. 매도인 차량 보관지·반출 승인·외관 확인과 매수인 차량 수령 시간 상담 1811-4294."]]){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' exact reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Batch 33: source-reviewed snippets across metro and county areas.
  for(const [kind,region,slug,title,description] of [["daeri","대구광역시 남구 대명동","daegu/nam-gu/daemyeong-dong","대구 대명동대리운전 | 법인 회식·직원 귀가","대구 남구 대명동 법인대리운전. 직원별 주차 위치·하차 주소·회식 종료 시각 및 회사 정산 상담 1811-4294."],["taksong","대구광역시 남구 대명동","daegu/nam-gu/daemyeong-dong","대구 대명동 자동차탁송 | 렌터카 반납·검수","대구 남구 대명동 렌터카탁송. 계약상 반납 장소·담당자 검수 일정·차키 전달 및 연료 상태 확인 1811-4294."],["daeri","대구광역시 달서구 용산동","daegu/dalseo-gu/yongsan-dong","대구 용산동대리운전 | 골프장 편도·왕복","대구 달서구 용산동 골프대리운전. 실제 차량 위치·라운드 종료 시각·편도 귀가와 왕복 대기 상담 1811-4294."],["taksong","대구광역시 달서구 용산동","daegu/dalseo-gu/yongsan-dong","대구 용산동 자동차탁송 | 정비센터 입출고","대구 달서구 용산동 서비스센터탁송. 차량 보관 주소·정비 접수 예약·정상 주행 여부 및 출고 일정 상담 1811-4294."],["daeri","인천광역시 강화군 선원면","incheon/ganghwa-gun/seonwon-myeon","강화 선원면대리운전 | 프리미엄·외곽 예약","강화 선원면 프리미엄대리운전. 창리 등 실제 출발지·희망 기사 조건·장거리 귀가 및 복귀 여건 상담 1811-4294."],["taksong","인천광역시 강화군 선원면","incheon/ganghwa-gun/seonwon-myeon","강화 선원면 자동차탁송 | 사고대차 반납","강화 선원면 사고대차탁송. 보관 차량 주소·대차 업체 이동 승인·반납 장소 및 검수 일정 상담 1811-4294."],["daeri","광주광역시 광산구 송정동","gwangju/gwangsan-gu/songjeong-dong","광주 송정동대리운전 | 시장 주변·외곽 귀가","광주 광산구 송정동 대리운전. 송정매일시장 등 방문 장소와 주차 위치 구분·외곽 목적지 및 기사 복귀 상담 1811-4294."],["taksong","광주광역시 광산구 송정동","gwangju/gwangsan-gu/songjeong-dong","광주 송정동 화물차탁송 | 톤급·특장차 상담","광주 광산구 송정동 화물차탁송. 실제 차고지·차체 높이·톤급·적재물 및 진입 도로 조건 상담 1811-4294."],["daeri","대전광역시 유성구 전민동","daejeon/yuseong-gu/jeonmin-dong","대전 전민동대리운전 | 모임 귀가·예약 변경","대전 유성구 전민동 예약대리운전. 모임 장소 변경 시 실제 주차 위치·탑승 장소·새 출발 시각 상담 1811-4294."],["taksong","대전광역시 유성구 전민동","daejeon/yuseong-gu/jeonmin-dong","대전 전민동 자동차탁송 | 출장 차량·장거리","대전 유성구 전민동 장거리탁송. 출장 차량 보관 주소·차키 담당자·목적지 수령 시간과 기사 복귀 상담 1811-4294."],["daeri","울산광역시 동구 일산동","ulsan/dong-gu/ilsan-dong","울산 일산동대리운전 | 골프장·왕복 예약","울산 동구 일산동 골프장대리운전. 라운드 종료 시각·차량별 주차 위치·편도 귀가 및 왕복 대기 상담 1811-4294."],["taksong","울산광역시 동구 일산동","ulsan/dong-gu/ilsan-dong","울산 일산동 자동차탁송 | 정비센터 입고","울산 동구 일산동 서비스센터탁송. 실제 차량 주소·입고 시각·차키 인계와 수리 후 차량 회수 상담 1811-4294."],["daeri","경기도 남양주시 와부읍","gyeonggi/namyangju-si/wabu-eup","남양주 와부읍대리운전 | 출발지·예상요금","남양주 와부읍 대리운전. 와부 제3공영 등 실제 차량 위치·경유·대기 및 외곽 기사 이동 조건 상담 1811-4294."],["taksong","경기도 남양주시 와부읍","gyeonggi/namyangju-si/wabu-eup","남양주 와부읍 자동차탁송 | 경매차량 인수","남양주 와부읍 경매차량탁송. 실제 경매장 또는 보관지 주소·반출증·출고 담당자 및 인수 일정 상담 1811-4294."],["daeri","경기도 포천시 신북면","gyeonggi/pocheon-si/sinbuk-myeon","포천 신북면대리운전 | 단체 행사·귀가 예약","포천 신북면 단체대리운전. 기지리 등 실제 행사장 주차 위치·차량별 하차 주소·외곽 기사 이동 상담 1811-4294."],["taksong","경기도 포천시 신북면","gyeonggi/pocheon-si/sinbuk-myeon","포천 신북면 자동차탁송 | 주행 상태·인계","포천 신북면 자동차탁송. 실제 보관지·시동과 타이어 상태·출차 승인 및 로드탁송 가능 여부 상담 1811-4294."]]){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' exact reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Batch 34: exact reviewed source-backed metadata for 10 additional locality pairs.
  for(const [kind,region,slug,title,description] of [["daeri","서울특별시 강동구 암사동","seoul/gangdong-gu/amsa-dong","강동 암사동대리운전 | 법인 회식·직원별 귀가","서울 강동구 암사동 법인대리운전. 암사1동 등 실제 주차 위치·직원별 하차지·회식 종료 시각 및 정산 상담 1811-4294."],["taksong","서울특별시 강동구 암사동","seoul/gangdong-gu/amsa-dong","강동 암사동 자동차탁송 | 렌터카 반납·검수","서울 강동구 암사동 렌터카탁송. 계약상 반납 주소·업체 이동 승인·검수 담당자 및 반납 시한 상담 1811-4294."],["daeri","서울특별시 강서구 방화동","seoul/gangseo-gu/banghwa-dong","강서 방화동대리운전 | 골프장 편도·일일기사","서울 강서구 방화동 골프대리운전. 실제 골프장 또는 역 주변 차량 위치·라운드 종료·왕복 대기 상담 1811-4294."],["taksong","서울특별시 강서구 방화동","seoul/gangseo-gu/banghwa-dong","강서 방화동 자동차탁송 | 정비 입고·출고 예약","서울 강서구 방화동 서비스센터탁송. 개화산역 등 실제 보관 주소·센터 접수 위치·주행 가능 여부 및 인계 상담 1811-4294."],["daeri","서울특별시 강북구 번동","seoul/gangbuk-gu/beon-dong","강북 번동대리운전 | 심야·새벽 귀가 예약","서울 강북구 번동 심야대리운전. 번동햇살주차장 등 실제 주차 구역·출차 시간·기사 합류와 복귀 조건 상담 1811-4294."],["taksong","서울특별시 강북구 번동","seoul/gangbuk-gu/beon-dong","강북 번동 자동차탁송 | 법인차량·정기 이동","서울 강북구 번동 법인차량탁송. 부서별 반출 승인·차량 보관지·차키 담당자와 반복 이동 일정 상담 1811-4294."],["daeri","부산광역시 사하구 감천동","busan/saha-gu/gamcheon-dong","부산 감천동대리운전 | 단체 행사·귀가 순서","부산 사하구 감천동 단체대리운전. 감내 등 실제 주차장·행사 종료 시각·차량별 출발 순서와 하차지 상담 1811-4294."],["taksong","부산광역시 사하구 감천동","busan/saha-gu/gamcheon-dong","부산 감천동 자동차탁송 | 차량 상태·인수 예약","부산 사하구 감천동 자동차탁송. 실제 차량 보관 주소·차키 보관자·배터리와 타이어 상태 및 인계 일정 상담 1811-4294."],["daeri","부산광역시 남구 감만동","busan/nam-gu/gamman-dong","부산 감만동대리운전 | 주말 모임·귀가 예약","부산 남구 감만동 주말대리운전. 모임 종료 시각·실제 주차 위치·최종 귀가 주소와 경유 조건 상담 1811-4294."],["taksong","부산광역시 남구 감만동","busan/nam-gu/gamman-dong","부산 감만동 자동차탁송 | 중고차 매매·출고","부산 남구 감만동 중고차탁송. 매매상사 보관 주소·차량 관리번호·반출 승인 및 매수인 인수 일정 상담 1811-4294."],["daeri","인천광역시 계양구 효성동","incheon/gyeyang-gu/hyoseong-dong","인천 효성동대리운전 | 일일기사·왕복 일정","인천 계양구 효성동 일일기사 대리운전. 방문지별 체류 시간·왕복 일정·대기 및 초과 시간 조건 상담 1811-4294."],["taksong","인천광역시 계양구 효성동","incheon/gyeyang-gu/hyoseong-dong","인천 효성동 자동차탁송 | 야간·새벽 차량 회수","인천 계양구 효성동 야간탁송. 실제 보관 주소·출차 승인·차키 인계 권한 및 새벽 도착지 출입 조건 상담 1811-4294."],["daeri","경기도 양주시 남면","gyeonggi/yangju-si/nam-myeon","양주 남면대리운전 | 골프 단체·왕복 예약","양주 남면 골프대리운전. 신산리 등 실제 출발지·골프장 주차 구역·팀별 종료 시각과 왕복 대기 상담 1811-4294."],["taksong","경기도 양주시 남면","gyeonggi/yangju-si/nam-myeon","양주 남면 자동차탁송 | 공항·터미널 인계","양주 남면 공항탁송. 차량 보관 주소·이용 공항 터미널·항공편 일정 및 수령 가능 시간 상담 1811-4294."],["daeri","경기도 광주시 곤지암읍","gyeonggi/gwangju-si/gonjiam-eup","경기광주 곤지암읍대리운전 | 외곽 귀가·예약","경기 광주 곤지암읍 외곽대리운전. 숙소·식당 실제 차량 위치·진입로·기사 합류 및 복귀 조건 상담 1811-4294."],["taksong","경기도 광주시 곤지암읍","gyeonggi/gwangju-si/gonjiam-eup","경기광주 곤지암읍 화물차탁송 | 차고지·톤급","경기 광주 곤지암읍 화물차탁송. 실제 차고지·톤급·차체 높이·적재물 및 대형차 진입 조건 상담 1811-4294."],["daeri","경기도 이천시 장호원읍","gyeonggi/icheon-si/janghowon-eup","이천 장호원읍대리운전 | 주말·시외 귀가","이천 장호원읍 주말대리운전. 오남리·이황리 등 실제 주차 위치·모임 종료 시각·시외 귀가와 경유 상담 1811-4294."],["taksong","경기도 이천시 장호원읍","gyeonggi/icheon-si/janghowon-eup","이천 장호원읍 자동차탁송 | 중고차 상사 출고","이천 장호원읍 중고차탁송. 실제 상사 주소·차량 관리번호·반출 승인·구매자 차량 인수 및 서류 전달 상담 1811-4294."],["daeri","경기도 여주시 창동","gyeonggi/yeoju-si/chang-dong","여주 창동대리운전 | 예약 변경·주차장 합류","여주 창동 예약대리운전. 창동공영주차장 등 실제 주차 위치·변경된 출발 시각·고객 합류 장소 상담 1811-4294."],["taksong","경기도 여주시 창동","gyeonggi/yeoju-si/chang-dong","여주 창동 자동차탁송 | 장거리 차량 회수","여주 창동 장거리탁송. 출장·여행 후 차량 보관지·차키 인계·수령 희망 시간과 통행료 조건 상담 1811-4294."]]){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' exact reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Batch 35: complete six paired locality snippets and improve five additional pairs.
  for(const [kind,region,slug,title,description] of [["taksong","서울특별시 중랑구 면목동","seoul/jungrang-gu/myeonmok-dong","중랑 면목동 자동차탁송 | 개인 중고차 인수","서울 중랑구 면목동 중고차탁송. 판매자 차량 보관 주소·이동 동의·차키 전달 권한 및 구매자 수령 일정 상담 1811-4294."],["taksong","대구광역시 달성군 하빈면","daegu/dalseong-gun/habin-myeon","달성 하빈면 자동차탁송 | 법인 렌터카 반납","대구 달성군 하빈면 렌터카탁송. 실제 보관 리·회사 이동 승인·반납 담당자와 외곽 차고지 진입 조건 상담 1811-4294."],["taksong","인천광역시 남동구 남촌동","incheon/namdong-gu/namchon-dong","인천 남촌동 자동차탁송 | 남동공단·장거리","인천 남동구 남촌동 장거리탁송. 업무시설 차고지 등 실제 보관 주소·반출 권한·목적지 인계 시각 상담 1811-4294."],["taksong","광주광역시 서구 광천동","gwangju/seo-gu/gwangcheon-dong","광주 광천동 자동차탁송 | 인수 장소 변경","광주 서구 광천동 자동차탁송. 변경된 보관 주소·주차층·차키 전달자와 목적지 수령 시각 및 재견적 상담 1811-4294."],["taksong","서울특별시 강북구 우이동","seoul/gangbuk-gu/ui-dong","강북 우이동 자동차탁송 | 기업차량·정기 이동","서울 강북구 우이동 기업차량탁송. 교통광장 등 실제 차량 위치·차량별 출고 승인·도착지 인수 일정 상담 1811-4294."],["taksong","경기도 군포시 금정동","gyeonggi/gunpo-si/geumjeong-dong","군포 금정동 자동차탁송 | 차량 회송·인수","군포 금정동 자동차탁송. 산본로데오 등 실제 주차 시설·이동 승인·차키 담당자 및 수령 일정 상담 1811-4294."],["daeri","경기도 의왕시 삼동","gyeonggi/uiwang-si/sam-dong","의왕 삼동대리운전 | 왕송호수·의왕역 출발","의왕 삼동 대리운전. 왕송호수공원과 의왕역 실제 주차 위치 구분·합류 시각·하차지 및 예상요금 상담 1811-4294."],["taksong","경기도 의왕시 삼동","gyeonggi/uiwang-si/sam-dong","의왕 삼동 자동차탁송 | 주말 출고·차량 회수","의왕 삼동 주말탁송. 차량 보관 주소·휴일 반출 가능 시간·차키 인계 권한과 수령 담당자 일정 상담 1811-4294."],["daeri","경기도 광명시 하안동","gyeonggi/gwangmyeong-si/haan-dong","광명 하안동대리운전 | 법인 회식·귀가 예약","광명 하안동 법인대리운전. 회식 장소와 직원별 차량 위치·하차지·회사 정산 및 영수증 조건 상담 1811-4294."],["taksong","경기도 광명시 하안동","gyeonggi/gwangmyeong-si/haan-dong","광명 하안동 자동차탁송 | 렌터카 반납·인계","광명 하안동 렌터카탁송. 실제 보관 장소·계약상 반납지·이동 승인·검수 가능 시간 및 키 인계 상담 1811-4294."],["daeri","경기도 군포시 당정동","gyeonggi/gunpo-si/dangjeong-dong","군포 당정동대리운전 | 골프장·일일기사","군포 당정동 골프대리운전. 출발·귀가 방향과 실제 차량 위치·편도 귀가·왕복 대기 비용 조건 상담 1811-4294."],["taksong","경기도 군포시 당정동","gyeonggi/gunpo-si/dangjeong-dong","군포 당정동 자동차탁송 | 서비스센터 예약","군포 당정동 서비스센터탁송. 차량 보관 주소·정비 예약 시각·정상 주행 여부와 차키 인계 상담 1811-4294."],["daeri","경기도 김포시 북변동","gyeonggi/gimpo-si/bukbyeon-dong","김포 북변동대리운전 | 장거리·경유 예약","김포 북변동 장거리대리운전. 실제 공영주차장 위치·동승자 하차 순서·휴식·통행료와 기사 복귀 상담 1811-4294."],["taksong","경기도 김포시 북변동","gyeonggi/gimpo-si/bukbyeon-dong","김포 북변동 자동차탁송 | 출고·견적 비교","김포 북변동 자동차탁송. 실제 차량 위치·출고 승인·외관 확인 및 통행료·주차비 포함 조건 상담 1811-4294."],["daeri","경기도 시흥시 대야동","gyeonggi/siheung-si/daeya-dong","시흥 대야동대리운전 | 심야·새벽 출차","시흥 대야동 심야대리운전. 대야상업1·2 등 실제 주차 위치·출차 가능 시각·목적지와 기사 복귀 상담 1811-4294."],["taksong","경기도 시흥시 대야동","gyeonggi/siheung-si/daeya-dong","시흥 대야동 자동차탁송 | 법인차량 정기 이동","시흥 대야동 법인차량탁송. 차량별 주차 주소·반출 승인 부서·수령 일정과 회사 비용 증빙 상담 1811-4294."]]){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' exact reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Batch 36: ten source-reviewed Gyeonggi locality snippets on existing URLs.
  for(const [kind,region,slug,title,description] of [["daeri","경기도 오산시 수청동","gyeonggi/osan-si/sucheong-dong","오산 수청동대리운전 | 오산대역·외곽 귀가","오산 수청동 대리운전. 오산대역 환승주차장 등 실제 차량 위치·출차 준비 시각·외곽 목적지 및 기사 복귀 상담 1811-4294."],["taksong","경기도 오산시 수청동","gyeonggi/osan-si/sucheong-dong","오산 수청동 자동차탁송 | 주차 위치·예약 변경","오산 수청동 자동차탁송. 오산대역 등 변경된 주차 주소·차키 전달자·차량 인수 시각과 재견적 상담 1811-4294."],["daeri","경기도 구리시 교문동","gyeonggi/guri-si/gyomun-dong","구리 교문동대리운전 | 숙박·모임 후 귀가","구리 교문동 대리운전. 숙소 정문과 실제 주차 위치 구분·체크아웃·짐 적재 대기와 귀가 주소 상담 1811-4294."],["taksong","경기도 구리시 교문동","gyeonggi/guri-si/gyomun-dong","구리 교문동 자동차탁송 | 중고차 출고·인계","구리 교문동 중고차탁송. 실제 보관 장소·차량 인도 권한·출고 승인 및 구매자 인수 시간 상담 1811-4294."],["daeri","경기도 안성시 가사동","gyeonggi/anseong-si/gasa-dong","안성 가사동대리운전 | 종합터미널·귀가 예약","안성 가사동 대리운전. 안성종합터미널 등 실제 주차 구역·버스 도착과 탑승 가능 시각·목적지 상담 1811-4294."],["taksong","경기도 안성시 가사동","gyeonggi/anseong-si/gasa-dong","안성 가사동 자동차탁송 | 주말 차량 회수","안성 가사동 주말탁송. 터미널 등 실제 보관 주소·휴일 출차 가능 시각·차키 권한 및 수령 일정 상담 1811-4294."],["daeri","경기도 양주시 고암동","gyeonggi/yangju-si/goam-dong","양주 고암동대리운전 | 공영주차장·귀가 요금","양주 고암동 대리운전. 엄상마을 등 실제 주차시설·기사 합류 지점·경유 및 대기 조건과 예상요금 상담 1811-4294."],["taksong","경기도 양주시 고암동","gyeonggi/yangju-si/goam-dong","양주 고암동 자동차탁송 | 장거리 차량 인계","양주 고암동 장거리탁송. 실제 주차 주소·주행 가능 상태·차키 보관자·도착지 인계 일정과 통행료 상담 1811-4294."],["daeri","경기도 의왕시 고천동","gyeonggi/uiwang-si/gocheon-dong","의왕 고천동대리운전 | 법인 회식·차량별 정산","의왕 고천동 법인대리운전. 실제 주차시설·직원별 합류 시각·최종 하차지·회사 카드 승인 및 증빙 상담 1811-4294."],["taksong","경기도 의왕시 고천동","gyeonggi/uiwang-si/gocheon-dong","의왕 고천동 자동차탁송 | 렌터카 반납 예약","의왕 고천동 렌터카탁송. 실제 보관 장소·업체 회수 승인·계약상 반납 기한과 수령 담당자 일정 상담 1811-4294."]]){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' exact reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Batch 37: exact source-reviewed snippets across 8 additional locality pairs.
  for(const [kind,region,slug,title,description] of [["daeri","서울특별시 광진구 구의동","seoul/gwangjin-gu/guui-dong","광진 구의동대리운전 | 장거리·공영주차장","서울 광진구 구의동 장거리대리운전. 구의1동·3동 등 실제 주차 위치와 경유지·통행료·기사 복귀 상담 1811-4294."],["taksong","서울특별시 광진구 구의동","seoul/gwangjin-gu/guui-dong","광진 구의동 자동차탁송 | 정비센터 입고","서울 광진구 구의동 서비스센터탁송. 실제 차량 보관 주소·차키 전달·정비 예약번호 및 주행 가능 여부 상담 1811-4294."],["daeri","서울특별시 중랑구 묵동","seoul/jungrang-gu/muk-dong","중랑 묵동대리운전 | 화랑대역·외곽 귀가","서울 중랑구 묵동 대리운전. 화랑대역 주변 실제 주차 위치·출차 정산·외곽 하차 주소와 기사 복귀 상담 1811-4294."],["taksong","서울특별시 중랑구 묵동","seoul/jungrang-gu/muk-dong","중랑 묵동 자동차탁송 | 야간 차량 회수","서울 중랑구 묵동 야간탁송. 실제 차량 보관 주소·출차 가능 시각·열쇠 보관자와 도착지 출입 조건 상담 1811-4294."],["daeri","부산광역시 금정구 금사동","busan/geumjeong-gu/geumsa-dong","부산 금사동대리운전 | 주말 모임·귀가 예약","부산 금정구 금사동 주말대리운전. 실제 주차시설·모임 종료 시각·동승 인원·경유지와 출차 정산 상담 1811-4294."],["taksong","부산광역시 금정구 금사동","busan/geumjeong-gu/geumsa-dong","부산 금사동 화물차탁송 | 차고지·차량 제원","부산 금정구 금사동 화물차탁송. 실제 차고지·높이·길이·톤급·적재물 및 대형차 회차 공간 상담 1811-4294."],["daeri","부산광역시 동래구 명장동","busan/dongrae-gu/myeongjang-dong","부산 명장동대리운전 | 공영주차장·귀가 예약","부산 동래구 명장동 대리운전. 실제 주차 구역·출차 방법·고객 합류 지점과 목적지 및 경유 상담 1811-4294."],["taksong","부산광역시 동래구 명장동","busan/dongrae-gu/myeongjang-dong","부산 명장동 자동차탁송 | 공항·항만 인계","부산 동래구 명장동 공항·항만탁송. 실제 보관지·터미널 인계 구역·출입 허가 및 수령 일정 상담 1811-4294."],["daeri","경기도 과천시 별양동","gyeonggi/gwacheon-si/byeolyang-dong","과천 별양동대리운전 | 단체 행사·귀가 예약","과천 별양동 단체대리운전. 차량별 실제 주차시설·기계식 주차장 출차 절차·행사 종료 및 귀가 주소 상담 1811-4294."],["taksong","경기도 과천시 별양동","gyeonggi/gwacheon-si/byeolyang-dong","과천 별양동 화물차탁송 | 제원·진입 제한","과천 별양동 화물차탁송. 실제 차고지·차량 높이·길이·톤급·주차시설 허용 규격 및 적재물 상담 1811-4294."],["daeri","경기도 파주시 파주읍","gyeonggi/paju-si/paju-eup","파주읍대리운전 | 일일기사·왕복 일정","파주 파주읍 일일기사 대리운전. 봉암리·파주리 등 실제 출발지·방문 순서·대기와 복귀 일정 상담 1811-4294."],["taksong","경기도 파주시 파주읍","gyeonggi/paju-si/paju-eup","파주읍 자동차탁송 | 사고대차 반납 승인","파주 파주읍 사고대차탁송. 실제 차량 보관지·렌터카 업체 반납 승인·외관 확인과 차키 인계 상담 1811-4294."],["daeri","경기도 남양주시 퇴계원읍","gyeonggi/namyangju-si/toegyewon-eup","남양주 퇴계원읍대리운전 | 장거리·경유 예약","남양주 퇴계원읍 장거리대리운전. 실제 공영주차장·하차 주소·경유 순서·휴식 및 기사 복귀 상담 1811-4294."],["taksong","경기도 남양주시 퇴계원읍","gyeonggi/namyangju-si/toegyewon-eup","남양주 퇴계원읍 자동차탁송 | 정비센터 접수","남양주 퇴계원읍 서비스센터탁송. 차량 보관 장소·출차 승인·정비 예약 시각·열쇠 전달 및 주행 상태 상담 1811-4294."],["daeri","경기도 포천시 일동면","gyeonggi/pocheon-si/ildong-myeon","포천 일동면대리운전 | 심야·새벽 귀가","포천 일동면 심야대리운전. 기산리 일동장터 등 실제 주차 위치·야간 출차와 기사 접근·복귀 조건 상담 1811-4294."],["taksong","경기도 포천시 일동면","gyeonggi/pocheon-si/ildong-myeon","포천 일동면 자동차탁송 | 법인차량 이동","포천 일동면 법인차량탁송. 실제 차량 보관지·출고 권한·차키 담당자 및 수령 부서별 인계 일정 상담 1811-4294."]]){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' exact reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Batch 38: complete remaining 24 reviewed original locality snippets.
  for(const [kind,region,slug,title,description] of [["daeri","경기도 평택시 진위면","gyeonggi/pyeongtaek-si/jinwi-myeon","평택 진위면대리운전 | 단체 행사·차량별 귀가","평택 진위면 단체대리운전. 갈곶리 진위2산단 등 실제 주차 위치·차량별 합류 시각·하차지 및 정산 상담 1811-4294."],["taksong","경기도 평택시 진위면","gyeonggi/pyeongtaek-si/jinwi-myeon","평택 진위면 자동차탁송 | 중고차 출고·인수","평택 진위면 중고차탁송. 산업단지 또는 매매업체 실제 보관지·출고 승인·차키 및 구매자 인수 일정 상담 1811-4294."],["daeri","경기도 시흥시 월곶동","gyeonggi/siheung-si/wolgot-dong","시흥 월곶동대리운전 | 외곽·심야 귀가","시흥 월곶동 대리운전. 실제 노상 주차 구역·안전한 합류 장소·외곽 하차지 및 기사 복귀 조건 상담 1811-4294."],["taksong","경기도 시흥시 월곶동","gyeonggi/siheung-si/wolgot-dong","시흥 월곶동 자동차탁송 | 야간 차량 회수","시흥 월곶동 야간탁송. 실제 주차 구역·건물번호·차키 전달자·출차 제한과 도착지 진입 시간 상담 1811-4294."],["daeri","경기도 양평군 양평읍","gyeonggi/yangpyeong-gun/yangpyeong-eup","양평읍대리운전 | 양평시장·주말 귀가","양평읍 주말대리운전. 양근리 시장 공영주차장과 타워식 주차장 구분·출차 정산·하차지 및 복귀 상담 1811-4294."],["taksong","경기도 양평군 양평읍","gyeonggi/yangpyeong-gun/yangpyeong-eup","양평읍 화물차탁송 | 차고지·톤급 확인","양평읍 화물차탁송. 실제 차고지·차체 높이·길이·톤급·적재물 및 대형차 진입과 회차 조건 상담 1811-4294."],["daeri","경기도 연천군 전곡읍","gyeonggi/yeoncheon-gun/jeongok-eup","연천 전곡읍대리운전 | 골프장·단체 귀가","연천 전곡읍 골프대리운전. 골프장 또는 전곡읍 모임 장소 구분·차량별 종료 시각·하차지·왕복 대기 상담 1811-4294."],["taksong","경기도 연천군 전곡읍","gyeonggi/yeoncheon-gun/jeongok-eup","연천 전곡읍 자동차탁송 | 공항·터미널 인계","연천 전곡읍 공항탁송. 전곡리·은대리 등 실제 보관지·이용 공항·항공편 및 차량 수령 일정 상담 1811-4294."],["daeri","경기도 용인시 처인구 양지읍","gyeonggi/yongin-si/cheoin-gu/yangji-eup","용인 양지읍대리운전 | 주차장·출차 예약","용인 처인구 양지읍 대리운전. 실제 차량 주소·건물 출입 허용 여부·합류 장소·경유 및 기사 복귀 상담 1811-4294."],["taksong","경기도 용인시 처인구 양지읍","gyeonggi/yongin-si/cheoin-gu/yangji-eup","용인 양지읍 자동차탁송 | 정비 완료·출고","용인 처인구 양지읍 서비스센터탁송. 실제 정비업체 주소·출고 승인·주행 상태·차키 전달 및 수령 일정 상담 1811-4294."],["daeri","경기도 가평군 북면","gyeonggi/gapyeong-gun/buk-myeon","가평 북면대리운전 | 기업 출장·외곽 귀가","가평 북면 기업대리운전. 도대리·적목리 등 실제 차량 위치·업무 종료 시각·외곽 기사 접근과 정산 상담 1811-4294."],["taksong","경기도 가평군 북면","gyeonggi/gapyeong-gun/buk-myeon","가평 북면 자동차탁송 | 기업 렌터카 회수","가평 북면 렌터카탁송. 도대리·적목리 등 실제 보관지·이동 승인·반납 기한 및 외곽 기사 복귀 상담 1811-4294."],["daeri","경기도 김포시 대곶면","gyeonggi/gimpo-si/daegot-myeon","김포 대곶면대리운전 | 예약 변경·합류","김포 대곶면 대리운전. 율생리 등 변경된 차량 주소·출발 시각·고객 합류 지점 및 경유 재견적 상담 1811-4294."],["taksong","경기도 김포시 대곶면","gyeonggi/gimpo-si/daegot-myeon","김포 대곶면 자동차탁송 | 차량 인수·견적","김포 대곶면 자동차탁송. 율생리 공영주차장 또는 실제 차고지·운행 상태·인수 시각과 비용 조건 상담 1811-4294."],["daeri","경기도 과천시 갈현동","gyeonggi/gwacheon-si/galhyeon-dong","과천 갈현동대리운전 | 법인카드·업무 귀가","과천 갈현동 법인카드 대리운전. 찬우물 주차시설 등 실제 차량 위치·회사 승인·경유지 및 결제 증빙 상담 1811-4294."],["taksong","경기도 과천시 갈현동","gyeonggi/gwacheon-si/galhyeon-dong","과천 갈현동 자동차탁송 | 개인 중고차 인계","과천 갈현동 중고차탁송. 판매자 실제 차량 위치·소유자 이동 승인·주행 상태·구매자 수령 주소 상담 1811-4294."],["daeri","경기도 고양시 덕양구 향동동","gyeonggi/goyang-si/deokyang-gu/hyangdong-dong","고양 향동동대리운전 | 법인카드·업무 정산","고양 덕양구 향동동 법인카드 대리운전. 실제 주차 위치·업무 종료·회사 카드 승인 및 영수증 상담 1811-4294."],["taksong","경기도 고양시 덕양구 향동동","gyeonggi/goyang-si/deokyang-gu/hyangdong-dong","고양 향동동 자동차탁송 | 렌터카 반납","고양 덕양구 향동동 렌터카탁송. 실제 보관지·계약상 반납 장소·업체 승인·검수 가능 시간 상담 1811-4294."],["daeri","부산광역시 동래구 복천동","busan/dongrae-gu/bokcheon-dong","부산 복천동대리운전 | 골프 단체·귀가","부산 동래구 복천동 골프대리운전. 실제 골프장 또는 모임 주차 위치·라운드 종료·차량별 귀가 방향 상담 1811-4294."],["taksong","부산광역시 동래구 복천동","busan/dongrae-gu/bokcheon-dong","부산 복천동 자동차탁송 | 공항·항공편 일정","부산 동래구 복천동 공항탁송. 실제 차량 보관지·공항 인계 구역·항공편 시간과 수령 담당자 상담 1811-4294."],["daeri","부산광역시 사상구 삼락동","busan/sasang-gu/samrak-dong","부산 삼락동대리운전 | 야간·장거리 귀가","부산 사상구 삼락동 장거리대리운전. 삼락재첩거리 등 실제 차량 위치·경유 순서·새벽 기사 복귀 상담 1811-4294."],["taksong","부산광역시 사상구 삼락동","busan/sasang-gu/samrak-dong","부산 삼락동 자동차탁송 | 검사소 예약·인계","부산 사상구 삼락동 검사소탁송. 실제 보관지·검사기관 주소·예약 시각·접수 서류와 차량 회수 상담 1811-4294."],["daeri","대구광역시 동구 불로동","daegu/dong-gu/bulro-dong","대구 불로동대리운전 | 전통시장·예상요금","대구 동구 불로동 대리운전. 불로전통시장 등 실제 주차시설·합류 장소·목적지·경유 및 예상요금 상담 1811-4294."],["taksong","대구광역시 동구 불로동","daegu/dong-gu/bulro-dong","대구 불로동 자동차탁송 | 주말 출고·인계","대구 동구 불로동 주말탁송. 실제 차량 주소·업체 휴일 영업·반출 승인·차키 인계와 수령 일정 상담 1811-4294."]]){
   const route='/'+kind+'/'+slug+'/';
   assert.ok(owners[route],region+' existing sitemap owner');
   assert.ok(!titles.has(title)&&!descriptions.has(description)&&description.length<=80);
   titles.add(title);descriptions.add(description);
   const page=await fetch(base+route,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,route);
   const source=await page.text();
   assert.equal(source.match(/<title>([^<]+)<\/title>/)?.[1],title+' | 전국대리운전',route+' exact reviewed title');
   assert.ok(source.includes('content="'+description+'"'),route+' reviewed description');
   assert.ok(source.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),route+' canonical preserved');
   assert.ok(!/noindex/i.test(page.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(source),route+' existing index eligibility preserved');
  }
  // Reviewed municipal descendant links: real SSR for both services and 읍·면·동.
  for(const slug of ["incheon/gyeyang-gu/gyulhyeon-dong","gyeonggi/goyang-si/ilsandong-gu/madu-dong","gyeonggi/yongin-si/giheung-gu/sanggal-dong","gyeonggi/uiwang-si/cheonggye-dong","gyeonggi/gunpo-si/bugok-dong","gyeonggi/namyangju-si/wabu-eup","gyeonggi/pocheon-si/sinbuk-myeon","daegu/dalseong-gun/habin-myeon","incheon/ganghwa-gun/seonwon-myeon","seoul/jungrang-gu/myeonmok-dong"])for(const kind of ['daeri','taksong']){
   const target='/'+kind+'/'+slug+'/',parent='/'+kind+'/'+slug.split('/').slice(0,-1).join('/')+'/';
   assert.ok(owners[parent]&&owners[target],target+' pre-existing sitemap ownership');
   const response=await fetch(base+parent,{signal:AbortSignal.timeout(24000)});
   assert.equal(response.status,200,parent);
   const source=await response.text();
   const section=source.match(/<section id="municipal-focus-discovery-20261128">([\s\S]*?)<\/section>/)?.[1]||'';
   const links=[...section.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
   assert.equal(links.filter(url=>url===target).length,1,target+' single direct parent link');
   assert.equal(new Set(links).size,links.length,parent+' no duplicate links');
   for(const url of links)assert.ok(url.startsWith(parent)&&owners[url],parent+' exact canonical descendant '+url);
  }
  // Batch 28: province pages provide direct HTML links to owned reviewed municipal hubs.
  const provinceMunicipalRows=["incheon/gyeyang-gu","gyeonggi/goyang-si/ilsandong-gu","gyeonggi/yongin-si/giheung-gu","gyeonggi/uiwang-si","gyeonggi/gunpo-si","gyeonggi/namyangju-si","gyeonggi/pocheon-si","daegu/dalseong-gun","incheon/ganghwa-gun","seoul/jungrang-gu"];
  for(const kind of ['daeri','taksong'])for(const province of new Set(provinceMunicipalRows.map(s=>s.split('/')[0]))){
   const parent='/'+kind+'/'+province+'/';
   const response=await fetch(base+parent,{signal:AbortSignal.timeout(24000)});
   assert.equal(response.status,200,parent);
   const source=await response.text();
   const section=source.match(/<section id="reviewed-province-municipal-discovery-20261129">([\s\S]*?)<\/section>/)?.[1]||'';
   const links=[...section.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
   assert.equal(new Set(links).size,links.length,parent+' no duplicate municipal links');
   for(const url of links)assert.ok(url.startsWith(parent)&&url!==parent&&owners[url],parent+' exact owned municipal path');
   for(const slug of provinceMunicipalRows.filter(s=>s.startsWith(province+'/')))assert.equal(links.filter(url=>url==='/'+kind+'/'+slug+'/').length,1,parent+' reviewed municipal route '+slug);
  }
 }finally{child.kill('SIGTERM');}
});

test('Overnight canonical search intent, nationwide reciprocal links and concise head',()=>{
 const night=read('special/24-hour-service/index.html');
 const regionBlock=night.match(/<section id="overnight-national-regions-20261129">([\s\S]*?)<\/section>/)?.[1]||'';
 for(const c of ["seoul","busan","daegu","incheon","gwangju","daejeon","ulsan","sejong","gyeonggi","gangwon","chungbuk","chungnam","jeonbuk","jeonnam","gyeongbuk","gyeongnam","jeju"])for(const kind of ['daeri','taksong'])assert.ok(regionBlock.includes('href="/'+kind+'/'+c+'/"'),kind+'/'+c);
 const nightDesc=night.match(/<meta name="description" content="([^"]+)"/)?.[1];
 assert.ok(nightDesc&&[...nightDesc].length<=80);
 assert.ok(night.includes('<meta property="og:description" content="'+nightDesc+'">'));
 assert.ok(html.includes('id="overnight-long-distance-daeri-20261129"'));
 assert.ok(server.includes('overnightDiscovery('));
 assert.ok(read('lib/service-keyword-entry.js').includes('24시간대리운전 · 24시대리'));
});

test('Regional overnight aliases reuse authoritative region URLs and prefill regional quotes',()=>{
 const {createNationwideLocalityExplorer}=require('../lib/nationwide-locality-explorer');
 const regions=[["서울특별시","seoul"],["부산광역시","busan"],["대구광역시","daegu"],["인천광역시","incheon"],["광주광역시","gwangju"],["대전광역시","daejeon"],["울산광역시","ulsan"],["세종특별자치시","sejong"],["경기도","gyeonggi"],["강원특별자치도","gangwon"],["충청북도","chungbuk"],["충청남도","chungnam"],["전북특별자치도","jeonbuk"],["전라남도","jeonnam"],["경상북도","gyeongbuk"],["경상남도","gyeongnam"],["제주특별자치도","jeju"]].map(([name,slug])=>({name,full_name:name,slug,level:'시도'}));
 regions.push({name:'강남구',full_name:'서울특별시 강남구',slug:'seoul/gangnam-gu',level:'구'},{name:'중구',full_name:'서울특별시 중구',slug:'seoul/jung-gu',level:'구'},{name:'중구',full_name:'부산광역시 중구',slug:'busan/jung-gu',level:'구'});
 const x=createNationwideLocalityExplorer({regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
 for(const r of regions){
  for(const [term,kind] of [["새벽장거리대리운전","daeri"],["심야장거리대리운전","daeri"],["야간장거리대리운전","daeri"],["24시장거리대리운전","daeri"],["24시간장거리대리운전","daeri"],["새벽장거리대리","daeri"],["장거리새벽대리운전","daeri"],["24시간대리운전","daeri"],["24시대리운전","daeri"],["24시간대리","daeri"],["24시대리","daeri"],["24시긴대리","daeri"],["24시긴대리운전","daeri"],["새벽대리운전","daeri"],["새벽대리","daeri"],["심야대리운전","daeri"],["야간대리운전","daeri"],["24시탁송","taksong"],["24시간탁송","taksong"],["새벽탁송","taksong"],["심야탁송","taksong"],["야간탁송","taksong"],["24시자동차탁송","taksong"],["24시간자동차탁송","taksong"],["새벽자동차탁송","taksong"],["새벽장거리탁송","taksong"],["심야장거리탁송","taksong"],["야간장거리탁송","taksong"]]){
   const hit=x.resolve(r.full_name+term);assert.equal(hit?.url,'/'+kind+'/'+r.slug+'/',r.full_name+term);
   const quote=x.resolve(r.full_name+term+'요금');assert.equal(quote?.url,'/fare/?service='+kind+'&from='+encodeURIComponent(r.full_name));
  }
  for(const kind of ['daeri','taksong'])assert.ok(x.localServiceMenu(r,kind).includes('id="local-overnight-service-20261129"'));
 }
 assert.equal(x.resolve('중구새벽장거리대리운전'),null);
 assert.equal(x.resolve('존재하지않는시24시간탁송'),null);
 assert.equal(x.resolve('24시탁송'),null);
 assert.equal(x.suggestions('서울강남구24시간대리운전')[0]?.service_url,'/daeri/seoul/gangnam-gu/');
});

test('Daytime and commuting queries reuse legal locality pages, retain original evidence and separate single trips from daily hire',()=>{
 const {createNationwideLocalityExplorer}=require('../lib/nationwide-locality-explorer');
 const regions=[["서울특별시","seoul"],["부산광역시","busan"],["대구광역시","daegu"],["인천광역시","incheon"],["광주광역시","gwangju"],["대전광역시","daejeon"],["울산광역시","ulsan"],["세종특별자치시","sejong"],["경기도","gyeonggi"],["강원특별자치도","gangwon"],["충청북도","chungbuk"],["충청남도","chungnam"],["전북특별자치도","jeonbuk"],["전라남도","jeonnam"],["경상북도","gyeongbuk"],["경상남도","gyeongnam"],["제주특별자치도","jeju"]].map(([name,slug])=>({name,full_name:name,slug,level:'시도'}));
 regions.push({name:'중구',full_name:'서울특별시 중구',slug:'seoul/jung-gu',level:'구'},{name:'중구',full_name:'부산광역시 중구',slug:'busan/jung-gu',level:'구'});
 const x=createNationwideLocalityExplorer({regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
 for(const r of regions){for(const term of ["출퇴근대리운전","출근대리운전","퇴근대리운전","출퇴근대리","출근대리","퇴근대리","정기출퇴근대리운전","낮대리운전","낮대리","주간대리운전","주간대리","낮시간대리운전","오전대리운전","오후대리운전","평일낮대리운전","낮장거리대리운전","주간장거리대리운전","출퇴근일일기사"]){
  assert.equal(x.resolve(r.full_name+term)?.url,'/daeri/'+r.slug+'/');assert.equal(x.resolve(r.full_name+term+'요금')?.url,'/fare/?service=daeri&from='+encodeURIComponent(r.full_name));
 }assert.ok(x.localServiceMenu(r,'daeri').includes('id="local-daytime-commute-20261129"'));assert.ok(!x.localServiceMenu(r,'taksong').includes('id="local-daytime-commute-20261129"'));}
 assert.equal(x.resolve('중구출퇴근대리운전'),null);assert.equal(x.resolve('존재하지않는시낮대리운전'),null);
 const daily=read('service/daily-driver/index.html');const block=daily.split('id="daytime-commute-guide-20261129"')[1].split('</section>')[0];
 for(const c of ["seoul","busan","daegu","incheon","gwangju","daejeon","ulsan","sejong","gyeonggi","gangwon","chungbuk","chungnam","jeonbuk","jeonnam","gyeongbuk","gyeongnam","jeju"])assert.ok(block.includes('href="/daeri/'+c+'/"'));
 for(const marker of ['224451280349','25만원','id="nationwide-executive-driver-booking-20261124"','id="daily-driver-keyword-focus"'])assert.ok(daily.includes(marker));
 const meta=daily.match(/<meta name="description" content="([^"]+)"/)?.[1];assert.ok(meta&&[...meta].length<=80);
 assert.ok(block.includes('편도')&&block.includes('일일기사')&&block.includes('별도 상담'));
});

test('Reviewed daytime locality titles are unique and existing source-backed sitemap owners remain unchanged',()=>{
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 const entries=[["서울특별시 강북구 우이동","seoul/gangbuk-gu/ui-dong","강북 우이동대리운전 | 출퇴근·업무차량 예약","서울 강북구 우이동 출퇴근대리운전. 업무차량 주차 위치·사용 승인·희망 도착 시각과 편도 예상요금 상담 1811-4294.","회사 차량은 운전 권한과 이용 승인부터 확인하고, 교통광장 주차시설 또는 사내 주차장 등 실제 차량 소재지에서 출발할 시간을 정하세요."],["경기도 군포시 금정동","gyeonggi/gunpo-si/geumjeong-dong","군포 금정동대리운전 | 낮 출장·퇴근 예약","군포 금정동 낮대리운전·퇴근대리운전. 출장지와 차량 보관 위치·합류 시간·회사 정산 조건 상담 1811-4294.","출장을 마친 업무 장소와 차량 보관 장소가 다르면 합류 지점을 먼저 정하세요. 편도 귀가와 출장 중 대기 일정은 각각 견적을 받는 편이 좋습니다."],["서울특별시 중랑구 면목동","seoul/jungrang-gu/myeonmok-dong","중랑 면목동대리운전 | 업무 귀가·출퇴근 예약","서울 중랑구 면목동 출퇴근대리운전. 주차 위치·업무 종료 시각·법인카드 승인 및 현재 예상요금 상담 1811-4294.","업무 귀가용 법인카드 이용 시 결제 승인을 먼저 확인하고, 고객 대기 장소와 차량 주차 장소가 다르면 기사 합류 위치를 따로 알려주세요."],["대구광역시 달성군 하빈면","daegu/dalseong-gun/habin-myeon","달성 하빈면대리운전 | 낮 장거리·출장 귀가","대구 달성군 하빈면 낮 장거리대리운전. 실제 리·도로명주소, 출장 종료 시각과 기사 접근·복귀 조건 상담 1811-4294.","현내리와 하산리 등 면 안의 서로 다른 출발지를 구분하여 도로명주소를 전달하세요. 낮 출장 후 시외 귀가는 희망 출발 시각과 기사 복귀 조건을 함께 확인합니다."],["인천광역시 남동구 남촌동","incheon/namdong-gu/namchon-dong","인천 남촌동대리운전 | 출퇴근·낮 업무 예약","인천 남동구 남촌동 출퇴근대리운전·낮대리운전. 업무시설 출입구와 차량 주차 구역·합류 시각 상담 1811-4294.","회사 출입구와 차량 보관 구역이 다른 경우 실제 주차 구역에서 기사와 만날 방법을 정하세요. 반복 출퇴근 요청은 요일별 희망 시간부터 협의합니다."],["광주광역시 서구 광천동","gwangju/seo-gu/gwangcheon-dong","광주 광천동대리운전 | 임직원 출퇴근·낮 예약","광주 서구 광천동 출퇴근대리운전. 임직원별 출발 시각·차량 위치·정산 및 현재 예상요금 상담 1811-4294.","여러 임직원 차량을 요청하는 경우 담당자가 차량별 실제 주차 위치와 출발 희망 시각 및 도착지를 따로 정리하세요. 일괄 요청도 배차 확정을 뜻하지 않습니다."]];
 const seenTitles=new Set(),seenDescriptions=new Set();
 for(const [region,slug,title,description,context] of entries){
  assert.ok(owners['/daeri/'+slug+'/'],region+' existing sitemap owner');assert.ok(title.length<65&&description.length<=80);assert.ok(!seenTitles.has(title)&&!seenDescriptions.has(description));seenTitles.add(title);seenDescriptions.add(description);assert.ok(context.length>55);
  assert.ok(server.includes(JSON.stringify('daeri|'+region)));
 }
 assert.ok(server.includes('focus50Info?.localEvidenceReviewed?reviewedLocalSearchMeta.get'));
});


test('149 competitive distance and fare comparison uses only published source rides and exact directional quote links',()=>{
 const selected={"taksong":["193af2e40b8a462f","e917654b4d405f05","2b0892c7bc755d18","5336102b7cf7d713","5dcda9619c089f26","f5ad077067378770","59687012bae04558","701b04e772320224","d77c39e3c8db52db","de258b0fe199b05b","09d6b11b8b0dfd04","6541fc9545d57a7a","96477c64e57815e0"],"daeri":["9f6a6fabb533589c","6225eeb07a965904","8d8cbd67a78a1365"]};
 const {identifier,loadPublishedCases}=require('../lib/published-case-feed');
 const queue=JSON.parse(read('data/verified-ride-publication-queue.json'));
 const published=new Map(loadPublishedCases(root).map(x=>[x.id,x]));
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 for(const kind of ['taksong','daeri']){
  const page=read('service/long-distance-'+kind+'/index.html');
  const section=page.match(/<section id="long-distance-evidence-149"[^>]*>[\s\S]*?<\/section>/)?.[0]||'';
  assert.ok(page.indexOf(section)>page.indexOf('<main>'));
  const rows=[...section.matchAll(/<tr data-evidence-case="([a-f0-9]{16})">([\s\S]*?)<\/tr>/g)];
  assert.deepEqual(rows.map(x=>x[1]),selected[kind]);
  let totalKm=0,totalFare=0,lastDate='9999-99-99';const routes=new Set();
  for(const [,id,body] of rows){
   const r=queue.find(x=>identifier(x)===id&&x.service===kind&&x.verified===true&&x.status==='completed');
   assert.ok(r&&r.recordedDistanceKm>=100,id);assert.equal(published.get(id)?.service,kind);
   assert.equal(owners['/reviews/verified/'+id+'/'],'/sitemap-published.xml');
   assert.ok(r.date<=lastDate);lastDate=r.date;
   const route=r.departure+'|'+r.destination;assert.ok(!routes.has(route));routes.add(route);
   for(const field of [r.date,r.departure,r.destination,r.fare,String(r.recordedDistanceKm)+'km'])assert.ok(body.includes(field),id+' '+field);
   assert.ok(body.includes('href="/reviews/verified/'+id+'/"'));
   assert.ok(body.includes(r.conditions?.includes('통행료 포함')?'통행료 포함</small>':'통행료 포함 여부 미기재'));
   const links=[...body.matchAll(/href="(\/fare\/\?[^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),'https://jeongukdaeri.kr'));
   assert.equal(links.length,2);
   for(const [i,[from,to]] of [[r.departure,r.destination],[r.destination,r.departure]].entries()){
    assert.equal(links[i].searchParams.get('service'),kind);assert.equal(links[i].searchParams.get('from'),from);assert.equal(links[i].searchParams.get('to'),to);
   }
   totalKm+=r.recordedDistanceKm;totalFare+=Number(r.fare.replace(/[^0-9]/g,''));
  }
  assert.ok(section.includes('표본 '+rows.length+'건 · 평균 기록거리 '+(totalKm/rows.length).toFixed(1)+'km · 평균 당시 요금 '+Math.round(totalFare/rows.length).toLocaleString('en-US')+'원'));
  assert.ok(section.includes('전국 전체 평균이나 현재 확정요금이 아닙니다'));
  assert.ok(section.includes('반대 방향 조회는 별도 예상 견적'));
  assert.ok(page.includes('id="national-long-distance-records"'));
  assert.equal((page.match(/rel="canonical"/g)||[]).length,1);
 }
 const home=read('index.html');const nav=home.match(/<nav id="homepage-long-distance-compare-149"[^>]*>[\s\S]*?<\/nav>/)?.[0]||'';
 assert.ok(home.indexOf(nav)>home.indexOf('id="homepage-fare-form"'));
 for(const kind of ['taksong','daeri'])assert.ok(nav.includes('href="/service/long-distance-'+kind+'/#long-distance-evidence-149"'));
 assert.ok(home.includes('id="keyword-service-navigation-20261106"'));
});


test('150 southeast service evidence preserves verified source facts and existing specialty destinations',()=>{
 const selected={"taksong":["96477c64e57815e0","6541fc9545d57a7a","85a6adbba7a9f85e","a2a7e7fafde2f354","57e5dd2c00fb946a","9f38e3b618b768dc","6c92e219b9634855"],"daeri":["ec74a1e2713859f9","b1fd02ada77c49f1","293a95450dcb18e6","6225eeb07a965904","d09f9ce6526e3f85","df8a51b8d91f2c0a"]};
 const {identifier,loadPublishedCases}=require('../lib/published-case-feed');
 const records=[...JSON.parse(read('data/verified-ride-publication-queue.json')),...JSON.parse(read('data/public-reviewed-rides-202610.json'))];
 const published=new Map(loadPublishedCases(root).map(x=>[x.id,x]));
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 for(const kind of ['taksong','daeri']){
  const page=read('service/long-distance-'+kind+'/index.html');
  const block=page.match(/<section id="southeast-route-evidence-150"[^>]*>[\s\S]*?<\/section>/)?.[0]||'';
  const rows=[...block.matchAll(/<article data-southeast-case="([a-f0-9]{16})"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.deepEqual(rows.map(x=>x[1]),selected[kind]);
  assert.ok(block.includes('반대 방향은 별도 예상 견적이며 해당 방향 완료사례가 아닙니다'));
  for(const [,id,body] of rows){
   const r=records.find(x=>identifier(x)===id&&x.service===kind&&x.verified===true&&x.status==='completed');
   assert.ok(r,id);assert.equal(published.get(id)?.service,kind);assert.equal(owners['/reviews/verified/'+id+'/'],'/sitemap-published.xml');
   assert.match(r.departure+' '+r.destination,/부산|울산|경상남도|해운대/);
   for(const v of [r.date,r.departure,r.destination,r.fare,Number.isFinite(r.recordedDistanceKm)?String(r.recordedDistanceKm)+'km':'기록거리 미기재'])assert.ok(body.includes(v),id+' '+v);
   assert.ok(body.includes(r.conditions?.includes('통행료 포함')?'통행료 포함</small>':'통행료 포함 여부 미기재'));
   const links=[...body.matchAll(/href="(\/fare\/\?[^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),'https://jeongukdaeri.kr'));
   assert.equal(links.length,2);for(const [i,[from,to]] of [[r.departure,r.destination],[r.destination,r.departure]].entries()){
    assert.equal(links[i].searchParams.get('service'),kind);assert.equal(links[i].searchParams.get('from'),from);assert.equal(links[i].searchParams.get('to'),to);
   }
  }
  for(const url of {"taksong":[["부산","/taksong/busan/"],["해운대","/taksong/busan/haeundae-gu/"],["기장","/taksong/busan/gijang-gun/"],["울산","/taksong/ulsan/"],["경남","/taksong/gyeongnam/"],["창원","/taksong/gyeongnam/changwon-si/"],["진주","/taksong/gyeongnam/jinju-si/"]],"daeri":[["부산","/daeri/busan/"],["해운대","/daeri/busan/haeundae-gu/"],["기장","/daeri/busan/gijang-gun/"],["울산","/daeri/ulsan/"],["경남","/daeri/gyeongnam/"],["창원","/daeri/gyeongnam/changwon-si/"],["진주","/daeri/gyeongnam/jinju-si/"]]}[kind].map(x=>x[1])){assert.ok(owners[url]);assert.ok(block.includes('href="'+url+'"'));}
  assert.ok(page.includes('id="long-distance-evidence-149"'));
 }
 const home=read('index.html');const card=home.match(/<article id="specialty-service-directory-150"[^>]*>[\s\S]*?<\/article>/)?.[0]||'';
 for(const url of ["/service/heavy-truck-taksong/","/taksong/types/","/service/taksong-purpose/","/설악산탁송/","/지리산탁송/","/route-taksong/centers/","/special/national-cycling-tour/"]){assert.ok(owners[url]);assert.ok(card.includes('href="'+url+'"'));}
 for(const kind of ['daeri','taksong'])assert.ok(card.includes('href="/service/long-distance-'+kind+'/#southeast-route-evidence-150"'));
 assert.ok(home.includes('id="homepage-fare-form"')&&home.includes('id="homepage-long-distance-compare-149"'));
});


test('151 specialty booking answers retain original canonical service ownership and source guides',()=>{
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 const specs=[{"path":"service/heavy-truck-taksong/index.html","id":"truck-quote-decision-151","links":["/blog/guides/cargo-truck-road-delivery/","/service/taksong-purpose/#service-center-checklist","/service/long-distance-taksong/#long-distance-evidence-149"]},{"path":"service/taksong-purpose/index.html","id":"service-center-decision-151","links":["/blog/guides/service-center-car-transfer/","/service/heavy-truck-taksong/","/taksong/types/"]},{"path":"blog/guides/cargo-truck-road-delivery/index.html","id":"truck-booking-links-151","links":["/service/heavy-truck-taksong/#truck-booking-first-20261126","/service/heavy-truck-taksong/#special-truck-tonnage-20261126"]},{"path":"blog/guides/service-center-car-transfer/index.html","id":"service-center-booking-links-151","links":["/service/taksong-purpose/#service-center-checklist","/fare/?service=taksong"]},{"path":"설악산탁송/index.html","id":"seoraksan-handover-guide-151","links":["/blog/guides/seoraksan-handover/"]},{"path":"지리산탁송/index.html","id":"jirisan-handover-guide-151","links":["/blog/guides/jirisan-hiking-return/"]},{"path":"special/national-cycling-tour/index.html","id":"cycling-handover-guide-151","links":["/route-taksong/centers/","/blog/guides/bicycle-certification-pickup/"]}];
 for(const spec of specs){
  const page=read(spec.path);const route='/'+spec.path.replace(/index\.html$/,'');
  assert.ok(owners[route],route);assert.equal((page.match(/rel="canonical"/g)||[]).length,1);
  assert.equal(page.split('id="'+spec.id+'"').length,2,spec.id);
  for(const href of spec.links){const target=href.split(/[?#]/)[0];assert.ok(owners[target]||target==='/fare/',target);assert.ok(page.includes('href="'+href+'"'),href);}
 }
 const heavy=read('service/heavy-truck-taksong/index.html');for(const term of ['66종','42개 톤급','truck-booking-first-20261126','truck-quote-decision-151'])assert.ok(heavy.includes(term));
 const center=read('service/taksong-purpose/index.html');for(const term of ['현대 블루핸즈','기아 오토큐','벤츠·BMW·아우디','상용차·특장차','별도 문의'])assert.ok(center.includes(term));
 for(const path of ['설악산탁송/index.html','지리산탁송/index.html'])assert.ok(read(path).includes('id="mountain-route-fare-table-202611"'));
 assert.ok(read('special/national-cycling-tour/index.html').includes('id="national-grand-cross-bidirectional-20261124"'));
});
