'use strict';
// Seasonal customer guidance on existing canonical pages only; no invented fares or dispatch guarantees.
const routes=new Set(['/','/daeri/','/taksong/','/service/long-distance-daeri/','/service/long-distance-taksong/','/service/corporate/']);
function enhance(html,route){
 if(!routes.has(route)||typeof html!=='string'||html.includes('id="year-end-long-distance-20261208"'))return html;
 const taksong=route==='/taksong/'||route==='/service/long-distance-taksong/';
 const title=taksong?'연말연시 전국 장거리탁송 예약·차량 인수인계':'연말연시 대리운전 · 송년회·신년회·장거리 귀가 예약';
 const body=taksong?'<p>연말 휴가, 연휴 고향 방문, 렌터카 반납, 법인차량 회송으로 자동차만 다른 지역에 보내는 경우 장거리 로드탁송을 상담합니다. 고객 동승 이동은 장거리대리운전으로 구분합니다.</p><p>차종, 정상 주행 여부, 인수 주차장, 차키 담당자, 도착지 수령 시각과 통행료 포함 여부를 확인하세요. 연휴에는 정비센터·사업장 출입 가능 시간과 기사 복귀 조건도 미리 협의합니다.</p>':'<p>2026년 12월 송년회·망년회·회식·크리스마스 모임과 2027년 1월 신년회 이후 귀가를 위한 대리운전 예약 안내입니다. 서울·경기·인천과 부산·대구·울산·광주·대전·세종 등 시도 간 이동은 전국 장거리대리운전으로 상담합니다.</p><p>야간·심야·새벽 또는 24시 대리운전 문의는 희망 출발 시각과 차량 주차 위치, 최종 하차지, 경유·대기 여부를 알려 주세요. 법인 단체 회식은 차량마다 목적지와 종료 시각, 법인카드 결제 조건을 구분해 예약합니다.</p>';
 const kind=taksong?'taksong':'daeri';
 const section='<section id="year-end-long-distance-20261208"><h2>'+title+'</h2>'+body+'<p>연말연시 집중 시간에는 기사 수급과 복귀 교통편에 따라 실제 배차 및 요금이 달라질 수 있습니다. 미리 상담하되 즉시 배차나 고정 요금을 보장하지 않습니다.</p><p><a class="cta" href="tel:18114294" style="display:inline-flex;align-items:center;min-height:48px;padding:0 12px">전화 예약 1811-4294</a> · <a href="/fare/?service='+kind+'">출발·도착 예상요금 조회</a> · <a href="/reviews/?owner=20261129&amp;kind='+kind+'">실제 완료 운행기록</a></p><p><a href="/service/long-distance-daeri/">전국 장거리대리운전</a> · <a href="/service/long-distance-taksong/">전국 장거리자동차탁송</a> · <a href="/service/corporate/">법인 회식 대리운전</a></p></section>';
 // Preserve first-screen call controls and place seasonal guidance after the primary content.
 return html.includes('</main>')?html.replace('</main>',section+'</main>'):html.replace('</body>',section+'</body>');
}
module.exports={enhance};
