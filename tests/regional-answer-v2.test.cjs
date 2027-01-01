'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),vm=require('node:vm');
const {render}=require('../lib/regional-answer-v2.cjs');
const root=path.join(__dirname,'..');
// Freeze the prior source for output parity, not a second maintained production template.
const baseline=execFileSync('git',['show','3928f1d2abcbfe4b56b63f17a08a416797333343:server.js'],{cwd:root,encoding:'utf8',maxBuffer:4*1024*1024});
const start=baseline.indexOf(' const regionalAnswerEligible='),end=baseline.indexOf('\n const rendered=layout',start);
assert.ok(start>=0&&end>start);
const old=baseline.slice(start,end);
const levels=['시도','시','군','구','읍','면','동','리','unknown'];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let count=0;
for(const kind of ['daeri','taksong'])for(const level of levels)for(const evidenceType of ['none','origin','destination','mixed'])for(const sourceType of ['none','editorial','focus','both'])for(const pickup of [false,true]){
 const name='검사 지역 & 주소',r={level,full_name:name,slug:'test-region'};
 const key=kind+'|'+name,priorityByKey=new Map();
 if(['editorial','both'].includes(sourceType))priorityByKey.set(key,{detail:'검사 원문 & 상세',topic:'원문 안내'});
 const focus50Info=['focus','both'].includes(sourceType)?{bookingBody:{pickup:'검사 위치',topic:'예약 안내'}}:undefined;
 const row={url:'/reviews/history/excel-0123/',date:'2026-11-20',departure:'검사 출발',destination:'검사 도착',fare:'50,000원',tollIncluded:true,origin:evidenceType==='origin'};
 const publicEvidence=evidenceType==='none'?[]:evidenceType==='mixed'?[{...row,origin:false},{...row,origin:true,fare:'60,000원'}]:[row];
 const ctx={r,kind,keyword:name+kind,name,priorityByKey,focus50Info,localityEvidenceGuide:{plans:new Map(pickup?[[key,true]]:[])},bookingPlace:()=>pickup?'검사 공영주차장':'',pickupAnswer:()=>'<p>검사 위치 답변</p>',pickupAnswerId:'test-pickup',esc,publicEvidence,rideFareUrl:x=>'/fare/?service='+x.service+'&from=A',reviewedLocalMeta:pickup?{daytimeContext:'검사 낮대리'}:undefined,regionalPrimaryQuoteForm:()=>'<form action="/fare/"></form>'};
 // Explicitly approve the source-backed place fallback and pickup link expansion.
 const approvedOld=old.replace("regionalAnswerFocus?.pickup||","regionalAnswerFocus?.pickup||(bookingPlace(r.full_name)?bookingPlace(r.full_name)+(kind==='taksong'?' 주변에서 차량을 인수할 경우 실제 주차 위치와 열쇠 전달 방법을 확인해 주세요.':' 주변에서 출발할 경우 실제 차량 위치와 고객이 기다릴 장소를 확인해 주세요.'):'')||").replace("regionalAnswerEligible&&focus50Info&&localityEvidenceGuide.plans.has(kind+'|'+r.full_name)&&bookingPlace(r.full_name)","regionalAnswerEligible&&bookingPlace(r.full_name)");
 assert.notEqual(approvedOld,old);
 const baselineExpected=vm.runInNewContext(approvedOld+'\nregionalAnswerFirst;',ctx);
 const expected=evidenceType==='none'?baselineExpected.replace('이 지역의 공개 완료 운행기록은 아래 검색에서 확인할 수 있습니다.','현재 이 페이지에 표시할 수 있는 지역별 공개 완료 운행기록은 없습니다. 아래 운행기록 검색에서 다른 지역과 구간의 실제 기록을 확인할 수 있습니다.'):baselineExpected;
 const actual=render(ctx);
 assert.equal(actual.includes('href="#test-pickup"'),pickup&&level!=='unknown');
 const label=[kind,level,evidenceType,sourceType,pickup].join('|');
 // Permit only the reviewed specialist consultation blocks, not unrelated output drift.
 const eligible=kind==='daeri'&&level!=='unknown'&&(['시도','시','군','구'].includes(level)||evidenceType!=='none');
 const card='<p id="regional-card-booking-link"><a href="/service/card-daeri/">신용카드·체크카드 대리운전 상담</a> · <a href="/service/card-daeri/#card-night-booking-20261216">24시·야간·심야 카드대리운전</a> · <a href="/service/card-daeri/#card-long-booking-20261216">장거리 카드대리운전</a> · <a href="/service/corporate/#corporate-card-daeri-20261210">법인카드 상담</a> · 배차 전 결제 가능 여부 확인</p>';
 assert.equal(actual.split('id="regional-card-booking-link"').length-1,eligible?1:0,label);
 const serviceLabel=kind==='taksong'?'탁송':'대리운전';
 const expectedWithLabels=expected.replace('>지역 예상요금 조회</a>','>'+esc(name)+' '+serviceLabel+' 예상요금 조회</a>').replace('>실제 운행기록 검색</a>','>'+esc(name)+' '+serviceLabel+' 실제 운행기록 검색</a>');
 const expectedWithCard=eligible?expectedWithLabels.replace('</form>','</form>'+card):expectedWithLabels;
 const centerEligible=kind==='taksong'&&level!=='unknown';
 const center='<p id="regional-service-center-booking-link"><a href="/service/taksong/#service-center-direct-quote-20261215">국산차·수입차 서비스센터 입고·출고탁송</a> · <a href="/service/taksong/#service-center-brand-routes-20261102">블루핸즈·오토큐·수입차 브랜드별 정비센터탁송</a> · <a href="/taksong/types/">화물차·특수차 차종별 탁송</a> · <a href="/service/heavy-truck-taksong/#truck-service-center-booking-20261215">대형트럭 정비탁송 별도 상담</a> · <a href="/service/taksong-purpose/#vehicle-inspection-tuning-20261215">자동차검사대행·구조변경검사대행</a></p>';
 assert.equal(actual.split('id="regional-service-center-booking-link"').length-1,centerEligible?1:0,label);
 const expectedSpecialists=centerEligible?expectedWithCard.replace('</form>','</form>'+center):expectedWithCard;
 const overnight='<p id="regional-overnight-booking-link">'+esc(name)+' '+(kind==='taksong'?'야간·새벽 차량탁송은 희망 인수·인계 시각을':'야간·새벽 대리운전은 희망 출발 시각과 만날 장소를')+' 상담 시 알려주세요. <a href="/special/24-hour-service/">'+(kind==='taksong'?'24시탁송 예약 안내':'24시대리운전 예약 안내')+'</a> · 시간대별 배차 가능 여부 사전 확인 · <a href="/service/long-distance-'+kind+'/">'+(kind==='taksong'?'장거리자동차탁송 안내':'장거리대리운전 안내')+'</a> · <a href="/routes/reviewed/">실제 운행자료가 확인된 출발·도착 구간</a></p>';
 assert.equal(actual.split('id="regional-overnight-booking-link"').length-1,level==='unknown'?0:1,label);
 const truck='<p id="regional-heavy-truck-quote-link"><a href="/service/heavy-truck-taksong/">전국 화물차탁송 비용·견적</a> · <a href="/service/heavy-truck-taksong/#truck-b2b-logistics-20261221">법인 화물차·물류센터 차량탁송</a> · <a href="/service/heavy-truck-taksong/#truck-inspection-tuning-20261223">화물차 자동차검사·구조변경검사 차량 이동</a> · 등록 톤급, 차량 제원 및 인수·인계 조건별 별도 견적</p>';
 const localCard='<p id="regional-card-local-booking-link"><a href="/service/card-daeri/">카드대리운전 결제 상담</a> · <a href="/service/card-daeri/#card-night-booking-20261216">야간·심야 카드대리운전</a> · <a href="/service/card-daeri/#card-long-booking-20261216">장거리 카드대리운전</a> · <a href="/service/corporate/">법인카드대리운전</a> · 배차 전 결제 가능 여부 확인</p>';
 const commercial=level==='unknown'?'':kind==='taksong'?truck:!eligible?localCard:'';
 assert.equal(actual.split('id="regional-heavy-truck-quote-link"').length-1,kind==='taksong'&&level!=='unknown'?1:0,label);
 assert.equal(actual.split('id="regional-card-local-booking-link"').length-1,kind==='daeri'&&level!=='unknown'&&!eligible?1:0,label);
 assert.equal(actual,level==='unknown'?expectedSpecialists:expectedSpecialists.replace('</form>','</form>'+overnight+commercial),label);
 count++;
}
test('all 576 regional answer variants preserve prior HTML except approved service consultation links',()=>assert.equal(count,576));
test('regional service function delegates to the shared module',()=>{
 const server=fs.readFileSync(path.join(root,'server.js'),'utf8');
 assert.ok(server.includes("require('./lib/regional-answer-v2.cjs').render("));
});

const {renderSuburbanDiningGuide}=require('../lib/regional-answer-v2.cjs');
const guide=(full_name,level='읍',kind='daeri',sourceTopic='',sourceDetail='')=>renderSuburbanDiningGuide({r:{full_name,level},kind,sourceTopic,sourceDetail,esc});
test('six verified city and township destination pages show distinct booking guidance',()=>{
 const cases=[['경기도 김포시','시','석모리'],['경기도 김포시 양촌읍','읍','석모리대리운전'],['경기도 포천시','시','고모리'],['경기도 포천시 소흘읍','읍','고모리대리운전'],['경기도 양주시','시','장흥·일영·송추'],['경기도 양주시 장흥면','면','송추유원지대리운전']];
 const result=cases.map(([name,level,term])=>{const out=guide(name,level);assert.ok(out.includes(term));assert.ok(out.includes('대리비'));assert.ok(out.includes('/daeri/activities/food/'));assert.equal(guide(name,level,'taksong'),'');return out});
 assert.equal(new Set(result).size,6);
});
test('national fallback is conditional on existing locality evidence, not invented place data',()=>{
 assert.match(guide('전북특별자치도 완주군','군','daeri','봉동 산업시설'),/산업단지 주변 식당/);
 assert.match(guide('검증된 장소','면','daeri','골프장'),/식당 주차장/);
 assert.equal(guide('미확인 지역','동'),'');
 assert.equal(guide('미확인 지역','시도','daeri','산업단지'),'');
 assert.equal(guide('미확인 지역','동','taksong','골프장'),'');
 assert.doesNotMatch(guide('경기도 김포시 양촌읍'),/즉시 배차|운행완료|고정요금/);
});

test('Gogi-ri/Gogi-dong and verified nationwide dining destinations use existing regional paths',()=>{
 const cases=[['경기도 용인시','시','고기리대리운전'],['경기도 용인시 수지구','구','고기리대리운전'],['경기도 용인시 수지구 고기동','동','고기동대리운전'],['경기도 용인시 처인구 이동읍','읍','묵리대리운전'],['부산광역시 기장군','군','대변항'],['전라남도 담양군','군','떡갈비'],['대전광역시 동구','구','대청호']];
 const outputs=cases.map(([name,level,word])=>{const o=guide(name,level);assert.ok(o.includes(word),name);assert.ok(o.includes('대리비'));return o});
 assert.equal(new Set(outputs).size,cases.length);
 for(const [name,level] of cases.slice(0,2))assert.match(guide(name,level),/href="\/daeri\/gyeonggi\/yongin-si\/suji-gu\/gogi-dong\/"/);
 assert.doesNotMatch(guide('경기도 용인시 수지구 고기동','동'),/href="\/daeri\/gyeonggi\/yongin-si\/suji-gu\/gogi-dong\/"/);
 assert.match(guide('검증된 지역','면','daeri','외곽 식당'),/식당 주차장/);
 assert.equal(guide('미검증 장소','동'),'');
});

test('additional non-capital dining destinations have distinct conditional local booking guides',()=>{
 const cases=[["강원특별자치도 춘천시","시","춘천"],["강원특별자치도 춘천시 신북읍","읍","신북읍대리운전"],["강원특별자치도 평창군","군","평창"],["강원특별자치도 평창군 봉평면","면","봉평대리운전"],["강원특별자치도 횡성군","군","횡성"],["충청남도 아산시","시","아산"],["충청남도 아산시 송악면","면","송악면대리운전"],["경상북도 경주시","시","경주"],["경상남도 양산시","시","양산"],["경상남도 양산시 하북면","면","하북면대리운전"],["전북특별자치도 순창군","군","순창"],["제주특별자치도 서귀포시","시","서귀포"],["제주특별자치도 서귀포시 중문동","동","중문대리운전"]];
 const outputs=cases.map(([name,level,term])=>{const out=guide(name,level);assert.ok(out.includes(term),name);assert.ok(out.includes('대리비'),name);assert.ok(out.includes('/daeri/activities/food/'),name);assert.equal(guide(name,level,'taksong'),'');return out});
 assert.equal(new Set(outputs).size,cases.length);
 assert.equal(guide('미확인 식당 지역','면'),'');
});

test('lake, mountain, coastal and food-specialty district guides remain distinct and conditional',()=>{
 const cases=[["경기도 의왕시","시","백운호수대리운전"],["경기도 양평군","군","양평"],["경기도 양평군 서종면","면","서종면대리운전"],["대구광역시 동구","구","팔공산대리운전"],["울산광역시 울주군","군","언양·봉계"],["울산광역시 울주군 언양읍","읍","언양대리운전"],["충청남도 공주시","시","동학사대리운전"],["충청북도 충주시","시","수안보대리운전"],["전라남도 여수시","시","여수"],["전라남도 여수시 돌산읍","읍","돌산대리운전"],["제주특별자치도 제주시","시","제주"],["제주특별자치도 제주시 애월읍","읍","애월대리운전"]];
 const outputs=cases.map(([name,level,word])=>{const out=guide(name,level);assert.ok(out.includes(word),name);assert.ok(out.includes('대리비'));assert.ok(out.includes('/daeri/activities/food/'));assert.equal(guide(name,level,'taksong'),'');return out});
 assert.equal(new Set(outputs).size,cases.length);
 assert.equal(guide('미확인 지역','읍'),'');
});

test('exact service location references fill answer-first gaps nationwide without inventing trips',async()=>{
 const {bookingPlace,pickupAnswer,localitySearchDescription}=require('../lib/locality-source-evidence.cjs');
 const refs=require('../data/sitemap-owned-location-references.json');
 const owners=require('../data/sitemap-url-owners.json');
 const {regionsFromLegal}=await import('../scripts/dynamic-url-inventory.mjs');
 const paths=new Map(regionsFromLegal(root).map(r=>[r.full_name,r.path]));
 const additions=[];
 for(const [key,item] of Object.entries(refs)){
  const [kind,region]=key.split('|');
  if(bookingPlace(region))continue; // existing region source remains authoritative
  if(!item.name||!/^https:\/\//.test(item.source))continue;
  assert.ok(paths.has(region)&&owners['/'+kind+'/'+paths.get(region)+'/'],key+' canonical sitemap owner required');
  assert.equal(bookingPlace(region,kind),item.name,key);
  assert.equal(pickupAnswer(region,kind,esc),'','legacy inner panel is not duplicated');
  const h=pickupAnswer(region,kind,esc,{includeOwnedReference:true});
  assert.ok(h.includes(esc(item.name))&&h.includes(esc(item.source)),key);
  assert.ok(h.includes('기존 위치 자료의 기준점')&&h.includes('현재 운영·주차·배차 여부를 보장하지 않습니다'),key);
  if(item.address)assert.ok(h.includes(esc(item.address)),key);
  if(item.date)assert.ok(h.includes(esc(item.date)),key);
  assert.match(h,kind==='taksong'?/열쇠 전달자/:/고객이 기다릴 장소/);
  const desc=localitySearchDescription(region,kind,'1811-4294');
  if(item.name.length<=32)assert.ok(desc.includes(item.name),key);
  assert.ok(desc.includes('1811-4294'),key);
  const level=/리$/.test(region)?'리':/읍$/.test(region)?'읍':/면$/.test(region)?'면':/동$/.test(region)?'동':/군$/.test(region)?'군':/구$/.test(region)?'구':'시';
  const rendered=render({r:{full_name:region,level,slug:'fixture'},kind,keyword:region+' '+kind,name:region,priorityByKey:new Map(),focus50Info:{bookingBody:{pickup:'기존 예약 안내',topic:'기존 주제'}},localityEvidenceGuide:{plans:new Map()},bookingPlace,pickupAnswer,pickupAnswerId:'locality-pickup-answer',esc,publicEvidence:[],rideFareUrl:()=>'/fare/',regionalPrimaryQuoteForm:()=>''});
  assert.equal((rendered.match(/id="locality-pickup-answer"/g)||[]).length,1,key);
  assert.ok(rendered.includes(esc(item.name))&&rendered.includes('기존 예약 안내'),key);
  additions.push(key);
 }
 assert.ok(additions.length>=473,'preserve nationwide supplemental reference coverage');
 assert.equal(new Set(additions.map(key=>key.split('|')[1].split(' ')[0])).size>=16,true);
 const single=additions.find(key=>{const [kind,r]=key.split('|');return !refs[(kind==='daeri'?'taksong':'daeri')+'|'+r]});
 assert.ok(single);const [kind,region]=single.split('|');assert.equal(bookingPlace(region,kind==='daeri'?'taksong':'daeri'),undefined,'no cross-service source assignment');
 assert.equal(bookingPlace('존재하지 않는 지역','daeri'),undefined);
});
