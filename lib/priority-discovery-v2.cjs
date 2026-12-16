'use strict';
// Keep source-backed priority routes discoverable without recreating keyword landing pages.
const groups=[
  {
    "id": "region-priority",
    "heading": "주요 도시·혁신도시 안내",
    "links": [
      [
        "/taksong/busan/gijang-gun/",
        "기장탁송"
      ],
      [
        "/daeri/gyeongnam/changwon-si/",
        "창원대리운전"
      ],
      [
        "/taksong/gyeongnam/changwon-si/",
        "창원탁송"
      ],
      [
        "/daeri/gangwon/sokcho-si/",
        "속초대리운전"
      ],
      [
        "/taksong/gangwon/sokcho-si/",
        "속초탁송"
      ],
      [
        "/daeri/gangwon/wonju-si/",
        "원주대리운전"
      ],
      [
        "/taksong/gangwon/wonju-si/",
        "원주탁송"
      ],
      [
        "/taksong/gyeongbuk/gimcheon-si/",
        "김천탁송"
      ],
      [
        "/region/innovation-cities/",
        "전국 혁신도시"
      ],
      ["/daeri/incheon/ganghwa-gun/ganghwa-eup/gapgot-ri/","강화 갑곳리 대리운전"],
      ["/find/","지역·서비스 검색"]
    ]
  },
  {
    "id": "verified-evidence",
    "heading": "공개 운행기록과 전문 서비스",
    "links": [
      [
        "/reviews/completed-calls-20261114/",
        "완료 운행기록"
      ],
      [
        "/reviews/integrated-20261114/",
        "통합 운행기록"
      ],
      [
        "/routes/reviewed/",
        "실제 운행구간"
      ],
      [
        "/special/24-hour-service/",
        "24시간·새벽 상담"
      ],
      [
        "/special/national-cycling-tour/",
        "국토종주 자전거길"
      ],
      [
        "/service/heavy-truck-taksong/",
        "대형 화물차탁송"
      ],
      [
        "/business/",
        "기업 차량 이동"
      ],
      [
        "/blog/archive/",
        "기존 상세 안내"
      ]
    ]
  },
{"id":"night-and-regional-booking","heading":"야간·장거리·지역 전문 대리운전","links":[["/service/long-distance-daeri/","전국 장거리대리운전"],["/service/corporate/","법인·단체·법인카드대리운전"],["/service/daily-driver/","왕복·일일기사"],["/service/golf/","골프장대리운전"],["/special/24-hour-service/","24시·심야·새벽 예약"],["/daeri/gangwon/jeongseon-gun/gohan-eup/","고한·하이원대리운전"],["/daeri/gangwon/jeongseon-gun/","정선대리운전"],["/daeri/incheon/ganghwa-gun/gyodong-myeon/","교동도대리운전"]]},
{"id":"specialized-vehicle-booking","heading":"정비·사업용 차량 전문 탁송","links":[["/service/taksong-purpose/","정비·자동차검사 차량 이동"],["/business/rental-car/","렌터카·사고대차탁송"],["/business/used-car/","중고차·매매단지탁송"],["/business/auction/","자동차경매장탁송"],["/business/export-port/","수출차량·항만탁송"],["/service/aerial-work-truck-taksong/","고소작업차탁송"],["/service/ladder-truck-taksong/","사다리차탁송"]]},
{"id":"cycling-course-booking","heading":"자전거길 정방향·역방향 차량회수","links":[["/route-taksong/","전국 자전거길 정·역코스"],["/route-taksong/courses/eastcoast/","동해안자전거길탁송"],["/route-taksong/courses/yeongsan/","영산강자전거길탁송"],["/route-taksong/courses/seomjin/","섬진강자전거길탁송"],["/route-taksong/courses/geumgang/","금강자전거길탁송"],["/route-taksong/courses/ocheon/","오천자전거길탁송"],["/route-taksong/courses/nakdonggang/","낙동강자전거길탁송"]]}
];
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(existing=[]){const seen=new Set(existing);return '<section id="priority-discovery-v2"><h2>주요 지역·전문 서비스 상세 안내</h2>'+groups.map(g=>{const links=g.links.filter(([p])=>!seen.has(p)&&(seen.add(p),true));return links.length?'<h3>'+esc(g.heading)+'</h3><p>'+links.map(([p,n])=>'<a href="'+esc(p)+'">'+esc(n)+'</a>').join(' · ')+'</p>':''}).join('')+'</section>';}
module.exports={groups,render};
