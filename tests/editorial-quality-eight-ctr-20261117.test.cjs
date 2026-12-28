'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
const load=p=>JSON.parse(fs.readFileSync(path.join(ROOT,p),'utf8'));
const sources=[
 {file:'data/naver-regional-focus-50.json',ids:[37]},
 {file:'data/naver-regional-focus-fifth-daeri-50.json',ids:[283,284]},
 {file:'data/naver-regional-focus-sixth-100.json',ids:[320,321,322,370,371]}
];
const rows=sources.flatMap(({file,ids})=>{
 const list=load(file).priority;
 return ids.map(id=>{const row=list.find(x=>x.id===id);assert(row,'missing '+file+'#'+id);return {...row,file};});
});
const reviewed=new Map(load('data/priority-regions.json').pages.map(x=>[x.kind+'|'+x.region,x]));
const oldNaver=load('data/naver-search-baseline-20261105.json');
const PREFIX='https://jeongukdaeri.kr',PORT=39877,LOCAL='http://127.0.0.1:'+PORT;
const problem=/100%\s*(?:보장|배차)|즉시\s*배차\s*보장|상시\s*상주|무조건\s*배차|공식\s*제휴|배차완료|운행완료/;

test('eight remaining reviewed editorial guides add real local decision information without new URLs',()=>{
 assert.equal(rows.length,8);
 assert.equal(new Set(rows.map(x=>x.kind+'|'+x.region)).size,8);
 assert.equal(new Set(rows.map(x=>x.keyword)).size,8);
 assert.equal(new Set(rows.map(x=>x.pickup)).size,8);
 assert.equal(new Set(rows.map(x=>x.handover)).size,8);
 for(const row of rows){
  assert(reviewed.has(row.kind+'|'+row.region),'no unreviewed source on '+row.keyword);
  assert(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75,row.keyword+' is distinct and substantive');
  assert([row.topic,row.pickup,row.handover].join(' ').includes(row.region.split(' ').at(-1)),row.keyword+' identifies legal region');
  assert.match(row.related,/^\/(?:service|business|route-taksong)\/[a-z0-9/-]*$/,'actual service guide');
  assert(!problem.test(row.topic+' '+row.pickup+' '+row.handover),row.keyword+' no fake completion, affiliation or dispatch');
  assert(row.pickup!==row.handover);
 }
});
test('dated owner Naver traffic baseline identifies actual page optimization targets, not gains',()=>{
 assert.equal(oldNaver.last_updated,'2026-11-05');
 const stats=new Map(oldNaver.pages.map(([url,clicks,impressions])=>[url,{clicks,impressions}]));
 assert.deepEqual(stats.get('/daeri/gangwon/gangreung-si/'),{clicks:0,impressions:615});
 assert.deepEqual(stats.get('/taksong/gangwon/gangreung-si/'),{clicks:1,impressions:229});
 assert(oldNaver.limitations?.some(t=>t.includes('직접 클릭')),'exclude self-check clicks from business outcomes');
});
test('eight reviewed service pages expose exact source information to crawlers, and Gangneung CTR metadata is useful',async()=>{
 const child=spawn(process.execPath,['server.js'],{cwd:ROOT,env:{...process.env,PORT:String(PORT),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:'ignore'});
 try{
  let ready=false;
  for(let i=0;i<120;i++){
   if(child.exitCode!==null)throw Error('local server exited: '+child.exitCode);
   try{if((await fetch(LOCAL+'/health',{signal:AbortSignal.timeout(1500)})).ok){ready=true;break;}}catch{}
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  assert(ready,'local source SSR started');
  const paths=new Set();
  for(const row of rows){
   const lookup=await fetch(LOCAL+'/?q='+encodeURIComponent(row.keyword),{redirect:'manual',signal:AbortSignal.timeout(15000)});
   assert.equal(lookup.status,302,row.keyword+' must resolve to a canonical service page');
   const dest=decodeURI(lookup.headers.get('location')||'');
   assert(dest.startsWith('/'),row.keyword+' must remain internal');
   paths.add(dest);
   const response=await fetch(LOCAL+dest,{signal:AbortSignal.timeout(30000)});
   assert.equal(response.status,200,row.keyword+' real HTTP 200');
   assert(!/noindex/i.test(response.headers.get('x-robots-tag')||''),row.keyword+' is not noindex');
   const html=await response.text();
   const curated=html.indexOf('id="priority-region-guide"');
   const focused=html.indexOf('id="naver-focus50-local-guide"');
   const checklist=html.indexOf('id="priority-locality-customer-checklist-20261105"');
   assert(curated>0&&focused>curated&&checklist>focused,row.keyword+' reviewed evidence must lead generic checklists');
   assert.equal(html.split('id="priority-region-guide"').length-1,1,row.keyword+' one curated local section');
   assert.equal(html.split('id="naver-focus50-local-guide"').length-1,1,row.keyword+' one original focus section');
   assert(html.includes(row.topic),row.keyword+' unique topic in SSR HTML');
   assert(html.includes(row.pickup),row.keyword+' source-specific pickup in SSR HTML');
   assert(html.includes(row.handover),row.keyword+' source-specific handover in SSR HTML');
   assert(html.includes('href="'+row.related+'"'),row.keyword+' canonical related service link');
   assert(html.includes('<meta name="robots" content="index,follow,max-image-preview:large">'),row.keyword+' indexable meta');
   assert(html.includes('<link rel="canonical" href="'+PREFIX+dest+'">'),row.keyword+' canonical');
   assert(html.includes('tel:18114294'),row.keyword+' contact');
   if(row.id===320||row.id===370){
    const isDaeri=row.id===370;
    const headline=isDaeri?'강릉대리운전 요금조회·전화예약 | 경포·안목·주문진·심야·장거리':'강릉탁송 비용조회 | 자동차탁송·강릉역·장거리 차량회수';
    assert(html.includes('<title>'+headline+' | 전국대리운전</title>'),row.keyword+' accurate search title');
    assert(html.includes('<h1>'+headline+'</h1>'),row.keyword+' visible H1/title parity');
    const desc=html.match(/<meta name="description" content="([^"]*)">/);
    assert(desc&&desc[1].includes(isDaeri?'강릉대리운전 요금조회':'강릉 자동차탁송 비용조회'),row.keyword+' current booking intent in description');
    assert(desc[1].includes(isDaeri?'경포·안목·교동·주문진':'동해안 차량회수'),row.keyword+' unique local intent');
    assert(html.includes(isDaeri?'2026-11-04':'2026-11-09')&&html.includes(isDaeri?'25,000원':'110,000원'),row.keyword+' historical date and fare remain visible');
    assert(html.includes(isDaeri?'경포해변':'강릉항'),row.keyword+' locality guidance remains visible');
    assert(desc[1].includes('1811-4294'),row.keyword+' phone');
    assert.equal(html.split('id="gangneung-booking-intents-20261210"').length-1,1,row.keyword+' one local booking section');
    assert(html.includes('href="'+(isDaeri?'/service/card-daeri/':'/business/rental-car/')+'"'),row.keyword+' specialist booking link');
    assert(Array.from(desc[1]).length<=120,row.keyword+' concise meta');
   }
  }
  assert.equal(paths.size,8,'no two reviewed services collapsed into the same canonical');
  // The national head and linked service pages must retain the single existing canonical.
  const hub=await fetch(LOCAL+'/daeri/',{signal:AbortSignal.timeout(30000)});
  assert.equal(hub.status,200);
  assert(!/noindex/i.test(hub.headers.get('x-robots-tag')||''));
  const hubHtml=await hub.text();
  assert(hubHtml.includes('<link rel="canonical" href="'+PREFIX+'/daeri/">'));
  assert(hubHtml.includes('전국대리운전 요금조회·예약.'));
  assert(hubHtml.includes('실제 운행기록과 당시 요금.'));
  assert(hubHtml.includes('href="tel:18114294"'));
  const call=hubHtml.indexOf('id="national-daeri-call-first"');
  const cost=hubHtml.indexOf('id="national-daeri-cost-entry-20261229"');
  const form=hubHtml.indexOf('id="national-daeri-quote-entry-20261202"');
  const nav=hubHtml.indexOf('id="national-daeri-quick-reservation-20261212"');
  assert(call>=0&&call<cost&&cost<form&&form<nav,'phone first, then cost input before specialist navigation');
  assert.equal(hubHtml.split('id="national-daeri-quote-entry-20261202"').length-1,1,'exactly one quote form');
  const quoteForm=hubHtml.slice(form,hubHtml.indexOf('</form>',form));
  assert(quoteForm.includes('action="/fare/" method="get"')&&quoteForm.includes('name="service" value="daeri"')&&quoteForm.includes('name="from"')&&quoteForm.includes('name="to"'),'existing daeri fare prefill contract');
  assert(hubHtml.includes('전국대리운전 예약은 출발 지역과 도착 지역이 달라도 하나의 상담으로 요청할 수 있습니다.'));
  // The national vehicle transport entry exposes overnight and long-distance choices in its first screen.
  const transport=await fetch(LOCAL+'/taksong/',{signal:AbortSignal.timeout(30000)});
  assert.equal(transport.status,200);
  assert(!/noindex/i.test(transport.headers.get('x-robots-tag')||''));
  const transportHtml=await transport.text();
  assert(transportHtml.includes('<link rel="canonical" href="'+PREFIX+'/taksong/">'));
  const first=transportHtml.indexOf('id="smart24-intent-first-20261106"');
  const end=transportHtml.indexOf('</section>',first);
  const firstScreen=transportHtml.slice(first,end);
  assert(first>=0&&end>first,'existing national first screen');
  assert(firstScreen.includes('자동차 탁송 비용 조회는 실제 차량 인수지와 인계지 주소'));
  assert(firstScreen.includes('자정 이후 새벽 예약은 날짜와 희망 시각'));
  const primary=firstScreen.indexOf('href="tel:18114294"');
  const fare=firstScreen.indexOf('href="/fare/?service=taksong"');
  const evidence=firstScreen.indexOf('href="/reviews/history/?kind=taksong"');
  const night=firstScreen.indexOf('href="/special/24-hour-service/"');
  const long=firstScreen.indexOf('href="/service/long-distance-taksong/"');
  assert(primary>=0&&primary<fare&&fare<evidence&&evidence<night&&night<long,'preserve phone/fare/evidence before specialist links');
  assert(firstScreen.includes('24시탁송·야간 차량 인계')&&firstScreen.includes('전국 장거리탁송 예약'));
  assert(!hubHtml.includes('24시탁송·야간 차량 인계</a><a class="alt"'),'transport-only first-screen links');
  assert.equal(transportHtml.split('id="national-taksong-quote-entry-20261202"').length-1,1,'preserve existing transport quote form');
  for(const route of ['/service/long-distance-daeri/','/service/corporate/']){
   const linked=await fetch(LOCAL+route,{signal:AbortSignal.timeout(30000)});
   assert.equal(linked.status,200);
   assert((await linked.text()).includes('<a href="/daeri/">전국대리운전 요금조회·24시 전화예약</a>'),route+' links to national daeri canonical');
  }
 }finally{child.kill();}
});
