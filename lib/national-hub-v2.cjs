'use strict';
// Separate opt-in for the two national canonical service hubs. Never add alternative URLs.
const {provinces}=require('./homepage-v2.cjs');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(p,n)=>'<a href="'+esc(p)+'">'+esc(n)+'</a>';
// Exact existing sitemap-owned links from the staged depth-two discovery audit.
// Opaque public record identifiers are labels only; no new ride details or fares are asserted.
const preservedDiscovery={
  "daeri": [
    [
      "/activities/",
      "장소·활동별 이용 안내"
    ],
    [
      "/daeri/jeonbuk/jeonju-si/wansan-gu/",
      "전주 완산구 대리운전"
    ],
    [
      "/daeri/route/changwon-woryeong-busan-busanjin/",
      "창원 월영동 → 부산 부산진구 대리운전"
    ],
    [
      "/daeri/route/gwangju-chowol-gonjiam/",
      "광주 초월 → 곤지암 대리운전"
    ],
    [
      "/daeri/route/incheon-samsan-goyang-juyeop/",
      "인천 삼산 → 고양 주엽 대리운전"
    ],
    [
      "/daeri/route/seoul-gangseo-incheon-gyeyang/",
      "서울 강서 → 인천 계양 대리운전"
    ],
    [
      "/places/",
      "장소별 대리운전·탁송 안내"
    ],
    [
      "/reviews/0fcd530e9e13a4d9/",
      "기존 공개 운행후기 0fcd530e"
    ],
    [
      "/reviews/39d4e263e3edd9ea/",
      "기존 공개 운행후기 39d4e263"
    ],
    [
      "/reviews/804482fc3a3b052b/",
      "기존 공개 운행후기 804482fc"
    ],
    [
      "/reviews/80595cf6f57fb714/",
      "기존 공개 운행후기 80595cf6"
    ],
    [
      "/reviews/a8674b9b49eeee7e/",
      "기존 공개 운행후기 a8674b9b"
    ],
    [
      "/reviews/a95d963305cac0ca/",
      "기존 공개 운행후기 a95d9633"
    ],
    [
      "/reviews/c5c878c06e314fd2/",
      "기존 공개 운행후기 c5c878c0"
    ],
    [
      "/reviews/c6d9798fef7730a0/",
      "기존 공개 운행후기 c6d9798f"
    ]
  ],
  "taksong": [
    [
      "/reviews/history/excel-0051/",
      "기존 공개 운행기록 0051"
    ],
    [
      "/reviews/history/excel-0160/",
      "기존 공개 운행기록 0160"
    ],
    [
      "/reviews/history/excel-0220/",
      "기존 공개 운행기록 0220"
    ],
    [
      "/reviews/history/excel-0238/",
      "기존 공개 운행기록 0238"
    ],
    [
      "/reviews/history/excel-0434/",
      "기존 공개 운행기록 0434"
    ],
    [
      "/reviews/history/excel-0774/",
      "기존 공개 운행기록 0774"
    ],
    [
      "/reviews/history/excel-0988/",
      "기존 공개 운행기록 0988"
    ],
    [
      "/reviews/history/excel-1070/",
      "기존 공개 운행기록 1070"
    ],
    [
      "/reviews/history/excel-1077/",
      "기존 공개 운행기록 1077"
    ],
    [
      "/reviews/history/excel-1126/",
      "기존 공개 운행기록 1126"
    ],
    [
      "/reviews/history/excel-1179/",
      "기존 공개 운행기록 1179"
    ],
    [
      "/reviews/history/excel-1404/",
      "기존 공개 운행기록 1404"
    ],
    [
      "/reviews/history/excel-1429/",
      "기존 공개 운행기록 1429"
    ],
    [
      "/reviews/history/excel-1824/",
      "기존 공개 운행기록 1824"
    ],
    [
      "/taksong/route/busan-gijang-gyeongsan/",
      "부산 기장 → 경산 탁송"
    ],
    [
      "/taksong/route/daegu-daemyeong-busan/",
      "대구 대명동 → 부산 탁송"
    ],
    [
      "/taksong/seoul/gangnam-gu/suseo-dong/",
      "서울 강남구 수서동 탁송"
    ]
  ]
};
function legacyDiscovery(kind){const entries=preservedDiscovery[kind]||[];return '<section id="legacy-owned-discovery"><h2>기존 지역·운행자료 상세 연결</h2><details><summary>이전 홈페이지의 지역 안내 및 전체 서비스 공개 운행자료</summary><ul>'+entries.map(([p,n])=>'<li>'+link(p,n)+'</li>').join('')+'</ul></details></section>';}

function render({legacy,kind,cases=[],rideFareUrl}){
 if(!['daeri','taksong'].includes(kind))throw Error('invalid service');
 const headEnd=legacy.indexOf('</head>');if(headEnd<0)throw Error('missing canonical head');
 const head=legacy.slice(0,headEnd);
 const isT=kind==='taksong',label=isT?'자동차탁송':'대리운전';
 const rows=cases.filter(x=>x.service===kind&&/^\/reviews\/verified\/[a-f0-9]{16}\/$/.test(x.path||'')&&/^\d{4}-\d{2}-\d{2}$/.test(x.rideDate||'')&&x.departure&&x.destination&&x.fare&&![x.departure,x.destination].includes('지역 비공개')).slice(0,4);
 const purpose=isT?[
 ['/service/long-distance-taksong/','장거리탁송'],['/special/24-hour-service/','24시탁송·심야 차량예약'],['/service/taksong/','서비스센터 입고·출고'],['/service/taksong-purpose/','차량 인수·인계'],['/business/used-car/','중고차'],['/business/auction/','경매장'],['/business/export-port/','수출·항만'],['/business/rental-car/','렌터카'],['/business/scrapyard/','폐차장'],['/taksong/types/','차종별 탁송'],['/service/heavy-truck-taksong/','화물차·특수차 탁송 비용 및 견적'],['/fare/','자동차탁송 비용 조회'],['/route-taksong/','산행·자전거 종주탁송'],['/taksong/activities/stay/','호텔·모텔·리조트 탁송'],['/taksong/activities/golf/','골프장 차량회수']
 ]:[['/service/long-distance-daeri/','장거리대리운전'],['/service/golf/','골프장대리운전'],['/service/daily-driver/','일일기사'],['/service/corporate/','법인대리운전'],['/service/card-daeri/','카드대리운전 결제 안내'],['/daeri/gangwon/jeongseon-gun/sabuk-eup/','강원랜드·사북대리운전 예약'],['/fare/','대리운전 비용 조회'],['/daeri/tourist-spots/','관광지 대리운전'],['/daeri/activities/stay/','호텔·모텔·리조트 대리운전'],['/daeri/activities/golf/','골프장 대리운전·왕복']];
 const intro=isT?'기사에게 차량을 맡겨 지정한 목적지로 이동하고 차량을 인계하는 서비스입니다.':'기사가 고객의 차량을 운전하여 목적지까지 이동하는 서비스입니다.';
 const steps=isT?['차량 보관 주소와 주차 위치','차종과 정상 주행 가능 여부, 차키 전달 방법','도착지 수령인과 인계 희망 시각']:['차량 주차 위치와 기사 합류 장소','도착지 및 동승·경유·대기 조건','이용 희망 시각과 차종'];
 const recent=rows.length?'<ul>'+rows.map(x=>'<li>'+link(x.path,x.departure+' → '+x.destination)+' · <time datetime="'+esc(x.rideDate)+'">'+esc(x.rideDate)+'</time> · 당시 '+esc(x.fare)+(x.tollIncluded?' (통행료 포함)':'')+(typeof rideFareUrl==='function'?' · '+link(rideFareUrl(x),'같은 방향 예상요금')+' · '+link(rideFareUrl({...x,departure:x.destination,destination:x.departure}),'반대 방향 예상요금'):'')+'</li>').join('')+'</ul>':'';
 const nightCall=isT?'<div id="national-taksong-direct-call-v2"><a href="tel:18114294" aria-label="자동차탁송 전화 예약 1811-4294">자동차탁송 바로 전화예약 1811-4294</a><p>장거리·새벽·심야 차량 이동 상담은 주소 입력 없이 전화로 시작할 수 있습니다. 차량 위치와 차종, 인수·인계 희망 시각을 알려 주세요. 실제 배차와 요금은 상담 후 확인합니다.</p></div>':'<div id="national-daeri-night-call-v2"><a href="tel:18114294" aria-label="지금 대리운전 전화 호출 1811-4294">지금 대리운전 전화하기 1811-4294</a><p>야간·심야·24시 대리운전 상담은 지역 검색이나 요금 입력 없이 전화로 시작할 수 있습니다. 차량 주차 위치와 목적지를 알려 주세요. 상담 접수와 기사 배정은 다르며 즉시 배차를 보장하지 않습니다.</p></div>';
 const seasonal=isT?'':'<section id="year-end-daeri-booking-20261209"><h2>연말연시·송년회·망년회 대리운전 예약</h2><p>12월 송년회·회사 회식이나 1월 신년회가 끝난 뒤 귀가할 때는 차량이 있는 주차장, 출발 희망 날짜와 시각, 도착지를 알려 주세요. 자정을 넘기는 예약은 다음 날 날짜를 함께 확인합니다. 여러 대의 차량은 각각의 출발 순서와 목적지를 정해 미리 상담하고, 장거리 심야 귀가는 경유·통행료와 기사 복귀 조건을 확인합니다.</p><p>'+link('tel:18114294','연말연시 대리운전 전화예약 1811-4294')+' · '+link('/service/corporate/#corporate-year-end-booking-20261209','송년회·신년회 법인 단체예약')+' · '+link('/service/long-distance-daeri/','심야·새벽 장거리대리운전')+'</p><p>상담 접수와 실제 기사 배정은 구분됩니다. 예약 가능 여부와 최종 요금은 이용 조건에 따라 확인합니다.</p></section>';
 const quickBooking=isT?'':'<nav id="national-daeri-quick-reservation-20261212" aria-label="대리운전 예약 유형 바로 선택"><p><strong>예약 유형 바로 선택</strong></p><div class="v2-grid">'+[['/service/corporate/#corporate-year-end-booking-20261209','송년회·망년회 단체예약'],['/service/corporate/#corporate-card-daeri-20261210','법인카드대리운전'],['/service/long-distance-daeri/','전국 장거리대리운전'],['/special/24-hour-service/','심야·새벽·24시대리운전']].map(([p,n])=>link(p,n)).join('')+'</div></nav>';
 const quote='<form id="national-hub-fare-v2" action="/fare/" method="get"><input type="hidden" name="service" value="'+kind+'"><input type="hidden" name="auto" value="1"><label>출발지<input required name="from" maxlength="150"></label><label>도착지<input required name="to" maxlength="150"></label><button type="submit">예상요금 조회</button></form>';
 return head+'<style id="compact-national-hub-style">body{margin:0;color:#172b42;background:#fff;font:16px/1.65 system-ui,"Malgun Gothic",sans-serif}*{box-sizing:border-box}header,main,footer{max-width:1100px;margin:auto;padding:16px 20px}section{padding:24px 0;border-bottom:1px solid #d5e0eb}h1{font-size:clamp(26px,4vw,40px);line-height:1.3}h2{font-size:23px}a{color:#174b80}form,.v2-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));align-items:end}form label{font-weight:700}input,button{display:block;width:100%;min-width:0;min-height:48px;border:1px solid #91aac5;border-radius:8px;padding:10px;font:inherit}button{background:#174b80;color:white;font-weight:bold;cursor:pointer}.v2-grid a{display:block;border:1px solid #d5e0eb;padding:12px;border-radius:8px;text-decoration:none;overflow-wrap:anywhere}#national-daeri-night-call-v2>a,#national-taksong-direct-call-v2>a{display:flex;align-items:center;justify-content:center;min-height:56px;padding:12px;background:#166534;color:#fff;border-radius:8px;font-size:20px;font-weight:800;text-align:center;text-decoration:none}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #e5a329;outline-offset:2px}@media(max-width:550px){form{grid-template-columns:1fr}.v2-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style></head><body><header>'+link('/','전국대리운전')+' · '+link('tel:18114294','1811-4294 상담')+'</header><main id="national-hub-v2"><section><h1>전국 '+label+' 요금조회·예약 안내</h1><p>'+intro+' 출발지·도착지 및 차량 조건을 확인해 상담합니다.</p>' +nightCall+quote+quickBooking+require('./priority-booking-nav-20261215.cjs').render(kind)+'<p>예상요금은 참고용입니다. 실제 배차와 요금은 이용 시각, 이동 거리, 기사 접근·복귀 및 통행료에 따라 상담 후 확인합니다.</p></section>'+seasonal+'<section><h2>이용 목적별 '+label+'</h2><div class="v2-grid">'+purpose.map(([p,n])=>link(p,n)).join('')+'</div></section><section><h2>전국 17개 시·도 '+label+'</h2><div class="v2-grid">'+provinces.map(([n,p])=>link('/'+kind+'/'+p+'/',n+' '+label)).join('')+'</div><p>'+link('/region/','전체 시·군·구·읍·면·동 검색')+' · '+link('/fare/routes/','전국 구간별 요금 안내')+' · '+link('/coverage/','전국 서비스 지역')+'</p><form action="/region/" method="get"><input type="hidden" name="service" value="'+kind+'"><label>지역명<input name="q" required maxlength="75"></label><button>지역 검색</button></form></section><section id="national-'+kind+'-completed-cases"><h2>실제 완료 운행기록</h2><p>공개 완료 기록의 날짜와 구간, 당시 요금입니다. 현재 견적과는 구분합니다. 반대 방향은 별도 예상요금 조회이며 반대 방향의 완료 실적을 뜻하지 않습니다.</p>'+recent+'<p>'+link('/reviews/history/?kind='+kind,'서비스별 실제 운행기록 전체')+' · '+link('/reviews/verified/','검증된 운행후기')+'</p></section><section id="reservation-guide"><h2>예약 전 준비사항</h2><ol>'+steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><h3>야간이나 장거리는 바로 배차되나요?</h3><p>지역과 시간에 따른 기사 수급을 확인해야 합니다. 특히 외곽이나 장거리 이동은 일정이 확정되면 미리 상담하는 것이 좋습니다.</p><p>'+link('tel:18114294','1811-4294 예약 상담')+'</p></section><section><h2>상세 서비스 및 지역 안내</h2><p>'+link(isT?'/daeri/':'/taksong/',isT?'대리운전 안내':'자동차탁송 안내')+' · '+link('/blog/','기존 블로그·지역별 안내')+' · '+link('/region/','전국 지역 안내')+' · '+link('/fare/','요금조회')+'</p></section>'+legacyDiscovery(kind)+'</main><footer>'+link('/','전국대리운전 홈페이지')+' · '+link('tel:18114294','1811-4294')+'</footer><script>document.getElementById("national-hub-fare-v2").addEventListener("submit",()=>{try{sessionStorage.setItem("smart24_explicit_quote_submit",String(Date.now()))}catch(_){}});</script></body></html>';
}
module.exports={render,preservedDiscovery};
