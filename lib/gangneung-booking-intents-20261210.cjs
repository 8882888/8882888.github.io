'use strict';
// Existing canonical city pages only: distinguish passengers from vehicle-only movement.
const routes=['/daeri/gangwon/gangreung-si/','/taksong/gangwon/gangreung-si/'];
const marker='gangneung-booking-intents-20261210';

const quickMarker='gangneung-fare-route-choices-20261227';
const routeChoices={
 daeri:[
  ['경포해변 → 주문진항','강릉 경포해변','강릉 주문진항'],
  ['안목해변 → 강릉역','강릉 안목해변','강릉역'],
  ['주문진항 → 서울역','강릉 주문진항','서울역']
 ],
 taksong:[
  ['강릉역 → 서울역','강릉역','서울역'],
  ['서울역 → 강릉역','서울역','강릉역'],
  ['경포해변 → 원주역','강릉 경포해변','원주역'],
  ['주문진항 → 서울역','강릉 주문진항','서울역']
 ]
};
function quickRoutes(kind){
 const service=kind==='daeri'?'대리운전':'자동차탁송';
 return '<aside id="'+quickMarker+'" aria-labelledby="'+quickMarker+'-title" style="margin:12px 0;padding:12px;background:#f4f8ff;border:1px solid #bfd5eb;border-radius:10px"><h3 id="'+quickMarker+'-title" style="margin:0 0 8px">강릉 '+service+' 구간별 예상요금 빠른 조회</h3><p>아래는 상담 가능한 경로의 예시입니다. '+(kind==='daeri'?'고객이 함께 타는 편도 이동':'자동차만 인수·인계하는 편도 이동')+' 기준으로, 실제 주차 주소와 목적지로 바꾼 뒤 직접 조회하세요. 완료 운행기록이나 확정 요금이 아닙니다.</p><nav aria-label="강릉 '+service+' 경로 입력 예시" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px">'+routeChoices[kind].map(([label,from,to])=>'<a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(from)+'&amp;to='+encodeURIComponent(to)+'" style="display:flex;align-items:center;justify-content:center;text-align:center;box-sizing:border-box;min-height:48px;padding:8px;background:white;color:#174b80;border:1px solid #9ab6d4;border-radius:8px;font-weight:700">'+label+' 요금조회</a>').join('')+'</nav><p style="margin:8px 0 0"><a href="tel:18114294">주소 입력 없이 전화상담 1811-4294</a></p></aside>';
}
// Exact published, verified source records; do not expose unpublished rides.
const {identifier}=require('./published-case-feed');
const published=require('../data/published-ride-case-ids.json');
const verified=require('../data/verified-ride-publication-queue.json');
const evidenceIds={daeri:['3af441153b9bd30b'],taksong:['889edf04de8539bf','55ad961680c15221']};
const esc=x=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function realEvidence(kind,html){
 const rows=evidenceIds[kind].map(id=>{
  const x=verified.find(r=>r.verified===true&&r.status==='completed'&&r.service===kind&&identifier(r)===id);
  return x&&published.some(p=>p.id===id&&p.service===kind)?{id,x}:null;
 }).filter(Boolean).filter(({id})=>!html.includes('href="/reviews/verified/'+id+'/"'));
 if(!rows.length)return '';
 const items=rows.map(({id,x})=>{
  const url='/fare/?service='+kind+'&amp;from='+encodeURIComponent(x.departure)+'&amp;to='+encodeURIComponent(x.destination);
  return '<li><a href="/reviews/verified/'+id+'/">'+esc(x.departure)+' → '+esc(x.destination)+'</a> · '+esc(x.date)+' 당시 '+esc(x.fare)+(Number.isFinite(x.recordedDistanceKm)?' · 기록거리 '+esc(x.recordedDistanceKm)+'km':'')+(x.conditions?.includes('통행료 포함')?' · 통행료 포함 표기':'')+' · <a href="'+url+'">현재 구간 예상요금 조회</a></li>';
 }).join('');
 return '<aside id="gangneung-source-fare-examples-20270101"><h3>강릉 '+(kind==='daeri'?'대리운전':'자동차탁송')+' 실제 완료 운행과 당시 요금</h3><ul>'+items+'</ul><p>과거 완료 운행 기록이며 현재 확정요금 또는 동일 금액 배차 보장이 아닙니다.</p></aside>';
}
function enhance(html,route){
 if(!routes.includes(route)||typeof html!=='string'||html.includes('id="'+marker+'"'))return html;
 const daeri=route===routes[0],kind=daeri?'daeri':'taksong';
 // Keep existing primary form and its inline result intact. Presets only prefill the calculator.
 const primaryForm=/<form\b[^>]*\bid="regional-direct-route-quote-20261107"[^>]*>/;
 if(primaryForm.test(html)&&!html.includes('id="'+quickMarker+'"'))html=html.replace(primaryForm,form=>quickRoutes(kind)+form);
 const detail=daeri
  ?'<h2>강릉대리운전 요금조회 · 지금 귀가와 장거리 예약</h2><h3>경포·안목·교동·주문진 야간 귀가</h3><p>경포해변 음식점이나 안목 카페, 교동 회식 장소에서 차량 주차장이 따로 있다면 기사에게 실제 차량 위치와 출차구를 알려 주세요. 송년회·망년회 종료 후 귀가할 경우 지금 출발하는 요청과 희망 시간 예약을 구분합니다.</p><h3>강릉에서 서울·수도권 장거리대리운전</h3><p>고객이 차량에 함께 타는 편도 이동은 하차 주소, 동승 인원, 경유·휴게소 대기, 통행료와 기사 복귀 조건을 상담합니다. 법인카드·개인카드 결제 및 증빙 제공 가능 여부는 예약 전 확인합니다.</p>'
  :'<h2>강릉 자동차탁송 비용조회 · 전국 장거리 차량회수</h2><h3>강릉역 KTX 이용 전후 차량만 이동</h3><p>기차로 이동하는 고객은 실제 차량 주차장과 열쇠 인계자, 출차 가능 시간, 목적지 수령 시각을 각각 알려 주세요. 강릉역은 위치 참고점이며 역 승하차 구역을 차량 인수 장소로 지정하지 않습니다.</p><h3>경포·주문진 숙박차량 회수와 렌터카 반납</h3><p>숙소 퇴실 뒤 차량을 다른 시도로 보내거나 렌터카를 지정 반납점에 이동할 때 차량의 정상 주행 여부, 업체 승인, 외관 검수와 키 전달 조건을 확인합니다. 차량만 이동하는 로드탁송과 고객 동승 대리운전을 구분합니다.</p><h3>주문진항·경포해변·안목해변 출발 장거리탁송</h3><p>주문진항에서는 항구 이름만 입력하지 말고 실제 차량이 있는 주차장과 출차 가능 시간을 확인하세요. 경포·안목 숙박 및 관광 차량은 객실 퇴실 시각과 열쇠를 건넬 사람, 도착지 수령 가능 시간을 구분합니다. 서울·수도권 등 장거리 자동차탁송 비용은 실제 인수지와 도착지 도로거리, 통행료와 기사 복귀 조건으로 상담합니다.</p><p>출발 지역별 안내: <a href="/taksong/gangwon/gangreung-si/jumunjin-eup/">주문진탁송</a> · <a href="/taksong/gangwon/gangreung-si/gangmun-dong/">강문동탁송</a> · <a href="/taksong/gangwon/gangreung-si/gyeonso-dong/">견소동탁송</a></p>';
 const links=daeri
  ?'<a href="/daeri/gangwon/gangreung-si/fare/">강릉대리운전 요금 안내</a> · <a href="/daeri/gangwon/gangreung-si/long-distance/">강릉 장거리대리운전</a> · <a href="/service/corporate/">법인대리운전</a> · <a href="/service/card-daeri/">카드대리운전 결제 안내</a> · <a href="'+routes[1]+'">자동차만 이동할 때 강릉탁송</a>'
  :'<a href="/taksong/gangwon/gangreung-si/fare/">강릉탁송 요금 안내</a> · <a href="/taksong/gangwon/gangreung-si/handover/">강릉 차량 인수인계</a> · <a href="/service/long-distance-taksong/">전국 장거리탁송</a> · <a href="/business/rental-car/">렌터카 반납탁송</a> · <a href="/route-taksong/courses/eastcoast/">동해안자전거길 종주탁송·인증센터 차량회수</a> · <a href="'+routes[0]+'">고객 동승 강릉대리운전</a>';
 const quote='/fare/?service='+kind+'&amp;from='+encodeURIComponent('강원특별자치도 강릉시');
 const block='<section id="'+marker+'">'+detail+realEvidence(kind,html)+'<p>현재 확정 요금과 기사 배차 여부는 실제 요청 조건에 따라 달라집니다.</p><p><a href="tel:18114294" class="cta" style="display:inline-flex;align-items:center;min-height:48px;padding:0 12px">전화 예약 1811-4294</a> · <a href="'+quote+'">강릉 출발 예상요금 조회</a></p><nav aria-label="강릉 서비스 예약 안내">'+links+'</nav></section>';
 return html.includes('</main>')?html.replace('</main>',block+'</main>'):html.replace('</body>',block+'</body>');
}
module.exports={enhance,routes,marker};
