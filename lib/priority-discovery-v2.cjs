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
  }
];
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(existing=[]){const seen=new Set(existing);return '<section id="priority-discovery-v2"><h2>주요 지역·전문 서비스 상세 안내</h2>'+groups.map(g=>{const links=g.links.filter(([p])=>!seen.has(p)&&(seen.add(p),true));return links.length?'<h3>'+esc(g.heading)+'</h3><p>'+links.map(([p,n])=>'<a href="'+esc(p)+'">'+esc(n)+'</a>').join(' · ')+'</p>':''}).join('')+'</section>';}
module.exports={groups,render};
