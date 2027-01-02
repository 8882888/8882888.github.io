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
    ],
    ["/special/24-hour-service/","새벽·심야·24시대리운전 예약","자정을 넘는 출발 날짜와 차량 위치, 기사 접근 및 복귀 조건을 확인"]
   ]
  }
 ],
 [
  "/service/taksong/",
  {
   "title": "자동차탁송 비용을 조회할 때 알려줄 정보",
   "items": [
    [
     "/fare/",
     "자동차 탁송 비용 조회·차량 탁송 예상요금",
     "출발·도착지로 참고요금을 조회하고 차량 제원, 주행 상태 및 희망 인수 시간을 별도 상담"
    ],
    [
     "/taksong/",
     "전국 자동차탁송 전화예약",
     "차량 인수와 인계 일정, 담당자 및 연락 방법을 확인"
    ],
    [
     "/service/long-distance-taksong/",
     "전국 장거리탁송 비용",
     "편도 장거리 운행은 기사 복귀 교통편 및 인계 시각을 확인"
    ],
    [
     "/service/taksong-purpose/",
     "자동차검사·구조변경검사 탁송",
     "검사 예약 여부, 검사장 접수와 차량 인계 담당자를 확인"
    ],
    ["/business/export-port/","수출업체 정기탁송·수출단지탁송 세금계산서","반입 장소와 출고 승인, 차량별 견적 및 사업자 정산 조건을 상담"]
   ]
  }
 ],
 [
  "/service/taksong-purpose/",
  {
   "title": "탁송 이용 목적별 비용 확인 및 차량 인계",
   "items": [
    [
     "/fare/",
     "차량 탁송 비용 조회",
     "일반 승용차 이동은 실제 인수·인계 주소 기준 참고요금을 조회"
    ],
    [
     "/taksong/",
     "일반 자동차탁송 예약",
     "차량 인수 장소와 수령 담당자를 확인"
    ],
    [
     "/service/taksong/",
     "수입차·국산차 서비스센터탁송",
     "정비센터 입고 또는 출고 가능 시간, 열쇠 전달 담당자와 주행 상태 확인"
    ],
    [
     "/service/heavy-truck-taksong/",
     "화물차탁송 비용·대형차 검사 차량 이동",
     "차량 등록 톤급, 실제 높이·길이와 검사장 진입 조건 확인"
    ]
   ]
  }
 ],
 [
  "/business/auction/",
  {
   "title": "경매장 낙찰 차량 탁송비용과 출고 상담",
   "items": [
    [
     "/fare/",
     "중고차 탁송 비용 조회",
     "경매장과 도착지 주소를 기준으로 일반 차량 참고요금을 조회"
    ],
    [
     "/taksong/",
     "경매장 차량탁송 전화예약",
     "차량 보관 주소, 출고 승인과 인수 가능 시간을 확인"
    ],
    [
     "/business/export-port/",
     "수출차량 보관장·수출단지탁송",
     "항만·보관장 진입, 반입 담당자 및 차량 수령 시각 확인"
    ],
    [
     "/service/long-distance-taksong/",
     "경매장 장거리자동차탁송",
     "다른 시·도 이동 시 차량 상태, 도착지 수령 가능 시각 확인"
    ]
   ]
  }
 ],
 [
  "/business/used-car/",
  {
   "title": "매매단지 출고 차량 탁송비용 상담",
   "items": [
    [
     "/fare/",
     "중고차 자동차탁송 비용 조회",
     "매매단지 출발 주소와 도착 주소로 참고요금을 조회"
    ],
    [
     "/taksong/",
     "중고차 자동차탁송 예약",
     "실제 차량 위치와 키 전달자 및 인수·인계 조건을 확인"
    ],
    [
     "/service/taksong/",
     "중고차 서비스센터 입고·출고탁송",
     "정비 예약 시간과 차량 정상 주행 가능 여부를 먼저 확인"
    ],
    [
     "/service/heavy-truck-taksong/",
     "중고화물차탁송 비용 상담",
     "차량 제원, 적재 상태와 기사 자격·보험 조건을 별도 확인"
    ]
   ]
  }
 ],
 [
  "/business/export-port/",
  {
   "title": "수출단지 차량탁송 금액과 장거리 반입",
   "items": [
    [
     "/fare/",
     "수출차량 일반 로드탁송 참고요금 조회",
     "보관지와 반입장 사이 일반 차량 이동 참고요금을 조회하며 항만 조건은 별도 상담"
    ],
    [
     "/taksong/",
     "수출차량 자동차탁송 전화 상담",
     "지정 반입장과 차량 운행 가능 상태를 확인"
    ],
    [
     "/service/long-distance-taksong/",
     "전국 출발 수출단지 장거리탁송",
     "지역 간 이동 시 인계 시각과 기사 복귀 조건 상담"
    ],
    [
     "/business/auction/",
     "경매장 낙찰차 수출단지탁송",
     "출고 승인과 수령 담당자, 차량별 인수 시간을 구분"
    ]
   ]
  }
 ],
 [
  "/taksong/types/",
  {
   "title": "차종별 자동차탁송 금액·인수 조건",
   "items": [
    [
     "/fare/",
     "승용차·SUV 자동차탁송 비용 조회",
     "출발지·도착지 기준 참고요금 조회 후 차종과 인계 시각을 상담"
    ],
    [
     "/taksong/",
     "일반 자동차탁송 예약",
     "인수·인계 담당자와 차량 상태 확인"
    ],
    [
     "/service/heavy-truck-taksong/",
     "1톤·5톤·대형 화물차탁송 비용",
     "등록 톤급, 제원, 공차·적재 여부 및 운전 조건을 별도 상담"
    ],
    [
     "/service/taksong/",
     "수입차·정비센터 차량탁송",
     "차량 주행 가능 상태, 정비예약과 출고 담당자 확인"
    ]
   ]
  }
 ],
 [
  "/taksong/jeju/",
  {
   "title": "제주도탁송 비용·차량 인수 안내",
   "items": [
    [
     "/fare/jeju/",
     "제주도탁송 비용 조회",
     "출발·도착지와 차종에 따라 육상 이동·선박 운송 구간을 구분하여 확인"
    ],
    [
     "/service/long-distance-taksong/",
     "제주 출발·도착 장거리자동차탁송",
     "선적·하역과 별개로 육상 인수·인계 예정 시각 확인"
    ]
   ]
  }
 ]
]);
guides.set("/daeri/",{"title":"전국 대리운전 비용과 장거리 예약","items":[["/service/long-distance-daeri/","장거리대리운전 예상요금","고객 동승 여부와 출발 시간, 실제 목적지를 확인"],["/service/corporate/","법인대리운전 예약","업무 일정과 차량별 귀가 목적지를 확인"]]});
guides.set("/taksong/",{"title":"전국 자동차탁송 비용과 차량별 예약","items":[["/service/long-distance-taksong/","장거리 자동차탁송 비용","인수·인계 주소와 희망 수령 시간을 확인"],["/service/heavy-truck-taksong/","전국 화물차탁송 비용·견적","1톤·5톤·25톤 등 차종별 등록 톤급, 무진동·암롤 등 차량 제원과 보험 적용 조건을 확인"],["/business/export-port/","수출단지 차량탁송","보관장과 반입장 출입 조건을 확인"],["/service/taksong-purpose/","자동차검사·서비스센터탁송","검사 및 정비 예약과 차량 인계 담당자를 확인"]]});
guides.set("/service/heavy-truck-taksong/",{"title":"화물차 장거리 이동 목적별 상담","items":[["/business/used-car/","중고화물차 매매단지 탁송","출고 승인과 차량 상태를 확인"],["/service/taksong-purpose/","화물차 검사·구조변경검사 탁송","검사장 예약과 차량 제원 확인"],["/service/long-distance-taksong/","전국 장거리 화물차 이동","기사 자격과 운행 조건을 별도 상담"]]});
guides.set("/service/corporate/",{"title":"법인 장거리 이동과 골프 일정 예약","items":[["/service/long-distance-daeri/","법인 장거리대리운전","출장 종료 시각과 차량별 목적지 확인"],["/service/golf/","법인 골프장대리운전","라운딩 및 식사 종료 시간과 차량별 배차 상담"]]});
guides.set("/business/",{"title":"사업자 차량탁송 목적별 비용 상담","items":[["/business/export-port/","수출단지·항만 차량탁송","반입장 주소와 인계 담당자 확인"],["/business/auction/","자동차경매장 탁송","낙찰차 출고 승인과 인수 시각 확인"],["/business/used-car/","중고차 매매단지 탁송","차량 보관 위치와 수령 담당자 확인"],["/service/heavy-truck-taksong/","사업용 화물차탁송·군포 물류센터 출고","물류센터나 사업장 차량 반출 승인, 세금계산서 등 정산 방식과 차량별 운행 조건 상담"]]});
guides.set("/blog/guides/service-center-car-transfer/",{title:"제조사 서비스센터 입고·출고 차량탁송 상담",items:[["/fare/","자동차탁송 비용 조회","정비센터 주소와 출발지를 기준으로 참고요금을 조회"],["/taksong/","자동차탁송 예약","차량 인수·인계 시각과 담당자를 확인"],["/service/long-distance-taksong/","지방에서 서비스센터 장거리탁송","정상 주행 가능 여부와 정비 예약 확인"],["/service/taksong-purpose/","자동차검사·정비 목적 탁송","검사장과 정비센터 접수 담당자 확인"]]});
guides.set("/blog/guides/cargo-truck-road-delivery/",{"title":"화물차 종류별 로드탁송 상담","items":[["/service/heavy-truck-taksong/","대형 화물차탁송 비용","등록 톤급과 차량 제원 확인"],["/service/aerial-work-truck-taksong/","고소작업차탁송","특장 장비와 주행 조건 확인"],["/service/ladder-truck-taksong/","사다리차탁송","차량 높이와 기사 자격 확인"]]});
guides.set("/blog/guides/auction-export-car-yard/",{"title":"경매차량 수출단지 반입 상담","items":[["/business/export-port/","수출단지 차량탁송","반입장과 수령 담당자 확인"],["/business/auction/","경매장 차량탁송","출고 승인과 차량 위치 확인"]]});
guides.set("/blog/guides/golf-daily-driver/",{"title":"골프장 왕복·일일기사 예약","items":[["/service/golf/","전국 골프장대리운전","라운딩과 식사 종료 시각 확인"],["/service/corporate/","법인 골프 모임 대리운전","차량별 출발지와 목적지 확인"]]});
// Specific business-district discovery follows the existing legal canonical,
// without routing a Gyeongseo-dong customer to a neighboring Wonchang-dong page.
const gyeongseoDaeri='/daeri/incheon/seohae-gu/gyeongseo-dong/';
const gyeongseoTaksong='/taksong/incheon/seohae-gu/gyeongseo-dong/';
guides.get('/daeri/incheon/').items.push([gyeongseoDaeri,'인천 경서동대리운전·회식 귀가 예약','실제 식당 주차장인지 사업장 주차장인지 확인하고 교대 근무 종료 시각과 차량별 도착지를 상담']);
guides.get('/service/corporate/').items.push([gyeongseoDaeri,'경서동 사업장 회식 대리운전','인천 경서동 근무·회식 일정에 맞춰 차량별 주차 장소와 법인 정산 가능 여부 확인']);
guides.set('/daeri/incheon/seohae-gu/',{title:'인천 서해구 동별 대리운전 예약 안내',items:[[gyeongseoDaeri,'경서동대리운전 요금·전화 예약','경서동 사업장과 식사 장소를 구분하여 실제 출발 위치 확인'],['/daeri/incheon/seohae-gu/wonchang-dong/','원창동대리운전 예약','원창동에서 출발하는 경우 별도 지역 안내에서 주차 장소와 목적지 확인']]});
guides.set('/taksong/incheon/',{title:'인천 사업장 차량 인수 지역 안내',items:[[gyeongseoTaksong,'인천 경서동 자동차탁송 비용','사업장 출고 승인, 키 전달자와 희망 수령 시간 확인']]});
guides.set('/taksong/incheon/seohae-gu/',{title:'인천 서해구 지역별 차량탁송',items:[[gyeongseoTaksong,'경서동 자동차탁송 비용·예약','차량의 실제 보관 주소와 현장 반출 가능 시간 확인'],['/taksong/incheon/seohae-gu/wonchang-dong/','원창동 자동차탁송 예약','원창동 차량 인수 장소와 수령 담당자를 구분하여 상담']]});
// Match the observed commercial search intent on the existing truck canonical.
// Do not create new doorway pages or quote a fixed price for a special vehicle.
guides.set('/taksong/gyeonggi/gunpo-si/',{title:'군포 물류거점 화물차탁송 상담',items:[
 ['/service/heavy-truck-taksong/','군포복합물류센터 5톤탁송 비용·견적','택배차·윙바디·무진동차량의 실제 출고 주소, 등록 톤급, 정비 전후 주행 가능 여부와 도착 담당자를 확인']
]});
guides.get('/service/long-distance-taksong/').items.push([
 '/service/heavy-truck-taksong/','전국 장거리 화물차탁송 비용','5톤 무진동차량·25톤 암롤 등은 일반 승용차 요금이 아닌 등록 제원, 적재 상태, 기사 자격 및 인계 조건에 맞춰 견적 상담'
]);
// One direct canonical calculator entry from each national service hub.
// Use the existing calculator, not a duplicate price page or an automatic quote.
guides.get('/taksong/').items.unshift(['/fare/','자동차 탁송 비용 조회·차량 탁송 비용 조회','실제 인수·인계 주소를 입력하고 자동차탁송을 선택해 예상요금을 확인하세요. 차종과 희망시각은 최종 상담에서 확인합니다']);
guides.get('/daeri/').items.unshift(['/fare/','대리운전 비용 조회·대리비 견적','고객이 함께 타는 이동은 대리운전을 선택해 도로거리 기준 예상요금을 확인하세요. 시간대·경유·복귀 조건은 별도 상담합니다']);

// Reviewed regional booking paths: existing sitemap owners, no additional index URLs.
const regionalCourseDiscovery={
  "/taksong/jeonnam/": [
    [
      "/route-taksong/courses/yeongsan/",
      "영산강자전거길 종주탁송",
      "담양댐 출발 차량을 영산강하굿둑 쪽으로 이동하는 예약과 역방향 차량회수 안내"
    ],
    [
      "/route-taksong/courses/seomjin/",
      "섬진강자전거길 종주탁송",
      "광양 배알도 방면 종주 종료 후 자동차를 받을 장소와 인계 시각 안내"
    ],
    [
      "/지리산탁송/",
      "지리산 종주 차량탁송",
      "구례 성삼재·화엄사 방면 출발과 하산 장소를 구분하여 예약"
    ]
  ],
  "/taksong/jeonbuk/": [
    [
      "/route-taksong/courses/seomjin/",
      "섬진강자전거길 자동차탁송",
      "임실 섬진강생활체육공원 인근 차량 주차지와 도착 장소를 확인"
    ]
  ],
  "/taksong/gangwon/": [
    [
      "/route-taksong/courses/eastcoast/",
      "동해안자전거길 종주탁송",
      "고성·강릉 방면에서 종주 일정에 맞춰 차량의 실제 인수 장소와 차키 전달 방식을 상담"
    ]
  ],
  "/taksong/gyeongbuk/": [
    [
      "/route-taksong/courses/eastcoast/",
      "동해안자전거길 울진·영덕 차량탁송",
      "은어다리 및 해맞이공원 인근 실제 주차 장소와 예약 시각 확인"
    ],
    [
      "/route-taksong/courses/nakdonggang/",
      "낙동강자전거길 안동·상주·구미 종주탁송",
      "부분 종주와 전체 구간을 구분하고 시작·종료 인증센터를 확인"
    ]
  ],
  "/taksong/gyeongnam/": [
    [
      "/route-taksong/courses/nakdonggang/",
      "낙동강자전거길 창녕·함안·양산 탁송",
      "보와 인증센터 주변 실제 자동차 인수 지점과 도착 시각을 상담"
    ],
    [
      "/지리산탁송/",
      "지리산 중산리·백무동 종주 차량회수",
      "산행 종료 후 차량을 받을 주차장 및 하산 예정 시각 확인"
    ]
  ],
  "/taksong/busan/": [
    [
      "/route-taksong/courses/nakdonggang/",
      "낙동강하굿둑 종주탁송·자동차 회수",
      "부산 종착 인증 지점과 차량을 받을 실제 주차장 또는 숙소를 구분"
    ]
  ],
  "/taksong/incheon/": [
    [
      "/taksong/incheon/ganghwa-gun/",
      "강화도 자동차탁송·차량회수",
      "섬 및 숙소에 남겨둔 차량의 실제 보관 위치와 인계 조건 확인"
    ]
  ],
  "/special/cycling-trail-transport/": [
    [
      "/route-taksong/courses/yeongsan/",
      "영산강자전거길 종주 자동차탁송",
      "담양댐과 하굿둑의 자동차 인수·인계 시각 협의"
    ],
    [
      "/route-taksong/courses/seomjin/",
      "섬진강자전거길 종주 차량회수",
      "임실과 광양 사이 주차 위치 및 키 전달 방법 상담"
    ],
    [
      "/route-taksong/courses/eastcoast/",
      "동해안자전거길 종주 자동차탁송",
      "구간별 인수·인계 장소 및 기사 접근 조건 확인"
    ]
  ]
};
for(const [route,items] of Object.entries(regionalCourseDiscovery)){
 if(guides.has(route)){const guide=guides.get(route);const known=new Set(guide.items.map(x=>x[0]));guide.items.push(...items.filter(x=>!known.has(x[0])));}
 else guides.set(route,{title:'지역별 산행·자전거길 종주 차량탁송 예약',items});
}

// Night daeri discovery uses existing regional canonicals, never time-dependent crawler content.
const nightlyDaeriDiscovery={
  "/daeri/seoul/": [
    [
      "/daeri/seoul/gangnam-gu/",
      "강남 심야·법인카드 대리운전",
      "회식 종료 후 차량별 주차 위치·귀가 주소와 법인카드 영수증 조건 확인"
    ]
  ],
  "/daeri/busan/": [
    [
      "/daeri/busan/haeundae-gu/",
      "해운대 야간 대리운전",
      "해변 관광·숙소·식당 중 실제 주차장을 구분하고 늦은 귀가 시각 상담"
    ]
  ],
  "/daeri/daegu/": [
    [
      "/daeri/daegu/suseong-gu/",
      "수성구 심야 장거리대리운전",
      "식사 종료 후 차량 위치와 시외 하차지·기사 복귀 교통편을 상담"
    ]
  ],
  "/daeri/incheon/": [
    [
      "/daeri/incheon/ganghwa-gun/",
      "강화도 새벽대리운전",
      "석모도·교동도 숙박지 출발 시 진입 여건과 다음 날 아침 출발 시각 확인"
    ]
  ],
  "/daeri/gwangju/": [
    [
      "/daeri/gwangju/seo-gu/",
      "광주 서구 회식 후 대리운전",
      "모임 차량별 실제 주차 구역과 귀가 목적지·카드 결제 조건 상담"
    ]
  ],
  "/daeri/daejeon/": [
    [
      "/daeri/daejeon/yuseong-gu/",
      "유성구 심야·숙박지 대리운전",
      "숙소와 식당의 주차장 위치를 구분하고 야간 출발 예정 시간을 알려 주세요"
    ]
  ],
  "/daeri/ulsan/": [
    [
      "/daeri/ulsan/jung-gu/",
      "울산 중구 야간 장거리대리운전",
      "회식 또는 교대 근무를 마친 실제 차량 위치와 다른 시·군 목적지 상담"
    ]
  ],
  "/daeri/sejong/": [
    [
      "/daeri/sejong/long-distance/",
      "세종 장거리·새벽대리운전",
      "늦은 업무 종료나 모임 뒤 최종 하차지·경유·기사 복귀 여건 확인"
    ]
  ],
  "/daeri/gyeonggi/": [
    [
      "/daeri/gyeonggi/gapyeong-gun/",
      "가평 펜션·골프장 밤늦은 대리운전",
      "라운딩 뒤 식사 장소 또는 숙소의 실제 주차 위치와 예약 시각 상담"
    ],
    [
      "/daeri/gyeonggi/pocheon-si/",
      "포천 음식점·낚시터 야간대리운전",
      "외곽 출발의 기사 접근과 희망 출발 시각 상담"
    ]
  ],
  "/daeri/gangwon/": [
    [
      "/daeri/gangwon/sokcho-si/",
      "속초 심야 관광지 장거리대리운전",
      "시장·숙소·식당의 실제 출발 주소와 수도권 등 최종 도착지 확인"
    ],
    [
      "/daeri/gangwon/jeongseon-gun/sabuk-eup/",
      "강원랜드 심야 새벽대리운전",
      "카지노·호텔·콘도 중 차량이 있는 주차동과 고객 합류지를 구분"
    ]
  ],
  "/daeri/chungbuk/": [
    [
      "/daeri/chungbuk/jincheon-gun/",
      "진천 야간 회식 대리운전",
      "산업단지 사업장과 식당 출발지를 구분하고 교대 근무 종료 시각 확인"
    ]
  ],
  "/daeri/chungnam/": [
    [
      "/daeri/chungnam/taean-gun/",
      "태안 해안 숙소 새벽대리운전",
      "펜션·캠핑장 퇴실 예정 시각과 자동차가 있는 진입로를 먼저 상담"
    ]
  ],
  "/daeri/jeonbuk/": [
    [
      "/daeri/jeonbuk/jeonju-si/",
      "전주 심야 장거리대리운전",
      "야간 식사·모임 뒤 주차장과 실제 하차지, 경유 여부 확인"
    ]
  ],
  "/daeri/jeonnam/": [
    [
      "/daeri/jeonnam/naju-si/",
      "나주 야간 법인대리운전",
      "업무·회식 종료 시각과 차량별 출발 주차장 및 정산 조건 확인"
    ]
  ],
  "/daeri/gyeongbuk/": [
    [
      "/daeri/gyeongbuk/gimcheon-si/",
      "김천 심야 장거리대리운전",
      "시외 귀가 또는 외곽 출발 시 기사 합류 장소와 복귀 일정 상담"
    ]
  ],
  "/daeri/gyeongnam/": [
    [
      "/daeri/gyeongnam/changwon-si/",
      "창원 야간 회식·장거리대리운전",
      "사업장과 식사 장소를 구분하고 차량별 목적지·카드 정산 여부 확인"
    ]
  ],
  "/daeri/jeju/": [
    [
      "/daeri/jeju/seogwipo-si/",
      "서귀포 숙박지 새벽대리운전",
      "숙소 주차 위치와 제주도 내 희망 도착지·출발 시각을 사전 상담"
    ]
  ],
  "/daeri/activities/stay/": [
    [
      "/service/long-distance-daeri/",
      "펜션·호텔 새벽 장거리대리운전",
      "퇴실시각 전 출발 장소와 고객 동승 목적지를 확인"
    ],
    [
      "/daeri/gangwon/jeongseon-gun/sabuk-eup/",
      "강원랜드 숙박지 심야대리운전",
      "카지노와 숙소 차량 위치를 따로 확인"
    ]
  ],
  "/daeri/tourist-spots/": [
    [
      "/daeri/incheon/ganghwa-gun/",
      "강화도 관광지 야간대리운전",
      "섬 관광 후 늦은 귀가와 숙박 후 아침 이동을 구분"
    ],
    [
      "/daeri/gyeonggi/gapyeong-gun/",
      "가평 관광지·펜션 야간대리운전",
      "출발 주차장과 희망 하차 시간을 확인"
    ]
  ],
  "/service/card-daeri/": [
    [
      "/service/long-distance-daeri/",
      "심야 장거리 카드대리운전",
      "카드 결제 가능 여부와 통행료 및 대기 조건을 상담"
    ],
    [
      "/service/corporate/",
      "야간 법인카드 대리운전",
      "회사 정산과 영수증 증빙 조건을 배차 전에 확인"
    ]
  ]
};
for(const [route,items] of Object.entries(nightlyDaeriDiscovery)){
 if(guides.has(route)){const guide=guides.get(route);const seen=new Set(guide.items.map(x=>x[0]));guide.items.push(...items.filter(x=>!seen.has(x[0])));}
 else guides.set(route,{title:'야간·심야·새벽 대리운전 지역별 예약',items});
}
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
