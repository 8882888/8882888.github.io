'use strict';
// Keyword-driven visual matching for Smart24. No claims of completed trips.
// Stable, whitelisted image assets are used for actual mountain/cycle information;
// all other categories get an original dynamically labelled service card.
const cyclingCenters=require('./cycling-centers');
const PHONE='1811-4294',consult='tel:18114294';
const serviceThemes=[
 // Cost/quote intent terms are lookup categories, not prices or completed rides.
 ['daeri-cost-quote','대리비견적','daeri','/fare/?service=daeri','대리비와 대리비견적은 출발지·도착지 및 이용 시간에 따른 참고요금 조회입니다. 최종 대리비와 기사 배차는 상담 후 확정됩니다.', ['대리비','대리비견적','대리비조회','대리운전비용조회','대리운전요금조회','대리운전견적','대리운전가격','대리운전비용','대리운전요금','대리비계산','대리운전요금계산','대리운전비용계산','전국대리운전비용조회','전국대리운전요금조회','지방대리운전요금','지방대리운전비용','지방대리운전요금조회','지방대리비','지방대리비조회','지방대리운전비용조회']],
 ['taksong-cost-quote','탁송비견적','taksong','/fare/?service=taksong','탁송비·탁송견적·탁송비견적은 차량 이동 구간의 참고요금을 조회하는 검색어입니다. 차량 인계·기사 복귀 조건을 확인하고 상담 후 요금을 확정합니다.', ['탁송비','탁송견적','탁송비견적','자동차탁송비용조회','차량탁송비용조회','탁송비용조회','탁송요금조회','탁송비조회','자동차탁송가격','차량탁송가격','자동차탁송비용','차량탁송비용','자동차탁송요금조회','차량탁송요금조회','자동차탁송견적','차량탁송견적','탁송비계산','자동차탁송비용계산','전국자동차탁송비용조회']],
 ['baekdudaegan-cycling','백두대간자전거길종주탁송','taksong','/special/cycling-trail-transport/#baekdu-cycling-priority-20261128','백두대간 자전거 이동 일정의 실제 출발지·도착지로 자동차 회수를 상담합니다. 공식 국토종주 인증코스나 산 능선 자전거 통행 가능 여부를 의미하지 않습니다.',['백두대간자전거길','백두대간자전거길탁송','백두대간자전거종주','백두대간자전거종주탁송','백두대간자전거길종주','백두대간자전거길종주탁송']],
 ['pension-daeri','펜션대리운전','daeri','/special/pension-daeri/','펜션·숙박시설 출발의 기사 접근과 귀가 조건을 상담합니다.', ['펜션대리운전','숙박시설대리운전']],
 ['lodging-daeri','호텔·모텔·리조트 대리운전','daeri','/daeri/activities/stay/','숙소별 실제 주차 위치와 심야 귀가 및 장거리 예약 조건을 상담합니다.',["리조트대리운전","전국리조트대리운전","리조트심야대리운전","전국리조트심야대리운전","리조트새벽대리운전","전국리조트새벽대리운전","리조트장거리대리운전","전국리조트장거리대리운전","호텔대리운전","전국호텔대리운전","호텔심야대리운전","전국호텔심야대리운전","호텔새벽대리운전","전국호텔새벽대리운전","호텔장거리대리운전","전국호텔장거리대리운전","모텔대리운전","전국모텔대리운전","모텔심야대리운전","전국모텔심야대리운전","모텔새벽대리운전","전국모텔새벽대리운전","모텔장거리대리운전","전국모텔장거리대리운전","콘도대리운전","전국콘도대리운전","콘도심야대리운전","전국콘도심야대리운전","콘도새벽대리운전","전국콘도새벽대리운전","콘도장거리대리운전","전국콘도장거리대리운전","풀빌라대리운전","전국풀빌라대리운전","풀빌라심야대리운전","전국풀빌라심야대리운전","풀빌라새벽대리운전","전국풀빌라새벽대리운전","풀빌라장거리대리운전","전국풀빌라장거리대리운전","전국숙박시설대리운전","숙박시설심야대리운전","전국숙박시설심야대리운전","숙박시설새벽대리운전","전국숙박시설새벽대리운전","숙박시설장거리대리운전","전국숙박시설장거리대리운전","전국펜션대리운전","펜션심야대리운전","전국펜션심야대리운전","펜션새벽대리운전","전국펜션새벽대리운전","펜션장거리대리운전","전국펜션장거리대리운전","팬션대리운전","전국팬션대리운전","팬션심야대리운전","전국팬션심야대리운전","팬션새벽대리운전","전국팬션새벽대리운전","팬션장거리대리운전","전국팬션장거리대리운전"]],
 ['lodging-taksong','호텔·모텔·리조트 자동차탁송','taksong','/taksong/activities/stay/','숙소 차량 인수·인계, 퇴실 시간과 장거리 차량회수를 상담합니다.',["리조트탁송","전국리조트탁송","리조트자동차탁송","전국리조트자동차탁송","리조트차량탁송","전국리조트차량탁송","리조트장거리탁송","전국리조트장거리탁송","호텔탁송","전국호텔탁송","호텔자동차탁송","전국호텔자동차탁송","호텔차량탁송","전국호텔차량탁송","호텔장거리탁송","전국호텔장거리탁송","모텔탁송","전국모텔탁송","모텔자동차탁송","전국모텔자동차탁송","모텔차량탁송","전국모텔차량탁송","모텔장거리탁송","전국모텔장거리탁송","콘도탁송","전국콘도탁송","콘도자동차탁송","전국콘도자동차탁송","콘도차량탁송","전국콘도차량탁송","콘도장거리탁송","전국콘도장거리탁송","풀빌라탁송","전국풀빌라탁송","풀빌라자동차탁송","전국풀빌라자동차탁송","풀빌라차량탁송","전국풀빌라차량탁송","풀빌라장거리탁송","전국풀빌라장거리탁송","숙박시설탁송","전국숙박시설탁송","숙박시설자동차탁송","전국숙박시설자동차탁송","숙박시설차량탁송","전국숙박시설차량탁송","숙박시설장거리탁송","전국숙박시설장거리탁송","펜션탁송","전국펜션탁송","펜션자동차탁송","전국펜션자동차탁송","펜션차량탁송","전국펜션차량탁송","펜션장거리탁송","전국펜션장거리탁송","팬션탁송","전국팬션탁송","팬션자동차탁송","전국팬션자동차탁송","팬션차량탁송","전국팬션차량탁송","팬션장거리탁송","전국팬션장거리탁송"]],
 ['golf-taksong','골프장 자동차탁송','taksong','/taksong/activities/golf/','골프장 주차 차량의 반출 승인, 차키 인계와 목적지 수령 일정을 상담합니다.',['골프장탁송','골프장자동차탁송','골프장차량탁송','골프장장거리탁송','골프장장거리자동차탁송','전국골프장탁송','전국골프장자동차탁송','골프탁송','골프장차량회수']],
 ['valley-daeri','계곡대리운전','daeri','/special/valley-daeri/','계곡·관광지 출발과 외곽 기사 복귀 여건을 상담합니다.', ['계곡대리운전','산정호수대리운전']],
 ['outskirts-daeri','외곽대리운전','daeri','/special/outskirts-service/','산간·외곽 출발 및 심야 배차 가능 여부를 상담합니다.', ['외곽대리운전','산간대리운전']],
 ['campingcar-taksong','캠핑카탁송','taksong','/special/camping-car-transport/','캠핑카 차량 제원·면허·운행 가능 상태를 사전 확인합니다.', ['캠핑카탁송','캠핑카차량탁송']],
 ['baekdudaegan-taksong','백두대간종주탁송','taksong','/special/baekdudaegan/','백두대간 산행의 실제 출발지·하산지와 기사 복귀를 상담합니다.', ['백두대간종주','백두대간탁송','백두대간종주탁송']],
 ['night-taksong','24시탁송','taksong','/special/24-hour-service/','야간·새벽 차량 이동의 기사 배차 가능 여부를 상담합니다.', ['24시탁송','전국24시탁송','24시간탁송','전국24시간탁송','24탁송','24시탁소','전국24시탁소','24시간탁소','야간탁송','새벽탁송','심야탁송']],
 ['golf-daeri','골프장대리운전','daeri','/service/golf/','골프장 출발·왕복·대기·기사 복귀 조건을 상담합니다.', ['골프장대리운전','골프대리운전','골프대리','골프장대리','골프장왕복','골프장일일기사','골프장왕복대리운전','골프대리운전예약']],
 ['corporate-card-daeri','법인카드대리운전','daeri','/service/corporate/','법인카드 사용은 등록·승인된 결제수단과 정산 조건을 사전에 확인해야 합니다. 모든 카드의 결제를 보장하지 않습니다.', ['법인카드대리운전','법인카드대리','법인카드대리운전예약','법인카드결제대리운전','법인카드대리운전업체','전국법인카드대리운전','법인카드대리운전요금','법인카드대리운전결제']],
 ['personal-card-daeri','카드대리운전','daeri','/service/card-daeri/','개인 신용·체크카드 결제 가능 여부와 영수증 제공 방법을 예약 전 상담합니다. 모든 카드나 현장 결제를 보장하지 않습니다.', ["카드대리운전","전국카드대리운전","카드결제대리운전","대리운전카드결제","카드대리","카드대리운전예약","신용카드대리운전","카드대리운전요금","체크카드대리운전","대리비카드결제","대리운전신용카드결제","대리운전카드영수증"]],
 ['corporate-daeri','법인대리운전','daeri','/service/corporate/','법인·기업 이용과 단체 일정의 배차·정산 조건을 상담합니다.', ['법인대리운전','기업대리운전','단체대리운전','법인기사','회사대리운전','기업대리운전예약','법인대리운전업체','전국법인대리운전','법인회식대리운전','법인단체대리운전']],
 ['premium-daeri','프리미엄대리운전','daeri','/daeri/','예약 시간·기사 조건·이용 범위를 확인하고 상담합니다.', ['프리미엄대리운전','고급대리운전','정장기사대리운전']],
 ['long-daeri','장거리대리운전','daeri','/service/long-distance-daeri/','출발·도착 위치, 장거리 기사 복귀와 현장 상황을 확인합니다.', ['장거리대리운전','장거리대리','시외대리운전','전국장거리대리운전','전국시외대리운전','지방장거리대리운전','장거리대리운전비용','장거리대리운전요금','장거리대리운전예약','장거리대리요금','새벽장거리대리운전','심야장거리대리운전','야간장거리대리운전','24시장거리대리운전','24시간장거리대리운전','장거리대리운전비용조회','장거리대리운전요금조회','장거리대리운전견적']],
 ['daily-driver','일일기사','daeri','/service/daily-driver/','일일 운전·골프장 왕복 시 운행·대기·복귀 조건을 상담합니다. 대기시간·식대·통행료·복귀 비용을 예약 때 확인합니다.', ['일일기사','하루기사','일일운전기사','골프장왕복기사','일일기사예약','일일기사업체','수행기사','골프일일기사','법인일일기사','하루운전기사']],
 ['night-daeri','심야대리운전','daeri','/daeri/','야간 시간대와 실제 기사 수급을 확인합니다.', ['심야대리운전','야간대리운전','24시대리운전','24시간대리운전','전국24시대리운전','전국24시간대리운전','새벽대리운전','전국심야대리운전','전국야간대리운전','전국새벽대리운전','연말연시대리운전','심야대리운전예약','회식대리운전','송년회대리운전','망년회대리운전','신년회대리운전']],
 ['general-daeri','전국대리운전','daeri','/daeri/','고객 차량을 기사가 대신 운전합니다. 현재 배차는 상담 후 확인합니다.', ['대리','대리운전','전국대리운전','전국대리','스마트대리운전','전국대리운전전화번호','전국대리운전예약','전국대리운전요금','전국대리운전전화','대리운전전화번호','대리운전호출','대리운전예약','대리예약','대리운전전화예약','대리운전사전예약']],
 ['rent-taksong','렌트카탁송','taksong','/taksong/','렌터카·렌트카 인수·반납 위치 및 출입 조건을 확인합니다.', ['렌트카탁송','렌터카탁송','렌트카반납탁송','렌터카반납탁송']],
 ['accident-taksong','사고대차탁송','taksong','/taksong/','사고대차 차량의 인수·인계와 운행 가능 상태를 확인합니다.', ['사고대차탁송','사고대차반납','사고대차차량탁송']],
 ['service-center-taksong','서비스센터탁송','taksong','/service/taksong/','서비스센터 입·출고, 차량 키 전달 및 예약시간을 확인합니다.', ['서비스센터탁송','정비소탁송','자동차정비탁송','센터입고탁송']],
 ['usedcar-taksong','중고차탁송','taksong','/taksong/','중고차 매매·인도·인수 위치와 서류·차량 상태를 확인합니다.', ['중고차탁송','중고차매매탁송','중고차딜러탁송']],
 ['auction-taksong','경매장탁송','taksong','/business/auction/','차량 경매장 반출·인수 및 기사 출입 가능 시간 확인이 필요합니다.', ['경매장탁송','경매탁송','자동차경매장탁송','중고차경매장탁송']],
 ['export-taksong','수출단지탁송','taksong','/taksong/','수출단지·항만 주변 차량 인수·인계 조건을 확인합니다.', ['수출단지탁송','수출차량탁송']],
 ['long-taksong','장거리탁송','taksong','/service/long-distance-taksong/','차량 인수·인계와 기사 접근·복귀 조건을 상담합니다.', ['장거리탁송','장거리자동차탁송','시외탁송','전국장거리탁송','전국장거리자동차탁송','장거리차량탁송','시외자동차탁송','장거리탁송비용','장거리탁송요금','장거리자동차탁송비용','장거리자동차탁송요금','장거리탁송예약','새벽장거리탁송','심야장거리탁송','야간장거리탁송','24시장거리탁송','24시간장거리탁송','장거리자동차탁송비용조회','장거리탁송비용조회','장거리탁송요금조회','장거리차량탁송비용조회','장거리탁송견적']],
 ['truck-taksong','화물차탁송','taksong','/service/heavy-truck-taksong/','톤급·차량 운행 가능 상태·면허 조건을 먼저 확인합니다.', ['화물차탁송','특장차탁송','25톤탁송','윙바디탁송','덤프탁송','1톤탁송','2.5톤탁송','5톤탁송']],
 ['airport-taksong','공항탁송','taksong','/taksong/','항공편 시간과 공항 차량 인수·주차 위치를 상담합니다.', ['공항탁송','인천공항탁송','김포공항탁송']],
 ['general-taksong','전국자동차탁송','taksong','/taksong/','차량만 지정 위치에서 인수해 목적지로 이동·인계하는 서비스입니다.', ['탁송','자동차탁송','전국탁송','전국자동차탁송','전국차량탁송','차량탁송','자동차탁송예약','차량탁송예약','탁송예약','탁송전화예약','자동차탁송전화예약','차량탁송전화예약','자동차탁송사전예약']],
];
const visualTopics=[
 ['seoraksan','설악산탁송','taksong','/설악산탁송/','/assets/seoraksan-taksong-fares.svg','설악산 오색·한계령·백담사·소공원 기존 안내요금입니다. 현재 확정 견적은 아닙니다.', ['설악산','오색','한계령','소공원','백담사','남교리','대청봉','설악산종주','설악산종주완벽정리','설악산코스별탁송','설악산탁송']],
 ['jirisan','지리산탁송','taksong','/지리산탁송/','/assets/jirisan-taksong-fares.svg','지리산 성삼재·중산리·대원사·백무동 코스별 기존 안내입니다.', ['지리산','성삼재','중산리','대원사','화엄사','백무동','지리산종주','지리산종주완벽정리','지리산코스별탁송','성대종주','성중종주','화대종주','화중종주','백중종주','백대종주','중삼종주','지리산탁송']],
 ['deogyusan','덕유산탁송','taksong','/special/deogyusan/','/keyword-card/deogyusan.svg','덕유산 육십령·무주구천동 등의 차량 회수 구간을 상담합니다.', ['덕유산','덕유산탁송','육십령','육십령탁송','무주구천동']],
 ['eastcoast','동해안자전거길탁송','taksong','/special/cycling-trail-transport/','/assets/cycling-routes/eastcoast-taksong.svg','동해안 경포대·통일전망대·은어다리 구간의 기존 기록을 확인합니다.', ['동해안','경포대','통일전망대','은어다리','영덕해맞이공원','동해안자전거길','동해안자전거길종주','동해안길종주','동해안종주']],
 ['yeongsan','영산강길종주탁송','taksong','/special/cycling-trail-transport/','/assets/cycling-routes/yeongsan-taksong.svg','담양댐·영산강하구둑 차량 회수와 기존 요금을 안내합니다.', ['영산강','영산강길','영산강종주','영산강길종주','담양댐','영산강하구둑']],
 ['seomjin','섬진강길종주탁송','taksong','/special/cycling-trail-transport/','/assets/cycling-routes/seomjin-taksong.svg','섬진강 생활체육공원·배알도 구간의 기존 요금을 안내합니다.', ['섬진강','섬진강길','섬진강자전거길','섬진강자전거탁송','섬진강자전거종주','섬진강자전거길종주','섬진강자전거길종주탁송','섬진강종주','섬진강종주탁송','섬신강종주탁송','생활체육공원','배알도']],
 ['geumgang','금강자전거길탁송','taksong','/special/cycling-trail-transport/','/assets/cycling-routes/geumgang-taksong.svg','금강 자전거길 인증센터별 차량 회수는 개별 견적입니다.', ['금강','금강길','금강자전거길','금강종주']],
 ['ocheon','오천자전거길탁송','taksong','/special/cycling-trail-transport/','/assets/cycling-routes/ocheon-taksong.svg','오천 자전거길 인증센터별 차량 회수는 개별 견적입니다.', ['오천','오천길','오천자전거길','오천종주']],
 ['nakdong','낙동강자전거길탁송','taksong','/route-taksong/courses/nakdonggang/','/assets/cycling-routes/nakdonggang-taksong.svg','낙동강 자전거길 인증센터별 차량 회수는 개별 견적입니다.', ['낙동강','낙동강길','낙동강자전거길','낙동강종주','낙동강길종주','낙동강자전거길종주','낙동강자전거탁송','낙동강자전거길탁송','낙동강자전거길종주탁송']],
 ['cycling','전국자전거길종주탁송','taksong','/special/cycling-trail-transport/','/assets/cycling-routes/nationwide-taksong.svg','국토종주·전국 자전거길 차량회수는 구간과 기사 여건을 확인합니다.', ['자전거길','자전길','자전길종주','자전거종주','자전거길종주','자전거길종주탁송','자전길종주탁송','국토종주','국토종주탁송','국토종주자전거길','국토종주자전거길탁송','국토종주자전거길종주','전국자전거길','종주탁송']],
];
const compact=value=>String(value||'').replace(/[\s·\-_.,()/]+/g,'').trim();
// Treat 업체/회사 as a *search intent*, not a claim of local office/staff.
// Keep region and professional-service meaning while removing the keyword suffix.
const companySuffixes=[
 ['대리운전업체','대리운전'],['대리운전회사','대리운전'],
 ['탁송업체','탁송'],['탁송회사','탁송'],
 ['대리업체','대리운전'],['대리회사','대리운전']
];
function normalizeCompanyKeyword(query){
 const raw=compact(query);
 for(const [suffix,service] of companySuffixes){
  if(raw.endsWith(suffix))return raw.slice(0,-suffix.length)+service;
 }
 return raw;
}
const suffixRe=/(?:길종주|종주|자전거길|자전거|산행)?(?:자동차|차량)?탁송$/;
for(const topic of visualTopics){
 if(topic[0]==='jirisan')topic[6].push(...['성대종주','성중종주','화대종주','화중종주','백중종주','백대종주','중삼종주'].map(x=>'지리산'+x));
 if(['eastcoast','yeongsan','seomjin','geumgang','ocheon','nakdong'].includes(topic[0])){
  const base=({eastcoast:'동해안',yeongsan:'영산강',seomjin:'섬진강',geumgang:'금강',ocheon:'오천',nakdong:'낙동강'})[topic[0]];
  topic[6].push(base+'자전거길종주',base+'길종주',base+'자전거길완벽정리',base+'자전거길종주완벽정리');
 }
}
const namedTopics=visualTopics.map(([slug,label,kind,url,image,description,terms])=>({slug,label,kind,url,image,description,terms}));
const serviceTopics=serviceThemes.map(([slug,label,kind,url,description,terms])=>({slug,label,kind,url,image:'/keyword-card/'+slug+'.svg',description,terms}));
const topicBySlug=new Map([...namedTopics,...serviceTopics].map(t=>[t.slug,t]));
const regionsWhitelisted=(query)=>compact(query).length>=2;
function resolve(query){
 const route=cyclingCenters.topic(query);if(route)return route;
 const rawKey=normalizeCompanyKeyword(query);
 const key=rawKey.replace(/(?:코스별완벽정리|완벽정리|코스별탁송|코스별|코스안내|코스|총정리)$/,'');
 if(!key)return null;
 const mountainFare=/^(설악산|지리산)(?:종주|차량)?탁송(?:요금표|요금|비용|예약)?$/.exec(key);
 if(mountainFare)return topicBySlug.get(mountainFare[1]==='설악산'?'seoraksan':'jirisan');
 const fareFirstCycle=[['영산강','yeongsan'],['금강','geumgang'],['섬진강','seomjin']].find(([name])=>new RegExp('^'+name+'(?:길)?자전거(?:길)?종주(?:탁송)?(?:요금표|요금|비용|예약)?$').test(key));
 if(fareFirstCycle){const slug=fareFirstCycle[1];return {...topicBySlug.get(slug),url:'/route-taksong/courses/'+slug+'/'};}
 const nakdongExact=['낙동강자전거길종주','낙동강자전거길종주탁송','낙동강자전거길탁송요금','낙동강자전거길종주탁송요금','낙동강자전거길풀코스탁송요금','낙동강자전거길차량회수','낙동강자전거길역코스','낙동강자전거길역코스탁송','낙동강자전거길부분종주','낙동강자전거길부분종주탁송','낙동강자전거길분할종주탁송','낙동강길자전거종주탁송','낙동강길자전거종주'];
 if(nakdongExact.includes(key))return topicBySlug.get('nakdong');
 const baekduCycleTerms=new Set(['백두대간자전거길','백두대간자전거길탁송','백두대간자전거종주','백두대간자전거종주탁송','백두대간자전거길종주','백두대간자전거길종주탁송','백두대간자전거길역코스','백두대간자전거길차량회수','백두대간자전거길종주탁송요금','상주화북추풍령탁송','추풍령상주화북탁송','상주화북면추풍령면탁송','추풍령면상주화북면탁송']);
 if(baekduCycleTerms.has(key))return topicBySlug.get('baekdudaegan-cycling');
 const nationalCycleTerms=new Set(['국토종주','국토종주탁송','국토종주자전거길','국토종주자전거길탁송','국토종주자전거길종주','국토종주자전거길종주탁송','국토종주자전거길탁송요금','국토종주차량회수','국토종주자전거길차량회수','국토종주부분종주탁송','국토종주분할종주탁송','국토종주역코스','국토종주자전거길역코스','국토종주역코스탁송','인천부산국토종주','부산인천국토종주','인천부산국토종주탁송','부산인천국토종주탁송']);
 if(nationalCycleTerms.has(key))return {...topicBySlug.get('cycling'),url:'/special/national-cycling-tour/',label:'국토종주 자전거길 차량회수탁송'};
 // Ambiguous short place names, e.g. "동구", are exclusively legal-region lookups.
 // Known mountain/cycling landmarks are resolved before generic taksong phrases.
 for(const topic of namedTopics){
  if(topic.terms.some(t=>key===compact(t)||key===compact(t)+'탁송'||key===compact(t)+'차량탁송'||key===compact(t)+'자동차탁송'))return topic;
 }
 // Use the same exact national card-intent registry as the booking redirect.
 // Regional terms continue through the existing locality-aware resolver.
 const cardBooking=require('./national-24h-booking-20261216.cjs');
 if(Object.hasOwn(cardBooking.cardTerms,key)){
  const url=cardBooking.resolve(key,'daeri');
  const topic=topicBySlug.get(url.startsWith('/service/corporate/')?'corporate-card-daeri':'personal-card-daeri');
  return {...topic,url};
 }
 for(const topic of serviceTopics){
  if(topic.terms.some(t=>key===compact(t)))return topic;
 }
 // Handle source-specific forms "영산강길종주탁송", "오색소공원탁송" etc.
 for(const topic of namedTopics){
  const words=topic.terms.map(compact).filter(t=>t.length>=3);
  if(key.endsWith('탁송')&&words.some(t=>key.includes(t)))return topic;
 }
 // Recognize locality+specialty suffixes such as 서울강남골프일일기사,
 // 부산법인카드대리운전, 경남진영탁송회사 (legal-region matching follows).
 for(const topic of serviceTopics){
  if(topic.slug==='general-daeri'||topic.slug==='general-taksong')continue;
  if(topic.terms.some(t=>{const term=compact(t);return key.length>term.length&&key.endsWith(term)}))return topic;
 }
 return null;
}
const escapeXml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function svg(slug,regionName='',regionalPhone=PHONE){
 const topic=topicBySlug.get(slug);
 if(!topic||!topic.image.startsWith('/keyword-card/'))return null;
 const isT=topic.kind==='taksong';
 const main=(regionName?String(regionName).trim()+' ':'')+topic.label;
 const mainSize=main.length>19?35:main.length>14?44:main.length>9?57:74;
 const info=topic.description;
 const phone=regionalPhone.replace(/[^0-9-]/g,'');
 const typelabel=isT?'자동차탁송 · 차량 인수·이동·인계':'대리운전 · 고객 차량 대신 운전';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800" role="img" aria-labelledby="title desc">'+
 '<title id="title">'+escapeXml(main)+' · 스마트24 상담 '+phone+'</title><desc id="desc">'+escapeXml(info)+' 안내용 서비스 명함. 실제 운행사진 아님.</desc>'+
 '<defs><linearGradient id="sky" x2="1" y2=".7"><stop stop-color="'+(isT?'#074f73':'#193c75')+'"/><stop offset="1" stop-color="'+(isT?'#0b8f84':'#5367af')+'"/></linearGradient></defs>'+
 '<rect width="1200" height="800" rx="20" fill="#edf6fe"/><rect width="1200" height="565" rx="20" fill="url(#sky)"/>'+
 '<text x="65" y="110" font-family="sans-serif" font-size="40" font-weight="700" fill="#d6efff">스마트24 전국 서비스</text>'+
 '<text x="65" y="290" font-family="sans-serif" font-size="'+mainSize+'" font-weight="900" fill="#ffffff">'+escapeXml(main)+'</text>'+
 '<rect x="62" y="345" width="1076" height="90" rx="18" fill="#ffffff" opacity=".14"/>'+
 '<text x="91" y="402" font-family="sans-serif" font-size="39" font-weight="700" fill="#fff">'+escapeXml(typelabel)+'</text>'+
 '<text x="67" y="521" font-family="sans-serif" font-size="33" fill="#e9f4ff">지역 · 시간 · 차종 · 기사 복귀 여건 확인</text>'+
 '<text x="66" y="646" font-family="sans-serif" font-size="58" font-weight="900" fill="#103f63">상담 '+escapeXml(phone)+'</text>'+
 '<text x="66" y="710" font-family="sans-serif" font-size="29" fill="#2b5577">예약 요금·배차는 상담 후 확정 · 안내용 이미지</text>'+
 '<text x="66" y="762" font-family="sans-serif" font-size="23" fill="#3c657a">스마트24 전국대리운전 · 자동차탁송</text></svg>';
}
function preview(t,place=null){
 if(!t)return null;
 const local=place&&t.image.startsWith('/keyword-card/')?place:null;
 const image=local?'/keyword-card/'+t.slug+'/'+local.slug+'.svg':t.image;
 return {kind:t.kind,label:(local?local.label+' ':'')+t.label,image,previewImage:image,
 url:local?local.url:t.url,phone:local?local.phone:PHONE,
 description:(local?local.label+' 출발·도착 지역의 기사 배정·차량 인수 가능 여부는 확인 후 안내합니다. ':'')+t.description+' 안내용 이미지이며 실제 운행완료 사진이 아닙니다.'};
}
function intentForPath(pathname,html){
 const p=String(pathname||''),title=(String(html||'').match(/<title>([^<]+)<\/title>/i)||[])[1]||'';
 if(!p||p==='/'||p.startsWith('/blog/')||p.startsWith('/reviews/')||p.startsWith('/region/')||p.startsWith('/fare/')
 ||p.startsWith('/card/')||p.startsWith('/assets/')||p.startsWith('/api/')
 ||p.includes('/recruit/')||/admin/i.test(p))return null;
 // Regional service pages already have their actual locality-aware PNG card, no duplicate.
 if(/^\/(?:daeri|taksong)\/[a-z0-9-/]+\/$/i.test(p)&&!/\/route\//.test(p))return null;
 if(/^\/(?:daeri|taksong)\/route\//.test(p))return p.startsWith('/daeri/')?topicBySlug.get('long-daeri'):topicBySlug.get('long-taksong');
 if(p==='/daeri/')return topicBySlug.get('general-daeri');
 if(p==='/taksong/')return topicBySlug.get('general-taksong');
 const specialRoutes={
  '/special/osaek/':'seoraksan','/special/hangyeryeong/':'seoraksan',
  '/special/baekdamsa/':'seoraksan','/special/namgyori/':'seoraksan',
  '/special/seoraksan/':'seoraksan',
  '/special/jirisan/':'jirisan','/special/seongjung-jongju/':'jirisan',
  '/special/seongdae-jongju/':'jirisan','/special/hwajung-jongju/':'jirisan',
  '/special/hwadae-jongju/':'jirisan','/special/jungsanri/':'jirisan',
  '/special/baekmudong/':'jirisan',
  '/special/national-cycling-tour/':'cycling',
  '/special/pension-daeri/':'pension-daeri','/special/valley-daeri/':'valley-daeri',
  '/special/outskirts-service/':'outskirts-daeri',
  '/special/camping-car-transport/':'campingcar-taksong',
  '/special/truck-transport/':'truck-taksong',
  '/special/24-hour-service/':'night-taksong',
  '/special/baekdudaegan/':'baekdudaegan-taksong'
 };
 if(specialRoutes[p])return topicBySlug.get(specialRoutes[p]);
 if(p==='/special/')return null;
 if(p==='/설악산탁송/'||p==='/special/seoraksan-transport/')return topicBySlug.get('seoraksan');
 if(p==='/지리산탁송/'||p==='/special/jirisan-transport/')return topicBySlug.get('jirisan');
 if(p.startsWith('/special/deogyusan'))return topicBySlug.get('deogyusan');
 if(p.startsWith('/special/cycling')||p.startsWith('/special/national-bicycle'))return topicBySlug.get('cycling');
 if(p.startsWith('/service/corporate/'))return topicBySlug.get('corporate-daeri');
 if(p.startsWith('/service/golf/'))return topicBySlug.get('golf-daeri');
 if(p.startsWith('/service/daily-driver/'))return topicBySlug.get('daily-driver');
 if(p==='/service/long-distance-daeri/')return topicBySlug.get('long-daeri');
 if(p.startsWith('/service/long-distance-taksong/'))return topicBySlug.get('long-taksong');
 if(p.startsWith('/service/heavy-truck-taksong/'))return topicBySlug.get('truck-taksong');
 if(p.startsWith('/business/auction/'))return topicBySlug.get('auction-taksong');
 if(/^\/service\//.test(p))return resolve(title);
 if(/^\/(?:route-taksong|special|business)\//.test(p)){
  const matched=resolve(title);
  if(matched)return matched;
  if(/대리운전/.test(title)&&!/탁송/.test(title))return topicBySlug.get('general-daeri');
  if(/탁송/.test(title)&&!/대리운전/.test(title))return topicBySlug.get('general-taksong');
  return null; // Mixed services must not randomly display the wrong card.
 }
 if(/^\/keywords\/(daeri|taksong)\//.test(p))return topicBySlug.get(p.includes('daeri')?'general-daeri':'general-taksong');
 return null;
}
function section(topic){
 const card=preview(topic);
 if(!card)return '';
 const label=escapeXml(card.label),detail=escapeXml(card.description),href=escapeXml(card.url),image=escapeXml(card.image);
 return '<section id="keyword-intent-dynamic-image" class="keyword-image-auto" aria-label="'+label+' 키워드별 자동 선택 서비스 이미지" data-keyword="'+label+'" data-kind="'+card.kind+'" style="background:#f8fbff;border:1px solid #bdd5eb;padding:16px;border-radius:13px;margin:14px auto;max-width:920px">'+
 '<h2 style="margin:0 0 8px;font-size:clamp(21px,3vw,26px)">'+label+' · 서비스 전용 안내 이미지</h2>'+
 '<p style="margin:0 0 10px">키워드에 맞는 서비스 이미지를 자동 선택했습니다. 이미지를 누르면 크게 볼 수 있습니다.</p>'+
 '<figure style="max-width:670px;margin:auto;text-align:center"><a class="keyword-image-enlarge" href="'+image+'" target="_blank" rel="noopener noreferrer" aria-label="'+label+' 이미지 크게 보기">'+
 '<img src="'+image+'" alt="'+label+' 관련 스마트24 안내 명함 이미지 · '+PHONE+'" width="1200" height="800" loading="eager" decoding="async" fetchpriority="high" style="display:block;width:100%;height:auto;max-width:100%;object-fit:contain;border-radius:12px"></a>'+
 '<figcaption style="font-size:15px;margin-top:8px">'+detail+' <a href="'+href+'">관련 서비스 안내</a> · <a href="'+consult+'">상담 '+PHONE+'</a></figcaption></figure></section>';
}
function enhance(html,path){
 if(!html||!html.includes('</body>')||html.includes('id="keyword-intent-dynamic-image"'))return html;
 // These original pages already contain their own relevant visual or historic fare chart.
 // Inserting another auto-card under H1 pushes fares below the fold and duplicates images.
 const originalVisualPages=new Set([
  '/route-taksong/',
  ...['eastcoast','nakdonggang','geumgang','ocheon','yeongsan','seomjin'].map(x=>'/route-taksong/courses/'+x+'/'),
  '/설악산탁송/','/지리산탁송/','/special/seoraksan-transport/','/special/jirisan-transport/',
  '/special/cycling-trail-transport/','/service/golf/','/service/corporate/','/service/daily-driver/'
 ]);
 if(originalVisualPages.has(path))return html;
 if((path==='/daeri/'&&html.includes('id="national-daeri-business-card"'))||
    (path==='/taksong/'&&html.includes('id="national-taksong-business-card"')))return html; // Already displays the right nationwide service image.
 const intent=intentForPath(path,html);
 if(!intent)return html;
 const text=section(intent);
 // Long-distance pages have a native first-screen phone and a direct quote form.
 // Preserve the keyword card but place it after the booking section, not between H1 and the phone.
 if(['/service/long-distance-daeri/','/service/long-distance-taksong/'].includes(path)&&html.includes('id="long-distance-direct-quote-20261207"')){
  const start=html.indexOf('<section id="long-distance-direct-quote-20261207"');
  const end=start<0?-1:html.indexOf('</section>',start);
  if(end>=0){const after=end+'</section>'.length;return html.slice(0,after)+text+html.slice(after);}
 }
 // Keep the existing H1 first; this is additional navigation and visual context,
 // not a replacement for canonical price tables or the completed-trip proof.
 if(/<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(html))return html.replace(/(<h1\b[^>]*>[\s\S]*?<\/h1>)/i,'$1'+text);
 if(html.includes('<main>'))return html.replace('<main>','<main>'+text);
 return html;
}
module.exports={topics:[...namedTopics,...serviceTopics],resolve,normalizeCompanyKeyword,preview,svg,intentForPath,enhance,section};
