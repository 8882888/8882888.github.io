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
