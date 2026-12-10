'use strict';
// Existing canonical city pages only: distinguish passengers from vehicle-only movement.
const routes=['/daeri/gangwon/gangreung-si/','/taksong/gangwon/gangreung-si/'];
const marker='gangneung-booking-intents-20261210';
function enhance(html,route){
 if(!routes.includes(route)||typeof html!=='string'||html.includes('id="'+marker+'"'))return html;
 const daeri=route===routes[0],kind=daeri?'daeri':'taksong';
 const detail=daeri
  ?'<h2>강릉대리운전 요금조회 · 지금 귀가와 장거리 예약</h2><h3>경포·안목·교동·주문진 야간 귀가</h3><p>경포해변 음식점이나 안목 카페, 교동 회식 장소에서 차량 주차장이 따로 있다면 기사에게 실제 차량 위치와 출차구를 알려 주세요. 송년회·망년회 종료 후 귀가할 경우 지금 출발하는 요청과 희망 시간 예약을 구분합니다.</p><h3>강릉에서 서울·수도권 장거리대리운전</h3><p>고객이 차량에 함께 타는 편도 이동은 하차 주소, 동승 인원, 경유·휴게소 대기, 통행료와 기사 복귀 조건을 상담합니다. 법인카드·개인카드 결제 및 증빙 제공 가능 여부는 예약 전 확인합니다.</p>'
  :'<h2>강릉 자동차탁송 비용조회 · 전국 장거리 차량회수</h2><h3>강릉역 KTX 이용 전후 차량만 이동</h3><p>기차로 이동하는 고객은 실제 차량 주차장과 열쇠 인계자, 출차 가능 시간, 목적지 수령 시각을 각각 알려 주세요. 강릉역은 위치 참고점이며 역 승하차 구역을 차량 인수 장소로 지정하지 않습니다.</p><h3>경포·주문진 숙박차량 회수와 렌터카 반납</h3><p>숙소 퇴실 뒤 차량을 다른 시도로 보내거나 렌터카를 지정 반납점에 이동할 때 차량의 정상 주행 여부, 업체 승인, 외관 검수와 키 전달 조건을 확인합니다. 차량만 이동하는 로드탁송과 고객 동승 대리운전을 구분합니다.</p>';
 const links=daeri
  ?'<a href="/daeri/gangwon/gangreung-si/fare/">강릉대리운전 요금 안내</a> · <a href="/daeri/gangwon/gangreung-si/long-distance/">강릉 장거리대리운전</a> · <a href="/service/corporate/">법인대리운전</a> · <a href="/daeri/#national-card-daeri-20261210">카드대리운전 결제 안내</a> · <a href="'+routes[1]+'">자동차만 이동할 때 강릉탁송</a>'
  :'<a href="/taksong/gangwon/gangreung-si/fare/">강릉탁송 요금 안내</a> · <a href="/taksong/gangwon/gangreung-si/handover/">강릉 차량 인수인계</a> · <a href="/service/long-distance-taksong/">전국 장거리탁송</a> · <a href="/business/rental-car/">렌터카 반납탁송</a> · <a href="'+routes[0]+'">고객 동승 강릉대리운전</a>';
 const quote='/fare/?service='+kind+'&amp;from='+encodeURIComponent('강원특별자치도 강릉시');
 const block='<section id="'+marker+'">'+detail+'<p>현재 확정 요금과 기사 배차 여부는 실제 요청 조건에 따라 달라집니다.</p><p><a href="tel:18114294" class="cta" style="display:inline-flex;align-items:center;min-height:48px;padding:0 12px">전화 예약 1811-4294</a> · <a href="'+quote+'">강릉 출발 예상요금 조회</a></p><nav aria-label="강릉 서비스 예약 안내">'+links+'</nav></section>';
 return html.includes('</main>')?html.replace('</main>',block+'</main>'):html.replace('</body>',block+'</body>');
}
module.exports={enhance,routes,marker};
