'use strict';
// Only explicitly approved public reviewed ride records that have a published
// canonical URL and sitemap ownership can provide a local evidence journey.
// No raw archive fields, guesses about subdistricts or new landing pages.
const {identifier}=require('./published-case-feed');
const plans=[
  {
    "date": "2026-11-14",
    "service": "daeri",
    "departure": "강원특별자치도 정선군 사북읍",
    "destination": "강원특별자치도 횡성군 횡성읍",
    "fare": "120,000원",
    "fromRegion": "강원특별자치도 정선군 사북읍",
    "toRegion": "강원특별자치도 횡성군 횡성읍",
    "fromPath": "/daeri/gangwon/jeongseon-gun/sabuk-eup/",
    "toPath": "/daeri/gangwon/hoengseong-gun/hoengseong-eup/",
    "fromNote": "사북읍에서 횡성읍으로 귀가할 때 실제 차량 주차장과 고객 합류 장소, 희망 출발 시각을 확인하세요. 기록은 사북읍 출발이며 강원랜드 시설 출발 또는 새벽 운행으로 확인된 것은 아닙니다.",
    "toNote": "횡성읍 도착 시 최종 하차 주소와 고객 차량 주차 위치를 확인하세요. 사북읍에서 횡성읍 방향의 당시 운행 기록이므로 역방향이나 다른 날짜의 요금은 별도 상담입니다."
  },
  {
    "date": "2026-11-16",
    "service": "daeri",
    "departure": "인천광역시 강화군 삼산면",
    "destination": "서울특별시 서대문구 연희동",
    "fare": "120,000원",
    "fromRegion": "인천광역시 강화군",
    "toRegion": "서울특별시 서대문구",
    "fromPath": "/daeri/incheon/ganghwa-gun/",
    "toPath": "/daeri/seoul/seodaemun-gu/",
    "fromNote": "삼산면에서 서울로 귀가할 때 실제 차량 위치와 기사 접근 조건을 먼저 협의하세요. 석모도 내 특정 관광지나 식당 출발로 확인된 기록은 아닙니다.",
    "toNote": "연희동 목적지의 골목 진입과 최종 주차 위치를 확인하세요. 강화 삼산면 출발 장거리 기록이므로 서대문구에서 강화로 가는 역방향은 별도 견적입니다."
  },
  {
    "date": "2026-11-13",
    "service": "taksong",
    "departure": "경기도 시흥시 월곶동",
    "destination": "경기도 광주시 도척면",
    "fare": "50,000원",
    "fromRegion": "경기도 시흥시 월곶동",
    "toRegion": "경기도 광주시",
    "fromPath": "/taksong/gyeonggi/siheung-si/wolgot-dong/",
    "toPath": "/taksong/gyeonggi/gwangju-si/",
    "fromNote": "월곶동에서 차량을 인수할 때 주차장 출차 가능 여부와 키 전달 담당자를 지정하세요. 항구나 특정 매매업체 출고 기록은 확인되지 않습니다.",
    "toNote": "도척면 차량 수령은 실제 도로명주소와 담당자 인계 시간을 정하세요. 기록의 통행료 포함 조건이 다른 구간의 확정 요금을 의미하지 않습니다."
  },
  {
    "date": "2026-11-16",
    "service": "daeri",
    "departure": "경기도 김포시 대곶면",
    "destination": "인천광역시 강화군 길상면",
    "fare": "30,000원",
    "fromRegion": "경기도 김포시 대곶면",
    "toRegion": "인천광역시 강화군 길상면",
    "fromPath": "/daeri/gyeonggi/gimpo-si/daegot-myeon/",
    "toPath": "/daeri/incheon/ganghwa-gun/gilsang-myeon/",
    "fromNote": "대곶면 출발 시 사업장·주거지 중 실제 차량 소재지와 대기 장소를 구분해 전달하세요. 특정 산업단지나 공장 출발 여부는 확인되지 않습니다.",
    "toNote": "길상면 도착 시 주차 공간 및 진입 도로를 확인하세요. 대곶면 출발 기록을 전등사나 온수리 등 특정 지점 도착으로 단정하지 않습니다."
  },
  {
    "date": "2026-11-16",
    "service": "daeri",
    "departure": "대구광역시 동구 검사동",
    "destination": "서울특별시 서초구 서초동",
    "fare": "120,000원",
    "fromRegion": "대구광역시 동구",
    "toRegion": "서울특별시 서초구 서초동",
    "fromPath": "/daeri/daegu/dong-gu/",
    "toPath": "/daeri/seoul/seocho-gu/seocho-dong/",
    "fromNote": "검사동에서 서울까지 이동할 때 희망 출발 시각, 경유 여부와 장거리 기사 복귀 조건을 협의하세요. 대구공항 출발이나 공항 이용 고객으로 확인된 것은 아닙니다.",
    "toNote": "서초동 도착지는 건물 출입구와 차량 주차 위치를 구분해 주세요. 법인 행사 또는 특정 사무실 방문 기록이 아니라 대구 검사동 출발 기록입니다."
  },
  {
    "date": "2026-11-12",
    "service": "taksong",
    "departure": "강원특별자치도 양구군 양구읍",
    "destination": "경기도 화성시 만세구 남양읍",
    "fare": "120,000원",
    "fromRegion": "강원특별자치도 양구군 양구읍",
    "toRegion": "경기도 화성시 만세구 남양읍",
    "fromPath": "/taksong/gangwon/yanggu-gun/yanggu-eup/",
    "toPath": "/taksong/gyeonggi/hwaseong-si/manse-gu/namyang-eup/",
    "fromNote": "양구읍 차량 소재지와 인수 가능 시간을 정하고 원거리 기사 접근을 사전 협의하세요. 특정 군부대 차량이나 산행 회수 실적으로 표시하지 않습니다.",
    "toNote": "남양읍 수령 담당자와 차량 보관 장소 및 인계 가능 시간을 확인하세요. 특정 연구소·공장 입고는 기록에 없으며 현재 통행료와 견적 조건은 별도입니다."
  },
  {
    "date": "2026-11-16",
    "service": "daeri",
    "departure": "경기도 광주시 초월읍",
    "destination": "경기도 광주시 곤지암읍",
    "fare": "20,000원",
    "fromRegion": "경기도 광주시 초월읍",
    "toRegion": "경기도 광주시 곤지암읍",
    "fromPath": "/daeri/gyeonggi/gwangju-si/chowol-eup/",
    "toPath": "/daeri/gyeonggi/gwangju-si/gonjiam-eup/",
    "fromNote": "초월읍에서 곤지암읍으로 귀가할 때 차량을 세운 건물과 도로변 실제 호출 위치를 구분하고 경유 여부를 알려주세요. 특정 식당 이용이나 시간대는 확인되지 않습니다.",
    "toNote": "곤지암읍 도착지의 주거지·사업장 중 실제 하차 위치와 최종 주차장을 확인하세요. 초월읍 출발 기록이므로 반대 방향 요금은 별도입니다."
  },
  {
    "date": "2026-11-15",
    "service": "daeri",
    "departure": "서울특별시 영등포구 신길동",
    "destination": "인천광역시 미추홀구 주안동",
    "fare": "30,000원",
    "fromRegion": "서울특별시 영등포구",
    "toRegion": "인천광역시 미추홀구",
    "fromPath": "/daeri/seoul/yeongdeungpo-gu/",
    "toPath": "/daeri/incheon/michuhol-gu/",
    "fromNote": "신길동에서 주안동까지 이동할 때 모임 장소와 차량 주차장이 다르면 출입구를 각각 알려주세요. 영등포구 내 다른 동에서 출발한 기록은 아닙니다.",
    "toNote": "주안동 도착 차량의 최종 주차 위치와 건물 진입 방법을 확인하세요. 미추홀구 전체의 도착 실적이나 다른 동의 고정요금으로 해석하지 않습니다."
  },
  {
    "date": "2026-11-11",
    "service": "taksong",
    "departure": "경기도 김포시 걸포동",
    "destination": "서울특별시 강동구 길동",
    "fare": "50,000원",
    "fromRegion": "경기도 김포시",
    "toRegion": "서울특별시 강동구 길동",
    "fromPath": "/taksong/gyeonggi/gimpo-si/",
    "toPath": "/taksong/seoul/gangdong-gu/gil-dong/",
    "fromNote": "걸포동 차량 보관 위치와 출차 가능 시각, 길동 수령 담당자를 미리 확인하세요. 김포시 내 다른 동 출발이나 매매단지 거래로 추정하지 않습니다.",
    "toNote": "길동 인수 담당자는 실제 주차장과 열쇠 인계 시간을 정하세요. 김포 걸포동 출발 기록의 통행료 포함 조건은 이번 견적과 다를 수 있습니다."
  },
  {
    "date": "2026-11-15",
    "service": "daeri",
    "departure": "경기도 안성시 금광면",
    "destination": "경기도 여주시 교동",
    "fare": "70,000원",
    "fromRegion": "경기도 안성시",
    "toRegion": "경기도 여주시 교동",
    "fromPath": "/daeri/gyeonggi/anseong-si/",
    "toPath": "/daeri/gyeonggi/yeoju-si/gyo-dong/",
    "fromNote": "금광면 출발은 읍면 도로의 차량 주차 위치와 기사 접근 방법을 전달하고 여주까지 장거리 이동 일정을 협의하세요. 특정 관광지 출발 기록은 아닙니다.",
    "toNote": "여주 교동에서 실제 하차할 주소와 차량을 세울 장소를 확인하세요. 금광면에서 출발한 사례이며 여주 출발 역방향은 새로 상담합니다."
  },
  {
    "date": "2026-11-12",
    "service": "taksong",
    "departure": "경기도 하남시 신장동",
    "destination": "인천광역시 연수구 옥련동",
    "fare": "45,000원",
    "fromRegion": "경기도 하남시",
    "toRegion": "인천광역시 연수구 옥련동",
    "fromPath": "/taksong/gyeonggi/hanam-si/",
    "toPath": "/taksong/incheon/yeonsu-gu/okryeon-dong/",
    "fromNote": "신장동의 차량 출차 가능 시각과 키 전달 방식, 옥련동 수령 가능 시간을 맞추세요. 하남시 다른 지역이나 특정 정비센터 출고 기록으로 표시하지 않습니다.",
    "toNote": "옥련동에서 받을 차량의 실제 인계 주소와 수령인을 지정하세요. 인천항이나 송도 수출단지 입고로 확인된 운행은 아니며 현재 요금은 별도입니다."
  },
  {
    "date": "2026-11-11",
    "departure": "원주시",
    "destination": "고양시",
    "fare": "70,000원",
    "fromRegion": "강원특별자치도 원주시",
    "toRegion": "경기도 고양시",
    "fromPath": "/taksong/gangwon/wonju-si/",
    "toPath": "/taksong/gyeonggi/goyang-si/",
    "fromNote": "원주에서 차량을 보낼 때는 실제 보관지와 고양의 수령 시각을 먼저 맞추고 기사 복귀 조건을 상담하세요. 원주 출발이라는 기록만으로 혁신도시·기업도시 등 세부 장소를 특정하지 않습니다.",
    "toNote": "고양에서 받을 차량은 원주 출발 시각과 고양 내 실제 수령 장소를 구분해 확인하세요. 이 기록은 고양에서 출발한 사례가 아니며 일산·덕양 등 구별 인도 위치는 별도로 확인합니다.",
    "service": "taksong"
  },
  {
    "date": "2026-11-10",
    "departure": "구미시",
    "destination": "김천시",
    "fare": "40,000원",
    "fromRegion": "경상북도 구미시",
    "toRegion": "경상북도 김천시",
    "fromPath": "/taksong/gyeongbuk/gumi-si/",
    "toPath": "/taksong/gyeongbuk/gimcheon-si/",
    "fromNote": "구미에서 김천으로 보내는 경우 차량이 있는 주차장 또는 업체의 출고 승인과 도착 수령인을 먼저 확인하세요. 이 기록만으로 산업단지 출고나 기업 계약을 주장하지 않습니다.",
    "toNote": "김천 도착 예정 차량은 구미에서 인수할 시각과 김천 수령 담당자를 조율하세요. 김천혁신도시와 다른 김천 시내 주소는 별도로 지정하며 이 기록에서 세부 인계 장소는 확인되지 않습니다.",
    "service": "taksong"
  },
  {
    "service": "taksong",
    "date": "2026-11-11",
    "departure": "안동시",
    "destination": "시흥시",
    "fare": "130,000원",
    "fromRegion": "경상북도 안동시",
    "toRegion": "경기도 시흥시",
    "fromPath": "/taksong/gyeongbuk/andong-si/",
    "toPath": "/taksong/gyeonggi/siheung-si/",
    "fromNote": "안동에서 시흥으로 보내는 장거리 차량은 실제 주차 위치와 열쇠 인계 방법을 정하고 시흥 수령 가능 시간을 확인하세요. 기록에는 안동 내 세부 출발 장소가 공개되지 않았습니다.",
    "toNote": "시흥에서 안동 출발 차량을 받을 때는 차량을 받을 건물이나 공용 주차장, 수령 담당자의 가능 시간을 먼저 지정하세요. 시흥 출발 역방향이나 산업단지 입고 실적을 뜻하지 않습니다."
  },
  {
    "service": "daeri",
    "date": "2026-10-23",
    "departure": "고흥군",
    "destination": "종로숭인동",
    "fare": "190,000원",
    "fromRegion": "전라남도 고흥군",
    "toRegion": "서울특별시 종로구",
    "fromPath": "/daeri/jeonnam/goheung-gun/",
    "toPath": "/daeri/seoul/jongro-gu/",
    "fromNote": "고흥에서 서울 종로로 귀가할 때는 읍·면별 차량 주차 위치, 실제 출발 시각, 장거리 기사 복귀 조건을 미리 협의하세요. 이 기록에는 고흥의 세부 출발 장소와 배차 시간이 공개되지 않았습니다.",
    "toNote": "종로구 숭인동으로 도착한 과거 운행입니다. 고흥 출발 고객은 종로 내 실제 하차 및 차량 주차 위치와 경유 여부를 정하세요. 종로 출발 대리운전 요금은 별도로 조회해야 합니다."
  },
  {
    "service": "daeri",
    "date": "2026-10-23",
    "departure": "해운대중동",
    "destination": "평택신장동",
    "fare": "170,000원",
    "fromRegion": "부산광역시 해운대구",
    "toRegion": "경기도 평택시",
    "fromPath": "/daeri/busan/haeundae-gu/",
    "toPath": "/daeri/gyeonggi/pyeongtaek-si/",
    "fromNote": "해운대 중동에서 평택까지 고객 차량으로 이동할 때는 실제 주차장 출입 위치, 희망 출발 시간, 경유나 대기 조건을 확인하세요. 이 기록은 특정 호텔·식당과의 제휴 또는 심야 배차 보장을 뜻하지 않습니다.",
    "toNote": "평택 신장동 도착 고객은 목적지 주차 가능 위치를 확인하고 해운대 출발 시각을 협의하세요. 평택 출발 역방향은 별도 견적이며 기록 당시 요금으로 확정되지 않습니다."
  },
  {
    "service": "taksong",
    "date": "2026-10-20",
    "departure": "유성구지족동",
    "destination": "화성시방교동",
    "fare": "70,000원",
    "fromRegion": "대전광역시 유성구",
    "toRegion": "경기도 화성시",
    "fromPath": "/taksong/daejeon/yuseong-gu/",
    "toPath": "/taksong/gyeonggi/hwaseong-si/",
    "fromNote": "유성구 지족동에서 화성시 방교동으로 차량을 보낼 때는 주거단지 지하주차장 출입 방법과 차량 열쇠 전달 시각을 먼저 확인하세요. 실제 주차장이나 차종은 공개 기록에 없습니다.",
    "toNote": "화성시 방교동에서 차량을 수령할 때는 동탄 생활권 내 실제 인계 주소와 수령 담당자의 가능 시간을 확인하세요. 유성구에서 출발한 기록이며 공장 출고나 법인차량 운행으로 단정하지 않습니다."
  },
  {
    "service": "taksong",
    "date": "2026-10-23",
    "departure": "세종시 부강면",
    "destination": "연수구",
    "fare": "90,000원",
    "fromRegion": "세종특별자치시 (직할) 부강면",
    "toRegion": "인천광역시 연수구",
    "fromPath": "/taksong/sejong/jikhal/bugang-myeon/",
    "toPath": "/taksong/incheon/yeonsu-gu/",
    "fromNote": "부강면에서 연수구까지 차량을 보낼 때는 읍면 도로의 실제 주차 위치와 기사 접근 방법, 목적지 인수 가능 시각을 확인하세요. 이 기록은 세종 정부청사 출발이나 특정 사업장 차량 운행을 뜻하지 않습니다.",
    "toNote": "연수구에서 부강면 출발 차량을 받을 때는 송도·연수동 등 실제 도착 동네와 건물 출입 조건을 확인하세요. 원본에는 연수구 내 세부 장소가 기록되지 않았으므로 송도 도착 실적으로 구분하지 않습니다."
  },
  {
    "service": "daeri",
    "date": "2026-10-23",
    "departure": "고촌읍 향산리",
    "destination": "화곡동",
    "fare": "60,000원",
    "fromRegion": "경기도 김포시",
    "toRegion": "서울특별시 강서구",
    "fromPath": "/daeri/gyeonggi/gimpo-si/",
    "toPath": "/daeri/seoul/gangseo-gu/",
    "fromNote": "김포 고촌읍 향산리에서 화곡동으로 이동할 때는 모임 장소와 차량이 주차된 위치를 구분해 전달하세요. 김포공항 출발이나 특정 식당 이용으로 해석하지 않으며 희망 출발 시각에 맞춰 기사 접근 여건을 상담합니다.",
    "toNote": "강서구 화곡동 도착 대리운전은 주택가 진입과 실제 주차 가능 위치를 먼저 확인하세요. 고촌읍 향산리 출발 기록이므로 화곡동 출발 김포행의 요금이나 배차 가능성을 보장하지 않습니다."
  },
  {
    "service": "daeri",
    "date": "2026-10-22",
    "departure": "생연동",
    "destination": "의정부용현동",
    "fare": "35,000원",
    "fromRegion": "경기도 동두천시",
    "toRegion": "경기도 의정부시",
    "fromPath": "/daeri/gyeonggi/dongducheon-si/",
    "toPath": "/daeri/gyeonggi/uijeongbu-si/",
    "fromNote": "동두천 생연동에서 의정부 용현동으로 이동하려면 차량이 세워진 상가나 주택가의 실제 출입 위치를 알려주세요. 동두천역 주변 출발 또는 특정 식당 이용으로 단정하지 않고 희망 시간대에 맞춰 상담합니다.",
    "toNote": "의정부 용현동 도착 시 주거지 또는 사업장 진입 방법과 최종 주차 위치를 확인하세요. 생연동 출발 기록이므로 의정부에서 동두천으로 돌아가는 요금은 별도로 조회합니다."
  },
  {
    "service": "daeri",
    "date": "2026-10-24",
    "departure": "부산연산동",
    "destination": "부산장전동",
    "fare": "20,000원",
    "fromRegion": "부산광역시 연제구",
    "toRegion": "부산광역시 금정구",
    "fromPath": "/daeri/busan/yeonje-gu/",
    "toPath": "/daeri/busan/geumjeong-gu/",
    "fromNote": "연제구 연산동의 모임 장소와 실제 차량 주차장이 다르면 기사에게 각각 알려주세요. 장전동 도착 위치와 경유 여부를 확인하며, 특정 음식점 또는 심야 시간의 배차 실적을 뜻하지 않습니다.",
    "toNote": "금정구 장전동에서 차량을 세울 때는 대학가 상권과 주거지 중 실제 목적지, 골목 진입 및 주차 가능 여부를 확인하세요. 연산동 출발 기록이며 금정구 출발 요금은 별도로 확인합니다."
  },
  {
    "service": "taksong",
    "date": "2026-11-12",
    "departure": "동해시",
    "destination": "부산",
    "fare": "140,000원",
    "fromRegion": "강원특별자치도 동해시",
    "toRegion": "부산광역시",
    "fromPath": "/taksong/gangwon/donghae-si/",
    "toPath": "/taksong/busan/",
    "fromNote": "동해시에서 부산으로 장거리 탁송을 접수할 때는 차량 보관 위치, 출차 가능 시각과 부산 수령 일정을 함께 확인하세요. 동해항·묵호항에서 출발했다거나 선박을 이용했다는 기록은 없습니다.",
    "toNote": "동해시 출발 차량을 부산에서 수령할 때는 실제 도착 구와 담당자, 주차장 출입 방법을 먼저 지정하세요. 부산항 입고 또는 해운대 등 특정 구 도착 실적은 확인되지 않습니다."
  },
  {
    "service": "taksong",
    "date": "2026-11-05",
    "departure": "오산시",
    "destination": "서울",
    "fare": "50,000원",
    "fromRegion": "경기도 오산시",
    "toRegion": "서울특별시",
    "fromPath": "/taksong/gyeonggi/osan-si/",
    "toPath": "/taksong/seoul/",
    "fromNote": "오산시에서 서울로 차량을 보낼 때는 세교지구 등 실제 차량 소재지와 서울의 수령 장소를 구분해 전달하세요. 기록만으로 세교 출발이나 중고차 매매에 따른 이동을 특정할 수 없습니다.",
    "toNote": "서울에서 오산 출발 차량을 받으려면 실제 도착 자치구, 건물 진입 조건, 수령 가능 시간을 확인하세요. 서울 내 특정 구와 차량 종류는 공개 기록에 없으며 현재 견적은 별도입니다."
  },
  {
    "service": "taksong",
    "date": "2026-11-03",
    "departure": "인천",
    "destination": "양주시",
    "fare": "40,000원",
    "fromRegion": "인천광역시",
    "toRegion": "경기도 양주시",
    "fromPath": "/taksong/incheon/",
    "toPath": "/taksong/gyeonggi/yangju-si/",
    "fromNote": "인천에서 양주로 차량을 보내려면 실제 출발 구와 주차 장소, 차종 및 양주 인계 시각을 먼저 확인하세요. 이 기록은 인천공항이나 수출단지에서 출발한 것으로 해석하지 않습니다.",
    "toNote": "양주시에서 인천 출발 차량을 수령할 때는 옥정·회천 등 생활권과 읍면의 실제 인계 주소를 구분해 알려주세요. 기록의 도착 범위는 양주시이며 세부 지점이나 고정 요금은 확인되지 않습니다."
  },
  {
    "service": "daeri",
    "date": "2026-10-23",
    "departure": "봉천동",
    "destination": "사당동",
    "fare": "20,000원",
    "fromRegion": "서울특별시 관악구",
    "toRegion": "서울특별시 동작구",
    "fromPath": "/daeri/seoul/gwanak-gu/",
    "toPath": "/daeri/seoul/dongjak-gu/",
    "fromNote": "관악구 봉천동에서 사당동으로 귀가할 때는 언덕길·골목과 차량의 실제 주차 위치를 확인하고 희망 출발 시각 및 경유 여부를 알려주세요. 기록에는 특정 음식점이나 출발 시각이 공개되지 않았습니다.",
    "toNote": "동작구 사당동 도착 대리운전은 사당역 인근과 주택가 등 실제 하차 주소 및 차량을 세울 위치를 구분하여 상담하세요. 봉천동 출발 기록이며 사당역 도착 또는 역방향 요금으로 단정하지 않습니다."
  },
  {
    "service": "daeri",
    "date": "2026-11-20",
    "departure": "경상북도 구미시 형곡동",
    "destination": "대구광역시 달서구 이곡동",
    "fare": "50,000원",
    "fromRegion": "경상북도 구미시",
    "toRegion": "대구광역시 달서구",
    "fromPath": "/daeri/gyeongbuk/gumi-si/",
    "toPath": "/daeri/daegu/dalseo-gu/",
    "fromNote": "형곡동에서 달서구로 이동하려면 모임 장소와 실제 차량 주차 위치, 출차 가능 시각을 구분해 주세요. 시외 귀가이므로 도착 후 기사 복귀 여건도 확인합니다.",
    "toNote": "이곡동 도착 시 아파트나 상가 등 실제 하차 지점과 최종 주차 위치를 확인하세요. 구미 형곡동에서 출발한 기록이며 이곡동 출발 역방향 요금은 별도입니다."
  },
  {
    "service": "daeri",
    "date": "2026-11-19",
    "departure": "강원특별자치도 횡성군 횡성읍",
    "destination": "강원특별자치도 원주시 태장동",
    "fare": "25,000원",
    "fromRegion": "강원특별자치도 횡성군",
    "toRegion": "강원특별자치도 원주시",
    "fromPath": "/daeri/gangwon/hoengseong-gun/",
    "toPath": "/daeri/gangwon/wonju-si/",
    "fromNote": "횡성읍에서 원주로 귀가할 때 읍내 실제 차량 소재지와 희망 출발 시각을 확인하세요. 읍면별 기사 접근 조건이 다르므로 다른 횡성군 지역의 배차나 요금으로 확대하지 않습니다.",
    "toNote": "태장동에서 차량을 세울 정확한 위치와 도착 후 주차 방법을 알려주세요. 횡성읍 출발 기록으로 원주혁신도시나 다른 원주 지역에서 출발했다는 의미가 아닙니다."
  },
  {
    "service": "taksong",
    "date": "2026-11-19",
    "departure": "경기도 부천시 원미구 중동",
    "destination": "강원특별자치도 정선군 사북읍",
    "fare": "130,000원",
    "fromRegion": "경기도 부천시 원미구",
    "toRegion": "강원특별자치도 정선군",
    "fromPath": "/taksong/gyeonggi/bucheon-si/wonmi-gu/",
    "toPath": "/taksong/gangwon/jeongseon-gun/",
    "fromNote": "중동에서 사북읍까지 차량을 보낼 때 출발 주차장 출차 승인과 수령인의 가능 시간을 함께 조율하세요. 장거리 이동이므로 통행료 포함 여부를 새 견적에서도 별도로 확인합니다.",
    "toNote": "정선 사북읍에서 수령할 차량은 실제 인계 지점과 수령 시각, 도로 접근 및 주차 조건을 먼저 지정하세요. 특정 숙박시설이나 사업장 인수 실적을 뜻하지 않습니다."
  },
  {
    "service": "daeri",
    "date": "2026-11-19",
    "departure": "경상남도 함안군 칠서면",
    "destination": "경상남도 창원시 마산합포구 교방동",
    "fare": "30,000원",
    "fromRegion": "경상남도 함안군",
    "toRegion": "경상남도 창원시 마산합포구",
    "fromPath": "/daeri/gyeongnam/haman-gun/",
    "toPath": "/daeri/gyeongnam/changwon-si/masanhappo-gu/",
    "fromNote": "칠서면의 읍면 도로와 사업장·주거지 등 실제 차량 위치를 구분하여 출발 일정을 상담하세요. 특정 산업단지에서 출발했거나 기사 상주가 확인된 기록은 아닙니다.",
    "toNote": "교방동 도착 고객은 골목 또는 공동주택 출입 방법과 최종 주차 위치를 알려주세요. 함안 칠서면 출발 기록으로 마산합포구 출발 요금과는 구분합니다."
  },
  {
    "service": "daeri",
    "date": "2026-11-18",
    "departure": "울산광역시 남구 달동",
    "destination": "경상북도 경주시 외동읍",
    "fare": "30,000원",
    "fromRegion": "울산광역시 남구",
    "toRegion": "경상북도 경주시",
    "fromPath": "/daeri/ulsan/nam-gu/",
    "toPath": "/daeri/gyeongbuk/gyeongju-si/",
    "fromNote": "울산 달동 출발은 상가 이용 장소와 실제 차량 주차장을 별도로 전달하고 외동읍 도착 주소를 확인하세요. 시외 이동은 출발 시간과 복귀 조건에 따라 상담합니다.",
    "toNote": "경주 외동읍은 목적지 주거지나 사업장의 정확한 출입 위치와 주차 가능 여부를 확인해야 합니다. 이 기록은 특정 공장 근무자 운행 또는 경주 시내 출발 사례로 볼 수 없습니다."
  },
  {
    "service": "taksong",
    "date": "2026-11-16",
    "departure": "경상북도 의성군 의성읍",
    "destination": "경기도 군포시 부곡동",
    "fare": "200,000원",
    "fromRegion": "경상북도 의성군",
    "toRegion": "경기도 군포시",
    "fromPath": "/taksong/gyeongbuk/uiseong-gun/",
    "toPath": "/taksong/gyeonggi/gunpo-si/",
    "fromNote": "의성읍에서 수도권으로 차량을 보낼 때 차량 시동과 주행 가능 상태, 인수 가능 장소 및 열쇠 전달 시각을 확인하세요. 장거리 견적은 통행료 조건도 새로 협의합니다.",
    "toNote": "군포 부곡동에서 차량을 받을 때 실제 수령 장소와 담당자, 건물 출입 가능 시간을 확인하세요. 의성에서 출발한 사례이며 군포의 특정 물류시설 입고 기록은 아닙니다."
  },
  {
    "service": "taksong",
    "date": "2026-11-16",
    "departure": "경상북도 문경시 문경읍",
    "destination": "대구광역시 남구 봉덕동",
    "fare": "80,000원",
    "fromRegion": "경상북도 문경시",
    "toRegion": "대구광역시 남구",
    "fromPath": "/taksong/gyeongbuk/mungyeong-si/",
    "toPath": "/taksong/daegu/nam-gu/",
    "fromNote": "문경읍 차량 보관 위치와 출차 가능한 시각을 먼저 확인하고 대구 봉덕동 인계 일정에 맞춰 상담하세요. 문경새재 등 관광지 출발이나 렌터카 회수 실적으로 단정하지 않습니다.",
    "toNote": "봉덕동 수령인은 차량을 세울 정확한 위치와 열쇠 인수 방법을 알려주세요. 문경읍에서 보낸 기록으로 대구 남구 출발 문경행 요금은 별도로 산정합니다."
  },
  {
    "service": "taksong",
    "date": "2026-11-09",
    "departure": "용인시",
    "destination": "강릉시",
    "fare": "110,000원",
    "fromRegion": "경기도 용인시",
    "toRegion": "강원특별자치도 강릉시",
    "fromPath": "/taksong/gyeonggi/yongin-si/",
    "toPath": "/taksong/gangwon/gangreung-si/",
    "fromNote": "용인시에서 강릉으로 차량을 보낼 때 기흥·수지·처인 중 실제 차량 소재지와 강릉 수령 일정을 확인하세요. 기록은 용인시 단위로 공개되어 세부 출발 구나 주행 경로를 특정하지 않습니다.",
    "toNote": "강릉에서 수령할 차량은 실제 인계 위치, 수령 가능 시간과 주차 방법을 확인하세요. 강릉역이나 경포해변 도착으로 확인된 것은 아니며 강릉 출발 역방향은 새 견적을 받으세요."
  },
  {
    "date": "2026-12-30",
    "service": "taksong",
    "departure": "경기도 평택시 월곡동",
    "destination": "서울특별시 종로구 계동",
    "fare": "70,000원",
    "fromRegion": "경기도 평택시",
    "toRegion": "서울특별시 종로구",
    "fromPath": "/taksong/gyeonggi/pyeongtaek-si/",
    "toPath": "/taksong/seoul/jongro-gu/",
    "fromNote": "평택 월곡동 차량의 실제 보관 위치와 출차 가능 시각을 확인하고 서울 인계 시간을 맞추세요. 기록에 특정 매매단지 출고는 확인되지 않습니다.",
    "toNote": "종로 계동에서 차량을 받을 때 골목 진입과 주차 가능한 인계 장소를 지정하세요. 평택 출발 기록이며 종로 출발 역방향은 별도 견적입니다."
  },
  {
    "date": "2026-12-30",
    "service": "daeri",
    "departure": "경기도 김포시 구래동",
    "destination": "경기도 김포시 양촌읍",
    "fare": "15,000원",
    "fromRegion": "경기도 김포시 구래동",
    "toRegion": "경기도 김포시 양촌읍",
    "fromPath": "/daeri/gyeonggi/gimpo-si/gurae-dong/",
    "toPath": "/daeri/gyeonggi/gimpo-si/yangchon-eup/",
    "fromNote": "구래동에서 양촌읍으로 귀가할 때 차량이 있는 건물의 출구와 실제 호출 위치를 알려주세요. 특정 음식점 이용은 확인되지 않았습니다.",
    "toNote": "양촌읍의 실제 하차 주소와 최종 주차 위치를 확인하세요. 구래동 출발 기록이며 양촌읍 전체에 동일한 요금을 적용하지 않습니다."
  },
  {
    "date": "2026-12-29",
    "service": "daeri",
    "departure": "광주광역시 광산구 도산동",
    "destination": "광주광역시 서구 금호동",
    "fare": "20,000원",
    "fromRegion": "광주광역시 광산구",
    "toRegion": "광주광역시 서구",
    "fromPath": "/daeri/gwangju/gwangsan-gu/",
    "toPath": "/daeri/gwangju/seo-gu/",
    "fromNote": "광산구 도산동에서 서구 금호동으로 이동할 때 실제 차량 주차 위치와 희망 출발 시간을 알려주세요. 특정 상가나 식당 출발 기록은 아닙니다.",
    "toNote": "금호동 도착 시 차량을 세울 정확한 주차 위치와 진입 방법을 확인하세요. 도산동 출발 기록으로 서구 출발 요금은 별도로 조회합니다."
  },
  {
    "date": "2026-12-29",
    "service": "taksong",
    "departure": "충청북도 청주시 흥덕구 복대동",
    "destination": "충청북도 음성군 맹동면",
    "fare": "45,000원",
    "fromRegion": "충청북도 청주시 흥덕구",
    "toRegion": "충청북도 음성군",
    "fromPath": "/taksong/chungbuk/cheongju-si/heungdeok-gu/",
    "toPath": "/taksong/chungbuk/eumseong-gun/",
    "fromNote": "복대동 출발 차량은 출차 승인, 열쇠 전달 담당자와 맹동면 수령 시각을 정하세요. 산업단지나 정비센터 출고 실적으로 표시하지 않습니다.",
    "toNote": "음성군 맹동면에서 차량을 받는 담당자와 실제 인계 위치를 지정하세요. 음성 출발이나 특정 사업장 입고 실적은 확인되지 않았습니다."
  },
  {
    "date": "2026-12-26",
    "service": "taksong",
    "departure": "서울특별시 서초구 서초동",
    "destination": "부산광역시 해운대구 중동",
    "fare": "140,000원",
    "fromRegion": "서울특별시 서초구",
    "toRegion": "부산광역시 해운대구",
    "fromPath": "/taksong/seoul/seocho-gu/",
    "toPath": "/taksong/busan/haeundae-gu/",
    "fromNote": "서초동에서 부산까지 보내는 차량은 차종·정상 주행 가능 여부와 인수 시각, 해운대 수령 일정을 확인하세요. 특정 업체 출고 기록은 아닙니다.",
    "toNote": "해운대 중동 도착 차량은 실제 수령지와 주차장 출입, 담당자 가능 시간을 맞추세요. 서초동 출발 장거리 기록이며 역방향의 확정요금은 아닙니다."
  }
];
function createRegionalEvidenceJourneys({reviewedRides,publicationQueue=[],publishedCases,regionByFullName,servicePath,owners,esc,autoLimit=25}){
 const publicById=new Map([...reviewedRides,...publicationQueue].filter(x=>x.verified===true&&x.status==='completed'&&['taksong','daeri'].includes(x.service)).map(x=>[identifier(x),x]));
 const publishedById=new Map(publishedCases.map(x=>[x.id,x]));
 const map=new Map(),reviewLinks=new Map();
 const reserved=new Set(plans.flatMap(p=>[p.service+'|'+p.fromRegion,p.service+'|'+p.toRegion]));
 const manualIds=new Set(plans.map(identifier));
 for(const p of plans){
  const id=identifier(p),source=publicById.get(id),published=publishedById.get(id);
  const from=regionByFullName.get(p.fromRegion),to=regionByFullName.get(p.toRegion);
  if(!source||!published||published.service!==p.service||published.path!=='/reviews/verified/'+id+'/'||
     published.rideDate!==source.date||published.departure!==source.departure||published.destination!==source.destination||published.fare!==source.fare||
     !owners[published.path]||!from||!to||servicePath(from,p.service)!==p.fromPath||servicePath(to,p.service)!==p.toPath||
     !owners[p.fromPath]||!owners[p.toPath])continue;
  map.set(p.service+'|'+p.fromRegion,{p,source,published,origin:true,other:p.toPath,note:p.fromNote});
  map.set(p.service+'|'+p.toRegion,{p,source,published,origin:false,other:p.fromPath,note:p.toNote});
  reviewLinks.set(published.path,{p,source});
 }
 // Bounded automatic discovery: exact full legal names only, no prefix,
 // alias, nearby-region, or reverse-ride inference. Preserve all manual pairs.
 const max=Math.min(25,Math.max(0,Number.isInteger(autoLimit)?autoLimit:0));
 let autoCount=0;
 const recent=[...publishedCases].sort((a,b)=>String(b.rideDate).localeCompare(String(a.rideDate))||String(a.id).localeCompare(String(b.id)));
 for(const published of recent){
  if(autoCount>=max)break;
  const id=published.id,source=publicById.get(id);
  if(manualIds.has(id)||reviewLinks.has(published.path)||!source||published.service!==source.service||
     published.path!=='/reviews/verified/'+id+'/'||!owners[published.path]||
     published.rideDate!==source.date||published.departure!==source.departure||published.destination!==source.destination||published.fare!==source.fare)continue;
  const from=regionByFullName.get(source.departure),to=regionByFullName.get(source.destination);
  if(!from||!to||from.full_name===to.full_name)continue;
  const fromKey=source.service+'|'+from.full_name,toKey=source.service+'|'+to.full_name;
  if(reserved.has(fromKey)||reserved.has(toKey)||map.has(fromKey)||map.has(toKey))continue;
  const fromPath=servicePath(from,source.service),toPath=servicePath(to,source.service);
  if(!fromPath||!toPath||fromPath===toPath||!owners[fromPath]||!owners[toPath])continue;
  const p={fromRegion:from.full_name,toRegion:to.full_name,fromPath,toPath,service:source.service};
  const fromNote=source.service==='daeri'
   ?source.departure+'에서 출발할 때 실제 차량 주차 위치와 희망 출발 시각, 경유 여부를 확인해 주세요.'
   :source.departure+'에서 차량을 인수할 때 실제 주차 위치, 열쇠 전달자, 출차 가능 시각을 확인해 주세요.';
  const toNote=source.service==='daeri'
   ?source.destination+'에 도착할 때 실제 하차 주소와 최종 주차 위치를 확인해 주세요.'
   :source.destination+'에서 수령할 실제 인계 주소, 담당자 및 인계 가능 시각을 확인해 주세요.';
  map.set(fromKey,{p,source,published,origin:true,other:toPath,note:fromNote});
  map.set(toKey,{p,source,published,origin:false,other:fromPath,note:toNote});
  reviewLinks.set(published.path,{p,source});
  autoCount++;
 }
 function render(r,kind){
  const item=map.get(kind+'|'+r.full_name);if(!item)return '';
  const {source,published,origin,other,note}=item;
  const role=origin?'출발':'도착',label=kind==='daeri'?'대리운전':'자동차탁송';
  const quote='/fare/?'+new URLSearchParams({service:kind,from:source.departure,to:source.destination});
  return '<section id="regional-source-directed-journey-20261125" aria-label="'+esc(r.full_name.replace(/\s*\(직할\)\s*/g,' ')+' 공개 운행 '+role+' 안내')+'"><h2>'+esc(r.name+' '+label+' 실제 '+role+' 기록과 예약 준비')+'</h2>'+
   '<p><a href="'+esc(published.path)+'">'+esc(source.departure+' → '+source.destination)+'</a> · <time datetime="'+esc(source.date)+'">'+esc(source.date)+'</time> · 당시 '+esc(source.fare)+(published.tollIncluded?' (통행료 포함)':'')+' · 이 지역 '+role+' 기록</p>'+
   '<p>'+esc(note)+'</p><p><a href="'+esc(quote)+'">기록 구간 현재 예상요금 조회</a> · <a href="'+esc(other)+'">'+esc((origin?source.destination:source.departure)+' '+(origin?'도착':'출발')+' 지역 안내')+'</a></p>'+
   '<p>기록 금액은 당시 요금입니다. 역방향은 별도 견적이며 실제 차량 위치를 입력해야 합니다.</p></section>';
 }
 function renderReviewLinks(reviewPath){
  const item=reviewLinks.get(reviewPath);if(!item)return '';
  const {p,source}=item,label=p.service==='daeri'?'대리운전':'자동차탁송';
  const clean=full=>full.replace(/\s*\(직할\)\s*/g,' ');
  return '<section id="verified-review-region-links-20261126"><h2>이 운행기록의 출발·도착 지역 '+label+' 안내</h2>'+
   '<ul><li><a href="'+esc(p.fromPath)+'">'+esc(clean(p.fromRegion)+' '+label+' 출발 지역 안내')+'</a> — '+esc(source.departure)+' 출발 기록</li>'+
   '<li><a href="'+esc(p.toPath)+'">'+esc(clean(p.toRegion)+' '+label+' 도착 지역 안내')+'</a> — '+esc(source.destination)+' 도착 기록</li></ul>'+
   '<p>원본 기록에 확인되는 지역 범위의 안내입니다. 정확한 주소, 역방향 운행 실적, 현재 요금 또는 기사 상주를 의미하지 않습니다.</p></section>';
 }
 return {render,renderReviewLinks,size:map.size,reviewCount:reviewLinks.size,autoCount,regions:[...map.keys()]};
}
module.exports={createRegionalEvidenceJourneys,plans};
