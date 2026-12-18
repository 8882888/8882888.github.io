'use strict';
// Seasonal customer guidance on existing canonical pages only; no invented fares or dispatch guarantees.
const routes=new Set(['/','/daeri/','/taksong/','/service/long-distance-daeri/','/service/long-distance-taksong/','/service/corporate/','/special/24-hour-service/','/daeri/seoul/gangnam-gu/']);
// Calendar copy uses Korean local dates, not fabricated live demand or fixed dispatch promises.
function seasonalCallNote(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',month:'2-digit',weekday:'short'}).formatToParts(now).map(p=>[p.type,p.value]));
 if(parts.month==='01')return '1월 신년회 · 야간·새벽 대리운전 예약';
 if(parts.month!=='12')return '';
 return parts.weekday==='Wed'?'12월 수요일 송년회·망년회 · 오늘 저녁·심야 대리운전 예약':'12월 송년회·망년회 · 오늘 저녁·심야 대리운전 예약';
}
function enhance(html,route,now=new Date()){
 if(!routes.has(route)||typeof html!=='string'||html.includes('id="year-end-long-distance-20261208"'))return html;
 const seasonal=seasonalCallNote(now);
 if(route==='/'&&seasonal){
  const intro='<p>전국대리운전 예약 · 심야 귀가 · 장거리 이동 · 골프장·법인·일일기사 · 차량탁송</p>';
  html=html.replace(intro,'<p><strong>'+seasonal+'</strong> · 장거리·법인 회식 귀가 상담</p>');
 }
 const taksong=route==='/taksong/'||route==='/service/long-distance-taksong/'||route==='/special/24-hour-service/';
 const title=route==='/special/24-hour-service/'?'전국 24시탁송 · 연말연시 야간·새벽 자동차탁송 예약':taksong?'연말연시 전국 장거리탁송 예약·차량 인수인계':'연말연시 대리운전 · 송년회·신년회·장거리 귀가 예약';
 const body=taksong?'<p>연말 휴가, 연휴 고향 방문, 렌터카 반납, 법인차량 회송으로 자동차만 다른 지역에 보내는 경우 장거리 로드탁송을 상담합니다. 고객 동승 이동은 장거리대리운전으로 구분합니다.</p><p>차종, 정상 주행 여부, 인수 주차장, 차키 담당자, 도착지 수령 시각과 통행료 포함 여부를 확인하세요. 연휴에는 정비센터·사업장 출입 가능 시간과 기사 복귀 조건도 미리 협의합니다.</p>':'<p>2026년 12월 송년회·망년회·회식·크리스마스 모임과 2027년 1월 신년회 이후 귀가를 위한 대리운전 예약 안내입니다. 서울·경기·인천과 부산·대구·울산·광주·대전·세종 등 시도 간 이동은 전국 장거리대리운전으로 상담합니다.</p><p>야간·심야·새벽 또는 24시 대리운전 문의는 희망 출발 시각과 차량 주차 위치, 최종 하차지, 경유·대기 여부를 알려 주세요. 법인 단체 회식은 차량마다 목적지와 종료 시각, 법인카드 결제 조건을 구분해 예약합니다.</p>';
 const intent={
  '/':'<p>연말연시 이동은 고객이 차에 함께 타는 전국대리운전과 자동차만 보내는 전국탁송을 구분해 문의하세요. 지금 출발하는 심야 귀가와 다음 날 새벽 차량 회수는 예약 시각을 각각 알려 주세요.</p>',
  '/daeri/':'<h3>송년회·망년회·신년회 대리운전 전화 호출</h3><p>전국대리운전 예약은 출발 지역과 도착 지역이 달라도 하나의 상담으로 요청할 수 있습니다. 회식 장소와 실제 차량 주차장이 다르면 주차층과 출차구를 먼저 알려 주세요. 같은 회식에서 여러 대가 출발할 때는 차량마다 귀가 주소와 희망 출발시각을 정하고 카드 결제와 영수증 필요 여부를 확인합니다. 크리스마스와 12월 31일 자정 전후에는 모임 종료 예정시각으로 사전예약을 상담할 수 있습니다.</p>',
  '/service/long-distance-daeri/':'<h3>전국 장거리대리운전 편도·왕복 예약</h3><p>서울·경기·인천에서 지방으로 귀가하거나 부산·대구·울산·광주·대전에서 수도권으로 이동하는 연말 일정은 정확한 출발지와 최종 하차지, 동승 인원, 휴게소 경유 및 왕복 여부를 구분합니다. 새벽 도착 후 기사 복귀 교통과 통행료 포함 범위를 확인한 뒤 예약을 협의하세요.</p>',
  '/taksong/':'<h3>연휴 전후 전국 자동차탁송</h3><p>고향 방문 후 차량만 집으로 보내거나 공항·숙소·렌터카 업체에서 자동차를 회수할 경우 출차 승인과 도착지 인수 가능 시각을 확인합니다. 24시탁송 상담은 차량의 정상 주행 여부와 야간 키 전달 조건부터 구분합니다.</p>',
  '/service/long-distance-taksong/':'<h3>연말연시 장거리 차량 이동 예약</h3><p>다른 시·도로 차량만 보내는 편도 탁송은 수령인이 실제로 차량을 받을 시간과 주차 공간을 먼저 정합니다. 연휴 고속도로 이동은 예상 도착 시각과 통행료·주차비 부담 조건을 견적에서 확인하고, 도착 후 외관과 계기판 상태를 인수자와 확인합니다.</p>',
  '/service/corporate/':'<h3>법인 송년회·신년회 단체 대리운전</h3><p>회사 담당자가 여러 차량을 예약할 때 직원별 귀가 방향과 차량 위치를 정리하고 회식 종료 시각이 달라지면 변경 내용을 접수합니다. 법인카드 사용, 증빙 수령과 비용 승인 방식은 사전에 협의합니다.</p>',
  '/special/24-hour-service/':'<h3>24시간 자동차탁송 문의와 새벽 예약 조건</h3><p>야간 출고·새벽 공항 차량 회수·연휴 렌터카 반납처럼 차량만 이동하는 요청은 인수 장소의 출입 가능 시각, 키 전달 권한, 도착지 담당자 연락 가능 시간을 확인합니다. 운행이 어려운 차량은 일반 로드탁송과 다른 운송 방법을 상담해야 합니다. 24시 문의와 실제 기사 배정 가능 시각은 구분합니다.</p>'
 }[route]||'';
 const commercialFocus={
  '/daeri/seoul/gangnam-gu/':'<h3>강남대리운전 · 강남역·역삼·삼성·청담·압구정 연말 귀가</h3><p>강남에서 송년회, 법인 회식이나 저녁 업무 모임을 마친 뒤 귀가할 때는 실제 차량 주차장 주소와 기사 합류 지점을 알려 주세요. 강남역 일대, 테헤란로 업무시설, 삼성동, 청담동, 압구정동 등에서 서울·경기·인천으로 이동하거나 지방까지 장거리로 귀가하는 일정도 상담합니다. 프리미엄 기사 조건과 법인카드 결제, 차량별 예약은 제공 가능 여부를 사전에 확인합니다.</p><p><a href="/fare/?service=daeri&amp;from=%EC%84%9C%EC%9A%B8%20%EA%B0%95%EB%82%A8%EA%B5%AC">강남 출발 예상요금 조회</a></p>',
  '/service/long-distance-daeri/':'<h3>강남·수도권 출발 전국 장거리대리운전 예약</h3><p>강남·서초·송파에서 경기·인천 또는 충청·강원·전라·경상권으로 이동할 때 고객이 동승하는 편도·왕복 일정을 상담합니다. 지방에서 서울 강남으로 돌아오는 일정도 실제 출발지와 하차 주소를 기준으로 접수합니다. 송년회 이후 심야 출발과 다음 날 새벽 출발을 구분하고 경유·대기, 통행료와 기사 복귀 조건을 확인하세요.</p>',
  '/service/long-distance-taksong/':'<h3>전국 장거리탁송 · 강남·수도권과 지방 간 자동차 이동</h3><p>연말연시 고객이 동승하지 않고 자동차만 보내는 경우 강남과 부산·대구·울산·광주·대전·강원 등 지역 간 로드탁송을 상담합니다. 중고차 거래, 렌터카·사고대차 회수, 법인차량 이동과 정비센터 입출고는 차량의 정상 운행 여부 및 인수·인계 권한을 먼저 확인합니다. 출발일, 수령 가능 시간, 통행료와 기사 복귀 비용을 포함한 견적 조건을 확인하세요.</p>'
 }[route];
 const focus= commercialFocus?'<div id="gangnam-national-distance-booking-20261209">'+commercialFocus+'<p><a href="/daeri/seoul/gangnam-gu/">강남대리운전 예약</a> · <a href="/service/long-distance-daeri/">전국 장거리대리운전</a> · <a href="/service/long-distance-taksong/">전국 장거리자동차탁송</a></p></div>':'';
 const kind=taksong?'taksong':'daeri';
 const seasonalLead=seasonal&&(!taksong||route==='/special/24-hour-service/')?'<p><strong>'+seasonal+'</strong> — 회식 종료 후 바로 귀가하려면 전화로 출발지와 목적지를 알려 주세요. 모임 중이라면 희망 출발 시각으로 미리 상담하세요.</p>':'';
 const fareGuide=seasonal&&!taksong?'<div id="year-end-daeri-fare-20261218"><h3>연말연시 대리운전 요금 조회 · 송년회·신년회·카드결제</h3><p>12월 24~25일, 12월 31일 자정 전후와 1월 1일 새벽에는 출발지·도착지·희망 출발시각으로 예상요금을 조회하고 실제 예약금액을 전화로 확인하세요.</p><ul><li>시내 귀가: 실제 차량 위치와 최종 하차지</li><li>장거리 귀가: 시도 간 이동, 통행료 및 기사 복귀 조건</li><li>경유·대기: 경유지와 예상 대기시간</li><li>카드·법인 회식: 결제 가능 조건과 영수증 확인</li></ul><p><a href="/fare/?service=daeri">연말연시 대리운전 예상요금 조회</a> · <a href="/service/card-daeri/">카드대리운전 안내</a> · <a href="tel:18114294">요금 상담 1811-4294</a></p></div>':'';
 const section='<section id="year-end-long-distance-20261208"><h2>' +title+'</h2>' +seasonalLead+fareGuide+body+intent+focus+'<p>연말연시 집중 시간에는 기사 수급과 복귀 교통편에 따라 실제 배차 및 요금이 달라질 수 있습니다. 미리 상담하되 즉시 배차나 고정 요금을 보장하지 않습니다.</p><p><a class="cta" href="tel:18114294" style="display:inline-flex;align-items:center;min-height:48px;padding:0 12px">전화 예약 1811-4294</a> · <a href="/fare/?service='+kind+'">출발·도착 예상요금 조회</a> · <a href="/reviews/?owner=20261129&amp;kind='+kind+'">실제 완료 운행기록</a></p><p><a href="/service/long-distance-daeri/">전국 장거리대리운전</a> · <a href="/service/long-distance-taksong/">전국 장거리자동차탁송</a> · <a href="/service/corporate/">법인 회식 대리운전</a> · <a href="/special/24-hour-service/">전국 24시탁송·새벽 차량탁송</a> · <a href="/daeri/">전국대리운전 요금조회·24시 전화예약</a></p></section>';
 // Preserve first-screen call controls and place seasonal guidance after the primary content.
 return html.includes('</main>')?html.replace('</main>',section+'</main>'):html.replace('</body>',section+'</body>');
}
module.exports={enhance,seasonalCallNote};
