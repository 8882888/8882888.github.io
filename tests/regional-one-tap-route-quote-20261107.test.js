'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=x=>fs.readFileSync(path.join(__dirname,'..',x),'utf8');
const server=read('server.js'),fare=read('fare/index.html');
const begin=server.indexOf('function regionalPrimaryQuoteForm(r,kind){');
const end=server.indexOf('async function servicePage(r,kind){',begin);
assert(begin>0&&end>begin,'Source of shared nationwide booking panel must be present');
const ctx={
 esc:x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 seoRegionLabel:r=>r.name,
 childrenByParent:new Map(),
 bySlug:new Map(),
 sitemapOwnerByPath:{},
 regionalNationwideSubareaChooser:()=>'<details id="test-national-subarea"></details>',
 rideUrl:x=>'/reviews/'+x.id+'/',
 servicePath:(r,kind)=>'/'+kind+'/region/'
};
const {primary,panel}=vm.runInNewContext(server.slice(begin,end)+'\n({primary:regionalPrimaryQuoteForm,panel:regionalDecisionPanel})',ctx);
assert(server.includes("require('./lib/regional-answer-v2.cjs').render(")&&read('lib/regional-answer-v2.cjs').includes('regionalPrimaryQuoteForm(r,kind)+'), 'Primary form must be mounted in the regional answer-first section');
const samples=[
 {name:'부산광역시',full_name:'부산광역시',slug:'busan'},
 {name:'강남구',full_name:'서울특별시 강남구',slug:'gangnam'},
 {name:'혁신도시',full_name:'세종특별자치시 (직할) 나성동',slug:'sejong-na'},
 {name:'강화군',full_name:'인천광역시 강화군',slug:'ganghwa'},
 {name:'서귀포시',full_name:'제주특별자치도 서귀포시',slug:'seogwipo'}
];
for(const r of samples)for(const kind of ['daeri','taksong']){
 const booking=panel(r,kind,[]);
 assert(!booking.includes('id="regional-direct-route-quote-20261107"'), 'No duplicate form in lower booking section');
 const html=primary(r,kind)+booking;
 assert.equal(html.split('id="regional-direct-route-quote-20261107"').length-1,1,
  'One customer-facing quote form per locality: '+r.full_name);
 assert(html.includes('action="/fare/" method="get"'),'Only the real fare calculator may receive route input');
 assert(html.includes('name="service" value="'+kind+'"'),'Service must not silently switch');
 assert(html.includes('name="from" value="'+r.full_name.replace(/(?:^|\s)(?:\(직할\)|직할)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim()+'"'),'Departure must be pre-filled with actual legal locality');
 assert(html.includes('name="to" placeholder="도착지 주소 또는 지명 입력"')&&html.includes('name="auto" value="1"'),
  'Destination must be required and customer quote must be explicit');
 assert(html.includes('실제 차량 주차장·도로명주소로 수정'),
  'A broad region alone is not a reliable exact fare origin');
 assert(html.includes('sessionStorage.setItem("smart24_explicit_quote_submit",String(Date.now()))'),
  'Explicit user submit marker must be sent for safe automatic quote');
 assert(html.includes('href="tel:18114294"'),'Call action must remain above long region text');
 const f=html.indexOf('id="regional-direct-route-quote-20261107"'),sub=html.indexOf('id="test-national-subarea"'),review=html.indexOf('<h3>지역 대표 완료 운행</h3>');
 assert(f>0&&f<sub&&sub<review,'One-step regional route entry must precede lists and ride history');
}
assert(server.includes("'+esc(displayBrand)+' · 출발지·도착지 확인 후"),
 'Regional card captions must use natural locality/service labels');
assert(!server.includes("esc(seoRegionLabel(r)+' '+serviceBrand(kind))"),
 'Do not duplicate city-plus-brand boilerplate in service card captions');
assert(fare.includes("preset.get('auto')==='1'")&&fare.includes("stamp>0&&Date.now()>=stamp")&&fare.includes('form.requestSubmit()'),
 'Fare page must auto-calculate only after a recent explicit submit');
assert.equal(JSON.parse(read('data/ride-history.json')).length,2591,
 'No route UI change may invent or modify original ride history');

 // Run the emitted client handler in an isolated mock DOM: no network or road API.
 const markup=primary(samples[0],'daeri');
 const script=markup.match(/<script>([\s\S]*?)<\/script>/)[1];
 const created=[],markers=[],handlers={};
 const form={addEventListener:(name,fn)=>handlers[name]=fn,appendChild:n=>created.push(n),removeAttribute(){this.target=''}};
 const out={hidden:true,appendChild:n=>created.push(n)};
 const dom={getElementById:id=>id==='regional-direct-route-quote-20261107'?form:out,createElement:tag=>({tag,style:{},addEventListener(){}})};
 vm.runInNewContext(script,{document:dom,sessionStorage:{setItem:(k,v)=>markers.push([k,v])}});
 assert.equal(created.length,0,'No embedded frame or provider request before customer submit');
 assert.equal(markers.length,0);
 handlers.submit();
 assert.equal(out.hidden,false);
 assert.equal(form.target,'regional-fare-result-20261130');
 assert.equal(created.filter(x=>x.tag==='iframe').length,1);
 assert.equal(created.find(x=>x.tag==='input').value,'regional');
 assert.equal(markers.length,1);
 handlers.submit();
 assert.equal(created.filter(x=>x.tag==='iframe').length,1,'Reuse one frame on repeated explicit request');
 assert.equal(markers.length,2);
 const unavailable={...form,target:'',addEventListener:(n,fn)=>handlers[n]=fn};
 vm.runInNewContext(script,{document:{...dom,getElementById:id=>id==='regional-direct-route-quote-20261107'?unavailable:{hidden:true}},sessionStorage:{setItem(){throw Error('blocked')}}});
 handlers.submit();
 assert.equal(unavailable.target,'','Storage-disabled browser keeps ordinary calculator navigation');
 assert(fare.includes('window.parent!==window')&&fare.includes('get("embed")==="regional"'));
 assert(fare.includes('main>section:not(:first-child)'),'Compact calculator hides repeated article sections only when embedded');
 // Synthetic fixtures verify strict fare parsing, ordering and honest sample-only labels.
 const rows=[
 {url:'/reviews/history/a/',date:'2025-01-01',departure:'A',destination:'B',fare:'20,000원',origin:true},
 {url:'/reviews/history/b/',date:'2026-10-01',departure:'B',destination:'A',fare:'40,000원',destinationMatch:true},
 {url:'/reviews/history/c/',date:'2026-09-01',departure:'A',destination:'C',fare:'미기록',origin:true},
 {url:'/reviews/history/d/',date:'2026-08-01',departure:'A',destination:'D',fare:'30,000원~50,000원',origin:true},
 {url:'/reviews/history/e/',date:'2026-07-01',departure:'E',destination:'F',fare:'900,000원',origin:false,destinationMatch:false}
 ];
 const sample=panel(samples[0],'daeri',rows);
 assert(sample.includes('지역 출발·도착 확인 4건'));
 assert(sample.includes('표시 사례 중 최근 운행일 2026-10-01'));
 assert(sample.includes('금액 확인 2건 평균 약 30,000원'));
 assert(sample.includes('최저 20,000원 / 최고 40,000원'));
 assert(sample.indexOf('2026-10-01')<sample.indexOf('2025-01-01'));
 assert(!panel(samples[0],'daeri',[]).includes('regional-public-ride-sample-20261130'));
 // A verified owner-record section can exist even without legacy archive matches.
 const absence='이 지역에 연결된 공개 운행기록을 찾지 못했습니다.';
 const reference='<p class="owner-completed-reference"><a href="#owner-completed-reviews-20261129">완료 기록 확인</a></p>';
 assert(panel(samples[0],'daeri',[]).includes(absence),'No evidence keeps honest absence message');
 const confirmed=panel(samples[0],'daeri',[],reference);
 assert(confirmed.includes(reference),'Verified completed record reference remains reachable');
 assert(!confirmed.includes(absence),'No contradictory absence statement with confirmed evidence');
 assert(confirmed.includes('href="tel:18114294"'),'Direct call remains available');
 assert(!panel(samples[0],'daeri',rows,reference).includes(reference),'Existing verified sample table takes precedence');



 // Select newest records before the six-record cap, even if the source arrays
 // are not ordered by date. The archive duplicate must not consume a slot.
 const evidenceStart=server.indexOf('function regionalPublicEvidence(');
 const evidenceEnd=server.indexOf('const metroLongDistanceFocus=',evidenceStart);
 const evidenceFn=vm.runInNewContext(server.slice(evidenceStart,evidenceEnd)+'\nregionalPublicEvidence',{
  publishedCaseEntries:[{service:'daeri',rideDate:'2023-01-01',departure:'A',destination:'Z',fare:'20000',path:'/reviews/verified/old/'}],
  tripMatchesRegion:()=>true,matchingHistoryRegion:()=>true,regions:[],rideUrl:x=>'/reviews/'+x.id+'/'
 });
 const unsorted=Array.from({length:8},(_,i)=>({id:String(i),date:'2026-10-0'+(i+1),departure:'A',destination:'B'+i,fare:'30000'}));
 const recent=evidenceFn(samples[0],'daeri',[],[...unsorted,unsorted[7]]);
 assert.equal(recent.length,6);
 assert.equal(recent[0].date,'2026-10-08');
 assert.equal(recent[5].date,'2026-10-03');
 assert(!primary(samples[2],'daeri').includes('value="세종특별자치시 (직할) 나성동"'));
 assert(primary(samples[2],'daeri').includes('value="세종특별자치시 나성동"'));

console.log('PASS nationwide regional one-step quote, real departure, phone call and explicit-submit gating');
