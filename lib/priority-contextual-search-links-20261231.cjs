'use strict';
// Existing canonical URLs only. These are booking/discovery paths, not rank
// claims, new search doorway pages, or assertions about completed journeys.
const guides=new Map([
 [
  "/daeri/gangwon/",
  {
   "title": "강원도 관광지·심야 귀가 예약",
   "items": [
    [
     "/daeri/gangwon/gangreung-si/",
     "강릉대리운전 대리비·전화번호",
     "경포·안목·주문진 식사 후 실제 주차 위치와 귀가 목적지 확인"
    ],
    [
     "/daeri/gangwon/jeongseon-gun/sabuk-eup/",
     "강원랜드대리운전·사북 새벽 장거리 예약",
     "희망 출발 시각과 장거리 도착지를 차량별로 확인"
    ]
   ]
  }
 ],
 [
  "/taksong/gangwon/",
  {
   "title": "강원도 자동차탁송 비용·종주 차량회수",
   "items": [
    [
     "/taksong/gangwon/gangreung-si/",
     "강릉탁송 비용·전화번호",
     "강릉역·해안 숙박지 출발 차량만 이동할 때 인수 위치와 수령 시간 상담"
    ],
    [
     "/설악산탁송/",
     "설악산탁송 요금표·종주 차량회수",
     "오색·한계령·소공원·백담사·남교리 주차 장소와 하산지 차량 인계 확인"
    ]
   ]
  }
 ],
 [
  "/daeri/incheon/",
  {
   "title": "인천 섬·관광지 대리운전 예약",
   "items": [
    [
     "/daeri/incheon/ganghwa-gun/",
     "강화대리운전·강화도 대리비 조회",
     "교동도·석모도·동막해수욕장 등 숙박·식사 장소에서 실제 주차 주소 확인"
    ]
   ]
  }
 ],
 [
  "/daeri/activities/food/",
  {
   "title": "외곽 식당에서 귀가할 때 지역별 안내",
   "items": [
    [
     "/daeri/gyeonggi/yangju-si/jangheung-myeon/",
     "장흥유원지대리운전·일영·송추 대리비",
     "유원지 식당 주차장과 식사 종료 예정 시간 확인"
    ],
    [
     "/daeri/gyeonggi/yongin-si/suji-gu/",
     "고기리대리운전·고기동 식당가 예약",
     "고기동 식사 모임 뒤 수지·분당 등 실제 도착지 상담"
    ],
    [
     "/daeri/incheon/ganghwa-gun/",
     "강화도대리운전 전화번호·대리비",
     "섬 지역 식사와 모임 뒤 차량 주차 위치 확인"
    ]
   ]
  }
 ],
 [
  "/service/golf/",
  {
   "title": "라운딩 후 식사 장소별 대리운전 안내",
   "items": [
    [
     "/daeri/gyeonggi/yongin-si/suji-gu/",
     "고기리대리운전·용인 골프 모임 귀가",
     "라운딩 뒤 고기동 식당으로 이동했을 때 실제 출발지 상담"
    ],
    [
     "/daeri/gyeonggi/yangju-si/jangheung-myeon/",
     "장흥·송추유원지대리운전",
     "식사 장소 변경 시 차량별 귀가 주소와 종료 시간 확인"
    ],
    [
     "/daeri/incheon/ganghwa-gun/",
     "강화도 골프장 주변 대리운전",
     "골프장 출발과 식당 출발을 구분하여 상담"
    ]
   ]
  }
 ],
 [
  "/special/cycling-trail-transport/",
  {
   "title": "자전거길 구간별 종주탁송 비용 확인",
   "items": [
    [
     "/route-taksong/courses/nakdonggang/",
     "낙동강자전거길종주탁송 비용·차량회수",
     "출발 인증센터 주차 위치, 종료 인증센터 및 열쇠 인계 방식 확인"
    ]
   ]
  }
 ],
 [
  "/service/long-distance-taksong/",
  {
   "title": "장거리 자동차탁송 목적별 예약",
   "items": [
    [
     "/설악산탁송/",
     "설악산종주탁송·코스별 탁송금액",
     "산행 출발·하산지에 맞춘 차량 인수와 인계"
    ],
    [
     "/지리산탁송/",
     "지리산탁송 비용·성삼재·중산리 차량회수",
     "산행 일정 변경 시 인계지와 수령 시간을 다시 확인"
    ],
    [
     "/route-taksong/courses/nakdonggang/",
     "낙동강종주탁송·자동차 회수 비용",
     "자전거 탑재 운송이 아닌 고객 자동차 이동 상담"
    ]
   ]
  }
 ],
 [
  "/service/long-distance-daeri/",
  {
   "title": "지방·관광지 출발 장거리대리운전",
   "items": [
    [
     "/daeri/gangwon/gangreung-si/",
     "강릉 장거리대리운전 비용조회",
     "강릉에서 수도권 등 목적지까지 고객 동승 이동"
    ],
    [
     "/daeri/gangwon/jeongseon-gun/sabuk-eup/",
     "강원랜드 장거리대리운전 새벽 예약",
     "사북·고한 출발 시 실제 출발시간과 기사 복귀 조건 상담"
    ],
    [
     "/daeri/incheon/ganghwa-gun/",
     "강화도 장거리대리운전 요금",
     "섬 출발지와 육지 목적지의 주소, 기사 접근 조건 확인"
    ]
   ]
  }
 ]
]);
const marker='priority-contextual-search-links-20261231';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function enhance(html,route){
 const guide=guides.get(route);
 if(!guide||typeof html!=='string'||html.includes('id="'+marker+'"'))return html;
 const head=html.split(/<\/head>/i)[0];
 if(!/<link\b(?=[^>]*\brel=["']canonical["'])(?=[^>]*\bhref=["'][^"']+["'])[^>]*>/i.test(head))return html;
 const canonical=head.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["'][^>]*>/i)?.[1];
 if(canonical!=='https://jeongukdaeri.kr'+route)return html;
 if(/<meta\b(?=[^>]*\bname=["']robots["'])(?=[^>]*\bcontent=["'][^"']*\bnoindex\b)[^>]*>/i.test(head))return html;
 const items=guide.items.filter(([href,label])=>!html.includes('href="'+href+'">'+esc(label)+'</a>'));
 if(!items.length)return html;
 const section='<section id="'+marker+'"><h2>'+esc(guide.title)+'</h2><ul>'+items.map(([href,label,detail])=>'<li><a href="'+esc(href)+'">'+esc(label)+'</a> — '+esc(detail)+'</li>').join('')+'</ul><p>예상요금과 기사 배정은 실제 출발지·목적지 및 예약 조건에 따라 확인합니다.</p></section>';
 if(/<\/main>/i.test(html))return html.replace(/<\/main>/i,section+'</main>');
 return html.replace(/<\/body>/i,section+'</body>');
}
module.exports={enhance,guides,marker};
