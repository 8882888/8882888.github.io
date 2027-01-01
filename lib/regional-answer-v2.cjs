'use strict';
// Keep the canonical regional answer output identical while isolating its dependencies.
// Input evidence is already privacy-filtered and matched by the existing server.
// Owner field experience: suburban meals, restaurant car parks and post-round gatherings.
// Public place corroboration: Korean Tourism Organization (Seokmo-ri), Pocheon official
// Soheul-eup district and Yangju official tourism / KTO Jangheung tourism guide.
// Local advice is conditional, not a claim of measured orders, guaranteed dispatch or fixed fares.
// Industrial areas selected from the current canonical regional route inventory.
// Industrial-location reference: https://stat.molit.go.kr/portal/cate/statView.do?hFormId=1820&hRsId=12
// Pickup instructions are conditional; do not claim restaurant counts or ride volume.
const industrialDiningRegions=Object.freeze({
 "경기도 안산시": [
  "안산 반월산단",
  "반월산단 사업장과 상가 주차장 중 실제 출발 위치를 구분하세요.",
  "/daeri/gyeonggi/ansan-si/"
 ],
 "경기도 시흥시": [
  "시흥 시화산단",
  "시화산단 방문 후 다른 상권에서 식사했다면 차량을 세운 식당 지점 주소를 전달하세요.",
  "/daeri/gyeonggi/siheung-si/"
 ],
 "경기도 화성시": [
  "화성 산업단지",
  "사업장 간 거리가 긴 일정은 식사 장소와 직원별 최종 하차지를 먼저 정하세요.",
  "/daeri/gyeonggi/hwaseong-si/"
 ],
 "경기도 평택시": [
  "평택 산업단지",
  "출장 차량이 공장에 남아 있는지 식당으로 이동했는지 확인하고 출발지를 정하세요.",
  "/daeri/gyeonggi/pyeongtaek-si/"
 ],
 "경기도 김포시": [
  "김포 산업단지",
  "신도시 외곽 식당이나 양촌읍 주변 출발은 실제 주차 구역을 알려주세요.",
  "/daeri/gyeonggi/gimpo-si/"
 ],
 "인천광역시 남동구": [
  "인천 남동산단",
  "남동산단 내 사업장 출입문과 식당 주차장 출발을 구분하세요.",
  "/daeri/incheon/namdong-gu/"
 ],
 "강원특별자치도 원주시": [
  "원주 산업단지",
  "출장 후 저녁 식사에서 시외 귀가가 이어진다면 목적지와 출발 예정 시각을 같이 알려주세요.",
  "/daeri/gangwon/wonju-si/"
 ],
 "충청북도 진천군": [
  "진천 산업단지",
  "사업장 단체 회식은 인원뿐 아니라 실제 차량 대수와 차량별 도착지를 구분하세요.",
  "/daeri/chungbuk/jincheon-gun/"
 ],
 "충청북도 음성군": [
  "음성 산업단지",
  "산업단지 방문 일정과 식사 종료 예정 시각을 나누어 알려주세요.",
  "/daeri/chungbuk/eumseong-gun/"
 ],
 "충청북도 청주시": [
  "청주 산업단지",
  "출장·회의 후 식당 출발은 청주시 내 구·읍·면과 실제 주소를 확인하세요.",
  "/daeri/chungbuk/cheongju-si/"
 ],
 "충청남도 천안시": [
  "천안 산업단지",
  "다른 공장이나 거래처를 경유한 뒤 식사한다면 마지막 차량 주차 장소를 알려주세요.",
  "/daeri/chungnam/cheonan-si/"
 ],
 "충청남도 아산시": [
  "아산 산업단지",
  "업무 종료 후 외곽 식당에서 출발할 때 주차장 진입로와 식사 종료 시각을 알려주세요.",
  "/daeri/chungnam/asan-si/"
 ],
 "충청남도 당진시": [
  "당진 산업단지",
  "사업장 방문과 식당 귀가 일정은 별도로 구분하고 차량별 하차 주소를 전달하세요.",
  "/daeri/chungnam/dangjin-si/"
 ],
 "충청남도 서산시": [
  "서산 산업단지",
  "업무시설 출입 제한이 있는 경우 실제 기사 만남 위치를 사전에 협의하세요.",
  "/daeri/chungnam/seosan-si/"
 ],
 "부산광역시 강서구": [
  "부산 녹산산단",
  "명지·녹산 일대에서 회식 후 출발할 때 식당 지점과 주차구역을 확인하세요.",
  "/daeri/busan/gangseo-gu/"
 ],
 "대구광역시 달서구": [
  "대구 성서산단",
  "성서산단 주변 식당에서 시외 귀가하는 차량은 도착지별로 예약을 상담하세요.",
  "/daeri/daegu/dalseo-gu/"
 ],
 "울산광역시 남구": [
  "울산 남구 산업단지",
  "업무 종료 뒤 다른 상권에서 식사하는 경우 사업장 주소 대신 최종 주차 주소를 전달하세요.",
  "/daeri/ulsan/nam-gu/"
 ],
 "경상북도 구미시": [
  "구미 산업단지",
  "거래처 방문 이후 식사 일정이 연장되면 희망 출발 시각을 다시 확인하세요.",
  "/daeri/gyeongbuk/gumi-si/"
 ],
 "경상북도 포항시": [
  "포항 산업단지",
  "산업단지 방문과 식당 주차 차량 출발을 구분하고 귀가 방향을 알려주세요.",
  "/daeri/gyeongbuk/pohang-si/"
 ],
 "경상남도 창원시": [
  "창원 산업단지",
  "회사 회식 차량이 여러 대일 경우 차량별 키 전달과 출발 시간을 정리하세요.",
  "/daeri/gyeongnam/changwon-si/"
 ],
 "경상남도 거제시": [
  "거제 조선업 사업장",
  "조선업 사업장 출입과 외부 음식점 출발을 구분하고 기사 만남 장소를 확인하세요.",
  "/daeri/gyeongnam/geoje-si/"
 ],
 "광주광역시 광산구": [
  "광주 광산구 산업단지",
  "산업단지 인근 상권에서 회식이 끝나면 실제 차량 위치를 기준으로 상담하세요.",
  "/daeri/gwangju/gwangsan-gu/"
 ],
 "전북특별자치도 군산시": [
  "군산 산업단지",
  "시외 출장 이후 식당 출발은 목적지와 경유 여부를 미리 확인하세요.",
  "/daeri/jeonbuk/gunsan-si/"
 ],
 "전북특별자치도 익산시": [
  "익산 산업단지",
  "동일 상호 식당이 있는 경우 실제 지점과 주차 위치를 확인하세요.",
  "/daeri/jeonbuk/iksan-si/"
 ],
 "전라남도 여수시": [
  "여수 산업단지",
  "산업단지 업무 종료와 해안 식당 식사 일정을 구분하고 주차 주소를 알려주세요.",
  "/daeri/jeonnam/yeosu-si/"
 ],
 "전라남도 광양시": [
  "광양 산업단지",
  "외지 출장 후 회식에서 장거리 귀가할 경우 기사 복귀 조건도 상담하세요.",
  "/daeri/jeonnam/gwangyang-si/"
 ]
});
const suburbanDiningLocal=Object.freeze({
 // Source review: Uiwang and Yangpyeong tourism, Daegu Dong-gu food guide,
 // Ulju Bulgogi Special District, Chungnam/Chungbuk tourism, Yeosu tourism,
 // and VisitJeju Aewol. These identify pickup areas, not verified golf trips.
 "경기도 의왕시": ["백운호수대리운전 · 호숫가 맛집·카페 식사 후 귀가","백운호수 주변에는 음식점과 카페가 있어 점심·저녁 모임 후 실제 차량이 있는 식당을 출발지로 알려주세요. 라운딩 후 호숫가 식당에서 모이는 경우 차량별 귀가 목적지와 식사 종료 예정 시각을 확인합니다."],
 "경기도 양평군": ["양평 북한강·서종면 식당 대리운전","양평의 골프·나들이 일정 후 북한강변 식당이나 카페로 이동했다면 실제 식사 장소와 주차 위치를 알려주세요. 서울·경기 등 장거리 귀가 시 도로거리와 기사 복귀 조건을 함께 상담합니다."],
 "경기도 양평군 서종면": ["서종면대리운전 · 북한강로 문호리 식당·카페","서종면 북한강로 주변 음식점에서 출발할 때에는 상호와 차량이 주차된 위치, 진입 방향을 구분해 주세요. 모임이 끝난 뒤 여러 대가 출발하면 각 차량의 도착 주소를 미리 정합니다."],
 "대구광역시 동구": ["팔공산대리운전 · 동화마을·서촌 먹거리촌","팔공산 동화마을과 서촌 먹거리촌에서 식사했을 때는 계곡·관광시설 입구가 아닌 실제 식당 주차장을 출발지로 접수하세요. 라운딩 뒤 백숙·장어 등 식사 모임을 마치는 시간과 대구 시내 또는 다른 시·군 목적지를 알려주세요."],
 "울산광역시 울주군": ["언양·봉계 한우불고기특구 대리운전","언양 또는 두동면 봉계리 한우불고기 식당에서 귀가할 때는 두 식사 지역을 혼동하지 않도록 실제 상호·주소를 전달하세요. 골프 일정 뒤 단체 식사를 마친 경우 울산·양산·부산 등 차량별 목적지로 예약 상담합니다."],
 "울산광역시 울주군 언양읍": ["언양대리운전 · 한우불고기 식당가","언양읍 한우불고기 식당에서 점심·저녁 모임 뒤 출발한다면 식당 전용 주차장 또는 인근 주차 위치를 확인하세요. 식사 종료 시각과 기사 만남 장소, 장거리 귀가 여부를 먼저 상담합니다."],
 "충청남도 공주시": ["동학사대리운전 · 계룡산 반포면 음식점","계룡산 동학사 주변 반포면 학봉리 식사 장소에서 출발할 때에는 등산로 입구와 식당 주차장을 구분하세요. 골프 모임 뒤 식당에서 출발하는 경우에도 차량이 있는 주소와 대전·세종·공주 등 목적지를 알려주세요."],
 "충청북도 충주시": ["수안보대리운전 · 온천지구 식사 후 귀가","수안보 온천지구에서 관광이나 골프 일정을 마친 뒤 식사할 경우 온천시설 또는 음식점 중 실제 차량이 주차된 곳을 확인하세요. 숙소까지의 이동, 충주 시내 또는 다른 시·군 장거리 귀가 조건을 구분해 상담합니다."],
 "전라남도 여수시": ["여수 돌산 횟집·해안 음식점 대리운전","여수의 골프나 관광 일정 후 돌산 해안 음식점에서 모이는 경우 실제 식당 주소와 차량 위치를 알려주세요. 돌산대교 등 이동 구간에 따라 귀가 동선이 달라질 수 있어 숙소·시내·타 지역 목적지를 먼저 확인합니다."],
 "전라남도 여수시 돌산읍": ["돌산대리운전 · 횟집·향토음식점 식사 후 귀가","돌산읍 돌산로와 해안 마을 음식점에서 식사를 마친 뒤 기사와 만날 식당 출입구를 알려주세요. 차량이 다른 항구나 공영주차장에 있다면 실제 주차 주소로 배차 상담을 진행합니다."],
 "제주특별자치도 제주시": ["제주 애월 해안도로 식당·카페 대리운전","제주시 골프·관광 일정 후 애월 해안도로로 이동해 식사한 경우 숙소나 골프장이 아닌 실제 식당 주소가 출발지입니다. 제주 시내·서귀포 등 차량별 귀가 목적지와 출발 예정 시간을 알려주세요."],
 "제주특별자치도 제주시 애월읍": ["애월대리운전 · 애월 해안도로 식당·카페","애월해안로 주변 식당이나 카페에서 점심·저녁 모임을 마친 뒤에는 주차 위치와 실제 만남 장소를 알려주세요. 라운딩 후 단체 귀가나 숙소 이동은 차량별 목적지와 배차 가능 여부를 미리 상담합니다."],
 // Regional source review: Chuncheon municipal restaurant list; Pyeongchang tourism;
 // KTO Hoengseong/Dunnae and Sunchang/Gangcheon; Chungnam tourism Asan/Songak;
 // Gyeongju tourism Bomun; Yangsan city Tongdosa guide; VisitJeju Jungmun.
 "강원특별자치도 춘천시": ["춘천 신북읍 닭갈비·막국수 식사 후 대리운전","춘천 신북읍 식당으로 골프나 나들이 일정을 마치고 이동했다면 골프장 주소 대신 실제 식당 주소를 알려주세요. 여러 대가 춘천 시내·수도권으로 각자 귀가할 때는 차량별 도착지와 식사 종료 시각을 나눠 상담합니다."],
 "강원특별자치도 춘천시 신북읍": ["신북읍대리운전 · 닭갈비·막국수 음식점","신북읍 신샘밭로·상천길 주변 식사 장소에서 출발할 때 음식점 상호와 차량이 있는 주차 구역을 전달하세요. 점심·저녁 모임을 마치는 시각과 기사 만남 위치를 정해 예약 상담합니다."],
 "강원특별자치도 평창군": ["평창 봉평 메밀음식점·리조트 주변 대리운전","평창의 골프·리조트 일정 후 봉평 음식점으로 이동한 경우 숙소나 골프장이 아닌 식당이 실제 귀가 출발지입니다. 산간 지역은 식사 후 출발 시간과 도착 시·군, 기사 복귀 조건을 미리 상담하세요."],
 "강원특별자치도 평창군 봉평면": ["봉평대리운전 · 메밀음식점 식사 후 귀가","봉평 메밀음식점에서 식사 후 귀가할 때 장터·문화제 행사장 주차 구역과 식당 차량 위치를 구분하세요. 관광 성수기와 비수기의 배차 조건이 다를 수 있으므로 희망 출발 시각을 전달합니다."],
 "강원특별자치도 횡성군": ["횡성 둔내 한우 식당·골프장 모임 대리운전","둔내면 한우 음식점에서 라운딩 후 단체 식사를 하는 일정은 식사 종료 시각과 주차 위치를 먼저 정하세요. 원주·수도권 등 장거리 귀가 차량은 목적지를 각각 알려주고 기사 접근·복귀 여부를 미리 상담합니다."],
 "충청남도 아산시": ["아산 외암마을·송악면 외곽 식당 대리운전","아산 외암마을 인근 식사 장소를 이용한 뒤에는 실제 식당 주차 주소와 귀가 목적지를 알려주세요. 골프 라운딩·관광 일정을 마치고 천안·아산 신도시 등으로 이동하는 경우 차량별 출발 시각을 확인합니다."],
 "충청남도 아산시 송악면": ["송악면대리운전 · 외암민속마을 저잣거리","외암민속마을 저잣거리 음식점에서 식사한 뒤 출발할 때는 관광지 입구와 차량이 있는 주차장을 구분하세요. 점심·저녁 모임 종료 후 기사와 만날 장소 및 도착 주소를 전달해 주세요."],
 "경상북도 경주시": ["경주 보문관광단지 맛집·골프장 대리운전","보문관광단지 음식점이나 북군동 식사 장소에서 라운딩 뒤 귀가하는 경우 식당 이름과 차량 주차 위치를 실제 출발지로 접수하세요. 숙소 귀가와 포항·울산·대구 방향 장거리 이동을 구분해 상담합니다."],
 "경상남도 양산시": ["양산 통도사·하북면 식당가 대리운전","하북면 통도사 주변 식사 장소로 골프나 관광 이후 이동했다면 원래 라운딩 장소가 아닌 식당에서 차량을 인수합니다. 양산 시가지나 부산·울산 등 귀가 목적지와 모임 종료 시각을 확인하세요."],
 "경상남도 양산시 하북면": ["하북면대리운전 · 통도사 산채거리·지산마을 먹거리촌","통도사 입구 산채음식점이나 지산마을 먹거리촌에서 식사를 마친 뒤에는 식당 출입구와 실제 차량 주차 위치를 구분하세요. 식사 종료 예상 시간과 차량별 목적지를 알려주시면 편도 귀가 상담에 도움이 됩니다."],
 "전북특별자치도 순창군": ["순창 강천산 식당가 대리운전","팔덕면 강천산 상가에서 식사를 마친 뒤에는 공원 주차장 또는 식당별 차량 보관 장소를 구분해 알려주세요. 산행이나 골프 일정 후 다른 식당에서 출발하는 경우 실제 출발 장소와 광주·전주 등 목적지를 확인합니다."],
 "제주특별자치도 서귀포시": ["서귀포 중문관광단지 식당·골프장 대리운전","서귀포 골프장이나 관광 일정을 마치고 중문관광단지 입구 음식점에서 식사했다면 골프장과 식당 중 차량이 있는 곳을 정확히 알려주세요. 서귀포 숙소 귀가와 제주시 방향 장거리를 구분해 상담합니다."],
 "제주특별자치도 서귀포시 중문동": ["중문대리운전 · 중문관광단지 식사 후 숙소 귀가","중문관광단지 입구의 흑돼지·향토음식점에서 저녁 모임 후 귀가할 때는 차량 주차 구역과 실제 숙소 주소를 전달하세요. 라운딩 후 단체 식사라면 차량별 귀가 위치와 출발 시각을 미리 확인합니다."],
 // Source: Yongin City Tourism and KTO Gogi-ri / Muk-ri dining guides; Gijang
 // County tourism, Damyang County restaurant list, Daejeon City/Council Daecheongho guide.
 '경기도 용인시': ['용인 골프장 라운딩 후 식사·고기리대리운전','수지구 고기리(고기동)나 처인구 묵리처럼 외곽 식사 장소로 이동한 경우 실제 출발지는 골프장이 아닌 식당 주차장입니다. 라운딩과 식사 종료 예상 시각, 각 차량의 귀가 목적지를 알려주세요.'],
 '경기도 용인시 수지구': ['수지 고기리대리운전 · 고기동 식당가','고기리 계곡 주변 음식점·카페에서 식사 후 귀가할 때는 식당의 실제 주차 위치와 출입구를 전달하세요. 골프 라운딩 후 식사가 예정돼 있다면 식사 종료 시각을 기준으로 예약 상담하고 수지·분당 등 귀가 목적지를 구분하세요.'],
 '경기도 용인시 수지구 고기동': ['고기리대리운전 · 고기동대리운전 전화번호와 대리비','고기리로도 불리는 고기동의 계곡 주변 식당·카페에서 점심이나 저녁 식사를 마친 뒤 차량으로 귀가할 경우 식당 상호, 주차 구역, 실제 만남 위치를 알려주세요. 라운딩 후 식사 모임은 종료 예상 시각과 차량별 귀가 목적지로 예약 상담합니다.'],
 '경기도 용인시 처인구 이동읍': ['묵리대리운전 · 이동읍 계곡 식당가 귀가','묵리계곡 주변 음식점이나 카페에서 모임을 마친 뒤에는 차량이 있는 식당 주소와 출입구를 확인하세요. 라운딩 후 식사 장소가 변경된 경우 변경된 장소 기준으로 대리비와 출발 시각을 상담합니다.'],
 '부산광역시 기장군': ['기장 대변항·연화리 횟촌 대리운전','기장 대변항과 연화리 횟촌, 철마한우촌에서 식사를 마친 뒤 귀가할 때는 식당 주차장과 항구 주변 정차 위치를 구분하세요. 라운딩 후 식당에 모이는 경우 실제 종료 예정 시각과 차량별 목적지로 예약 상담합니다.'],
 '전라남도 담양군': ['담양 떡갈비·가사문학면 외곽 식당 대리운전','담양읍과 가사문학면 음식점에서 점심·저녁 모임을 마친 뒤 광주 등으로 귀가하려면 식당의 주소와 주차 위치, 차량별 목적지를 알려주세요. 골프장 방문 후 식당으로 이동했다면 식당을 기준으로 배차 상담합니다.'],
 '대전광역시 동구': ['대청호 오백리길 주변 식당·카페 대리운전','대청호 주변 식사 장소는 도심 출발과 달리 차량 주차 위치나 기사 접근 동선 확인이 중요합니다. 호숫가 음식점에서 식사 후 귀가하거나 라운딩 모임을 마치면 식당 상호와 목적지, 희망 출발 시간을 전달하세요.'],

 '경기도 김포시': ['김포한강신도시 주변 외곽 음식점 대리운전','양촌읍 석모리처럼 신도시 외곽 식당·카페에서 점심이나 저녁 모임을 마친 뒤 귀가한다면 식당 상호와 실제 주차장 위치를 전달하세요. 구래·장기·운양 등 목적지까지 예상요금을 확인하고, 여러 대는 출발 시각별로 예약하는 것이 좋습니다.'],
 '경기도 김포시 양촌읍': ['석모리대리운전 · 점심·저녁 식사 후 귀가','석모리는 음식점과 카페가 모여 있는 양촌읍 지역입니다. 넓은 주차장을 이용한 경우에도 식당 이름, 주차 구역, 만날 출입구를 알려주세요. 식사 종료 예정 시간과 김포한강신도시 등 귀가 목적지를 미리 전달하면 배차 상담에 도움이 됩니다.'],
 '경기도 포천시': ['고모리·소흘읍 외곽 음식점 대리운전','고모리 문화거리처럼 도심과 떨어진 식사 장소에서 출발할 때에는 식사 종료 예정 시각과 실제 차량 위치를 확인하세요. 골프 라운딩 후 다른 식당으로 이동했다면 골프장이 아닌 식당 주차장을 출발지로 알려주세요.'],
 '경기도 포천시 소흘읍': ['고모리대리운전 · 식당 주차장 귀가 예약','소흘읍 고모리 문화거리 주변에서 식사나 모임을 마친 뒤 출발한다면 식당 상호와 실제 출입구를 구분하세요. 인근 골프장 이용 후 식사를 하는 경우에도 라운딩 종료가 아닌 식사 종료 시각을 기준으로 상담합니다.'],
 '경기도 양주시': ['장흥·일영·송추 유원지 음식점 대리운전','장흥면 유원지 주변 식사·가족 모임은 평일과 주말, 계절에 따라 이동 조건이 달라질 수 있습니다. 식당 주차장인지 유원지 주차장인지 구분하고, 골프 라운딩 후 식사하는 단체는 차량별 귀가 목적지를 미리 알려주세요.'],
 '경기도 양주시 장흥면': ['장흥유원지대리운전 · 일영유원지대리운전 · 송추유원지대리운전','장흥·일영·송추 유원지 주변 음식점에서 점심·저녁 식사를 마친 뒤 귀가할 때는 식당 상호와 차량 위치를 먼저 알려주세요. 계곡이나 골프장 방문 후 식사 장소가 달라질 수 있으므로 실제 출발지와 목적지를 확정하고 주말·성수기에는 미리 예약 상담하세요.'],
 // Official local tourism and municipal guides: verified pickup areas, not trip or demand records.
 "경기도 파주시": ["파주 맛고을·헤이리 주변 식사 후 대리운전","탄현면 맛고을 음식문화거리에서 장단콩 요리나 식사를 한 뒤 귀가한다면 헤이리 관광지 주소 대신 실제 음식점 주차 위치를 알려주세요. 운정·금촌 또는 서울 등 서로 다른 목적지로 가는 단체는 차량별로 예상 출발 시각을 확인하세요.","https://ggtour.or.kr/travel-info/tourism-info/725f8f70-746a-11ee-b910-0242ac120002"],
 "경기도 파주시 탄현면": ["탄현면대리운전 · 파주 맛고을 음식문화거리","맛고을 음식문화거리 일대에는 식당과 카페가 있습니다. 라운딩 뒤 식사 장소를 이용했다면 통일동산이나 헤이리 입구가 아니라 실제 음식점 상호와 주차장 진입 방향을 전달하고, 식사 종료 예상 시각을 기준으로 예약 상담하세요.","https://ggtour.or.kr/travel-info/tourism-info/725f8f70-746a-11ee-b910-0242ac120002"],
 "충청남도 부여군": ["부여 구드래 음식특화거리·나루터로 대리운전","구드래 선착장 주변 음식점에서 식사를 마친 뒤 출발할 때는 선착장과 식당 주차장을 구분하세요. 라운딩 뒤 식당으로 이동하거나 단체 식사를 했다면 목적지를 공주·논산·대전 등 차량별로 전달하고 예약 시각을 상담하세요.","https://www.buyeo.go.kr/html/tour/info/info_010402.html"],
 "경기도 광주시": ["남한산성대리운전 · 산성리 전통 음식마을","남한산성면 산성리의 전통 음식마을과 백숙 식당에서 식사 뒤 귀가할 때 산성 탐방시설 주차장인지 식당 주차장인지 확인해 주세요. 라운딩 후 모임 장소가 변경됐다면 실제 출발 주소와 귀가 목적지로 대리비를 상담합니다.","https://www.gjcity.go.kr/gjvision/apps/webzine/view/436"],
 "경기도 남양주시": ["남양주 북한강 카페거리·외곽 식사 후 대리운전","화도읍·조안면에 걸친 북한강 카페거리에서 나들이나 라운딩 후 모임을 마쳤다면 북한강로의 실제 음식점 또는 카페 주소를 확인하세요. 주차장과 도로변 만남 위치를 구분하고 서울·구리 또는 남양주 시내 등 도착지를 알려주세요.","https://www.nyj.go.kr/culture/viewTnResrceU.do?cpn=7&key=309&resrceNo=1124"],
 "경상남도 김해시": ["김해 장유 대청계곡 식당·카페 대리운전","장유 대청계곡 주변 백숙 식당이나 카페에서 식사를 마친 뒤에는 계곡 입구와 실제 차량이 있는 식당 주차장을 구분하세요. 라운딩 후 식사 일정이 있는 경우 장유·창원·부산 등 차량별 귀가 목적지와 기사 만남 시간을 미리 상담합니다.","https://gimhae.go.kr/00001.web?amode=view&cno=26289&sno=1082"]
});
function renderSuburbanDiningGuide({r,kind,sourceTopic='',sourceDetail='',esc}){
 if(kind!=='daeri'||!['시','군','구','읍','면','동','리'].includes(r.level))return '';
 let guide=Object.hasOwn(suburbanDiningLocal,r.full_name)?suburbanDiningLocal[r.full_name]:null;
 const industrial=Object.hasOwn(industrialDiningRegions,r.full_name)?industrialDiningRegions[r.full_name]:null;
 const industrialSource=Boolean(industrial)||/산업단지|산단|공단|산업시설|조선소|조선업/.test(sourceTopic+' '+sourceDetail);
 const industrialNote=industrial?industrial[0]+' 주변 식당·회식 후 귀가: '+industrial[1]:'';
 if(!guide&&industrialSource){
  guide=[industrial?industrial[0]+' 주변 회식 대리운전':'산업단지 주변 식당·회식 후 대리운전','업무 종료 후 산업단지 주변 식당에서 모임을 마치는 경우 사업장 주소가 아닌 식당의 실제 차량 주차 장소를 출발지로 알려주세요. 점심·저녁 모임 종료 시각과 차량별 귀가 위치, 법인카드 결제 가능 여부를 미리 상담하세요.'];
 }
 if(!guide&&/골프장|유원지|계곡|외곽 식당|외곽 음식점|맛집거리|먹거리촌|음식촌|횟촌/.test(sourceTopic+' '+sourceDetail)){
  guide=['골프장·유원지 인근 식당 귀가 예약','골프장 또는 관광지 방문 후 외곽 음식점에서 식사를 한다면 실제 출발지는 식당 주차장입니다. 식사 종료 예정 시각, 차량 수, 목적지와 기사 만남 위치를 확인하고 성수기나 외곽 출발은 미리 상담하세요.'];
 }
 if(!guide)return '';
 const sourceLink=guide[2]?' · <a href="'+esc(guide[2])+'" rel="noopener noreferrer">공식 지역 안내</a>':'';
 const gogiLink=['경기도 용인시','경기도 용인시 수지구'].includes(r.full_name)?' · <a href="/daeri/gyeonggi/yongin-si/suji-gu/gogi-dong/">고기리·고기동 대리운전 전화번호·요금</a>':'';
 return '<div id="regional-suburban-dining-20261230"><h3>'+esc(guide[0])+'</h3><p>'+esc(guide[1])+(industrialNote?' '+esc(industrialNote):'')+' 대리비는 도로거리·시간대와 기사 접근 조건에 따라 달라집니다. <a href="/daeri/activities/food/">음식점·회식 대리운전</a> · <a href="/daeri/activities/golf/">골프장 대리운전</a> · <a href="/daeri/activities/leisure/">유원지 대리운전</a>'+gogiLink+sourceLink+(industrialSource?' · <a href="/service/corporate/#industrial-dining-booking-20261230">산업단지 주변 회식·법인 단체예약</a>':'')+'</p></div>';
}

function render({r,kind,keyword,name,priorityByKey,focus50Info,localityEvidenceGuide,bookingPlace,pickupAnswer,pickupAnswerId,esc,publicEvidence,rideFareUrl,reviewedLocalMeta,regionalPrimaryQuoteForm}){
 const regionalAnswerEligible=['시도','시','군','구','읍','면','동','리'].includes(r.level);
 // Ground the answer-first section in 59 source-reviewed editorials or 150
 // separately curated locality guides. Do not generate claims about live
 // staffing, completed rides, fixed prices or AI platform endorsement.
 const regionalAnswerEditorial=priorityByKey.get(kind+'|'+r.full_name);
 const regionalAnswerFocus=focus50Info?.bookingBody || focus50Info;
 const localPickupName=bookingPlace(r.full_name,kind);
 const verifiedPickupDetails={
  "대구광역시 달서구 본동":"학산북주차장과 학산공원주차장 중 실제 차량이 있는 곳을 구분하고 주차 위치를 알려주세요.",
  "대구광역시 달서구 용산동":"용산2공영주차장과 서촌공영주차장은 이름을 구분해 예약 시 전달해 주세요.",
  "대구광역시 달서구 장동":"남부자동차종합시장앞 정류장을 기준으로 설명할 경우 실제 차량 보관 장소와 사업장 출입 조건을 확인해 주세요.",
  "대구광역시 동구 도동":"도평동 공영주차장과 도평동 제2공영주차장 중 차량이 있는 주차장 명칭을 확인해 주세요.",
  "대구광역시 동구 불로동":"불로전통시장공영주차장과 불로동공영주차장을 구분해 차량 인수 위치를 전달해 주세요.",
  "대구광역시 북구 검단동":"검단동로 인근 주차 구역에서 출발한다면 도로명주소와 실제 차량 위치를 함께 알려주세요.",
  "대구광역시 북구 관음동":"관음 공영주차장과 임시공영주차장 중 실제 이용 장소 및 운영 여부를 확인해 주세요.",
  "대구광역시 수성구 가천동":"가천동건너 정류장은 위치 설명의 기준으로 사용하고 실제 차량 인수 주소를 별도로 알려주세요.",
  "대구광역시 수성구 성동":"성동건너 정류장 주변에서 출발할 경우 도로 방향과 실제 주차 장소를 확인해 주세요.",
  "대구광역시 수성구 이천동":"이천동 정류장 명칭과 수성구 소재 실제 차량 주소를 함께 알려주세요.",
  "부산광역시 강서구 구랑동":"구랑 정류장을 위치 기준으로 안내할 때 차량이 있는 실제 도로명주소와 진입 방향을 함께 알려주세요.",
  "부산광역시 강서구 눌차동":"눌차어촌계 정류장 주변 차량 이동은 정류장과 실제 차량 보관 장소를 구분해 인수 위치를 확인합니다.",
  "부산광역시 강서구 생곡동":"생곡 정류장을 기준으로 출발 위치를 설명하고 차량이 사업장 안에 있다면 출입 가능 여부를 별도로 확인해 주세요.",
  "부산광역시 강서구 죽림동":"죽림 정류장 명칭과 차량이 주차된 주소를 함께 전달하고 기사와 만날 장소를 정해 주세요.",
  "부산광역시 남구 감만동":"감만2동 제1공영주차장과 양지아파트 주변 주차 위치를 구분해 실제 차량 위치를 알려주세요.",
  "부산광역시 동래구 명장동":"명장동공영주차장에 차량이 있다면 주차 구역과 출입구, 출차에 필요한 정보를 확인해 주세요.",
  "부산광역시 동래구 복천동":"동래시장공영주차장을 기준으로 차량 위치를 설명할 때 시장 주변 도로와 주차장 내부 위치를 구분해 주세요.",
  "부산광역시 수영구 남천동":"남천1동 공영주차장 이용 차량은 실제 주차 구역과 출차 조건을 확인해 주세요.",
  "부산광역시 수영구 수영동":"수영교차로·수영역 정류장을 기준으로 상담할 때 실제 승차 또는 차량 인수 장소는 별도로 확인합니다.",
  "충청북도 충주시 문화동":"문화동 정류장 주변에서 출발한다면 정류장과 차량 주차 주소를 구분해 정확한 만남 위치를 알려주세요.",
  "부산광역시 북구 만덕동":"동원 공영주차장과 만덕1동 공영주차장은 별도 장소입니다. 차량을 맡긴 주차장 이름과 출입구를 확인해 주세요.",
  "부산광역시 금정구 금성동":"금성동주민센터 정류장을 위치 설명의 기준으로 사용할 수 있습니다. 실제 차량 인수 장소와 진입 가능한 도로를 별도로 확인해 주세요.",
  "부산광역시 금정구 두구동":"선두구동행정복지센터 정류장 인근에서 상담할 때는 실제 차량 주소와 정류장 위치를 구분해 주세요.",
  "부산광역시 금정구 선동":"선동상현마을 정류장을 기준으로 안내할 경우 마을 내 차량 주차 위치와 기사 접근 경로를 알려주세요.",
  "부산광역시 사상구 덕포동":"덕포백양공원 공영주차장과 사상초등학교 인근 노상 공영주차장을 구분하고 실제 주차 구역을 확인해 주세요.",
  '충청북도 충주시 목행동':'목행 정류장을 출발 기준점으로 설명할 수 있습니다. 정류장 자체가 아닌 실제 차량 주차 주소와 도로 방향을 확인해 주세요.',
  '충청북도 충주시 직동':'직동 정류장 주변에서 출발할 때는 정류장 명칭과 차량이 있는 진입로를 구분하고 기사에게 실제 만남 위치를 전달해 주세요.',
  '경기도 시흥시 대야동':'대야상업1·2 주차장 중 실제 주차한 곳과 출입구를 구분해 주세요.',
  '경기도 시흥시 포동':'나눔제15호·16호 주차장은 각각 별도 장소이므로 주차장 번호와 차량 위치를 확인해 주세요.',
  '경기도 시흥시 월곶동':'월곶 노상 주차 구역과 월곶 주차장 중 실제 정차 위치를 구분하고 주변 건물명을 알려주세요.',
  '대구광역시 북구 대현동':'대현2동주차장과 대현로19길 인근 노상 주차 구역을 구분해 실제 차량 위치를 알려주세요.',
  '대구광역시 북구 동호동':'동호동 공영주차장을 기준으로 상담할 때 실제 주차 여부와 출입 위치를 확인해 주세요.'
 }[r.full_name]||'';
 const regionalAnswerContext=regionalAnswerEditorial?.detail||regionalAnswerFocus?.pickup||verifiedPickupDetails||(localPickupName?localPickupName+(kind==='taksong'?' 주변에서 차량을 인수할 경우 실제 주차 위치와 열쇠 전달 방법을 확인해 주세요.':' 주변에서 출발할 경우 실제 차량 위치와 고객이 기다릴 장소를 확인해 주세요.'):'')||
  (r.level==='시도'?'시·군·구별 출발 위치가 다르므로 목적지와 인수 장소를 먼저 확인합니다.':(['시','군','구'].includes(r.level)?'지역 내 정확한 주차 위치와 진입·출입 조건을 확인한 뒤 기사 접근 및 복귀 동선을 상담합니다.':'읍·면·동·리 출발은 주소·주차장·주변 기준점을 정확히 알려주세요. 외곽이나 심야에는 배차가 제한될 수 있습니다.'));
 const supplementalPickupDetail=verifiedPickupDetails&&!regionalAnswerContext.includes(verifiedPickupDetails)?'<p class="regional-verified-pickup-detail">'+esc(verifiedPickupDetails)+'</p>':'';
 const regionalAnswerTopic=regionalAnswerEditorial?.topic||regionalAnswerFocus?.topic||'';
 const regionalPickupAnswer=regionalAnswerEligible&&localPickupName
  ?pickupAnswer(r.full_name,kind,esc,{includeOwnedReference:true}):'';
 const regionalPickupLink=regionalPickupAnswer
  ?'<p><a href="#'+pickupAnswerId+'">'+(kind==='taksong'?'차량 인수 위치와 열쇠 전달 안내':'대리기사와 만날 위치 안내')+'</a></p>':'';
 const leadRide=publicEvidence.find(ride=>ride.origin)||publicEvidence[0];
 const regionalRideLead=leadRide?
  '<p class="regional-ride-lead">실제 완료 기록 · 이 지역 '+(leadRide.origin?'출발':'도착')+' <a href="'+esc(leadRide.url)+'">'+
  esc(leadRide.departure+' → '+leadRide.destination)+'</a> · '+esc(leadRide.date)+
  (leadRide.fare?' · 당시 '+esc(leadRide.fare)+(leadRide.tollIncluded?' (통행료 포함)':''):'')+
  ' · <a href="'+esc(rideFareUrl({...leadRide,service:kind}))+'">이 구간 현재 예상요금 조회</a></p>':
  '<p>현재 이 페이지에 표시할 수 있는 지역별 공개 완료 운행기록은 없습니다. 아래 운행기록 검색에서 다른 지역과 구간의 실제 기록을 확인할 수 있습니다.</p>';
 const regionalAnswerFirst=regionalAnswerEligible
  ?'<section id="regional-direct-answer" aria-labelledby="regional-direct-question"'+(reviewedLocalMeta?.description?' data-reviewed-search="true"':'')+'><h2 id="regional-direct-question">'+esc(keyword)+' 요금과 예약은 어떻게 확인하나요?</h2>'+
   (kind==='taksong'?regionalRideLead:'')+
   (regionalAnswerTopic?'<h3>'+esc(regionalAnswerTopic)+'</h3>':'')+
   '<p>'+esc(name)+'에서 '+(kind==='taksong'?'자동차탁송을 이용하려면 차량 인수 장소와 목적지, 차종, 주행 가능 상태 및 희망 인계 시각을':'대리운전을 이용하려면 출발지와 목적지, 희망 출발 시각 및 경유·대기 여부를')+' 알려주세요. '+esc(regionalAnswerContext)+' 도로거리와 시간대, 기사 접근·복귀 여건에 따라 예상요금과 배차 가능 여부가 달라집니다. 최종 '+(kind==='taksong'?'탁송금액과':'대리비와')+' 실제 기사 배정은 상담으로 확인합니다.</p>'+
   (reviewedLocalMeta?.daytimeContext?'<p id="reviewed-daytime-local-context-20261129">'+esc(reviewedLocalMeta.daytimeContext)+' <a href="/service/daily-driver/#daytime-commute-guide-20261129">출퇴근·낮대리운전 예약 안내</a></p>':'')+
   supplementalPickupDetail+regionalPickupLink+regionalPickupAnswer+(kind==='daeri'?regionalRideLead:'')+
   renderSuburbanDiningGuide({r,kind,sourceTopic:regionalAnswerTopic,sourceDetail:regionalAnswerEditorial?.detail||regionalAnswerFocus?.pickup||'',esc})+
   '<p id="regional-contact-price-20261230"><strong>'+esc(keyword)+' 전화번호</strong> <a href="tel:18114294">1811-4294</a> · '+'<a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">'+esc(name)+' '+(kind==='taksong'?'탁송비용·탁송금액 조회':'대리비·대리운전 비용 조회')+'</a> — '+(kind==='taksong'?'출발·도착 주소와 차종을 기준으로 예상 견적을 확인합니다.':'출발·도착 주소를 입력해 예상요금을 확인합니다.')+'</p>'+regionalPrimaryQuoteForm(r,kind)+
   '<p id="regional-overnight-booking-link">'+esc(name)+' '+(kind==='taksong'?'야간·새벽 차량탁송은 희망 인수·인계 시각을':'야간·새벽 대리운전은 희망 출발 시각과 만날 장소를')+' 상담 시 알려주세요. <a href="/special/24-hour-service/">'+(kind==='taksong'?'24시탁송 예약 안내':'24시대리운전 예약 안내')+'</a> · 시간대별 배차 가능 여부 사전 확인 · <a href="/service/long-distance-'+kind+'/">'+(kind==='taksong'?'장거리자동차탁송 안내':'장거리대리운전 안내')+'</a> · <a href="/routes/reviewed/">실제 운행자료가 확인된 출발·도착 구간</a></p>'+
   (kind==='taksong'?'<p id="regional-heavy-truck-quote-link"><a href="/service/heavy-truck-taksong/">전국 화물차탁송 비용·견적</a> · <a href="/service/heavy-truck-taksong/#truck-b2b-logistics-20261221">법인 화물차·물류센터 차량탁송</a> · <a href="/service/heavy-truck-taksong/#truck-inspection-tuning-20261223">화물차 자동차검사·구조변경검사 차량 이동</a> · 등록 톤급, 차량 제원 및 인수·인계 조건별 별도 견적</p>':'')+
   (kind==='daeri'&&publicEvidence.length===0&&!['시도','시','군','구'].includes(r.level)?'<p id="regional-card-local-booking-link"><a href="/service/card-daeri/">카드대리운전 결제 상담</a> · <a href="/service/card-daeri/#card-night-booking-20261216">야간·심야 카드대리운전</a> · <a href="/service/card-daeri/#card-long-booking-20261216">장거리 카드대리운전</a> · <a href="/service/corporate/">법인카드대리운전</a> · 배차 전 결제 가능 여부 확인</p>':'')+
   (kind==='taksong'?'<p id="regional-service-center-booking-link"><a href="/service/taksong/#service-center-direct-quote-20261215">국산차·수입차 서비스센터 입고·출고탁송</a> · <a href="/service/taksong/#service-center-brand-routes-20261102">블루핸즈·오토큐·수입차 브랜드별 정비센터탁송</a> · <a href="/taksong/types/">화물차·특수차 차종별 탁송</a> · <a href="/service/heavy-truck-taksong/#truck-service-center-booking-20261215">대형트럭 정비탁송 별도 상담</a> · <a href="/service/taksong-purpose/#vehicle-inspection-tuning-20261215">자동차검사대행·구조변경검사대행</a></p>':'')+
   (kind==='daeri'&&(publicEvidence.length>0||['시도','시','군','구'].includes(r.level))?'<p id="regional-card-booking-link"><a href="/service/card-daeri/">신용카드·체크카드 대리운전 상담</a> · <a href="/service/card-daeri/#card-night-booking-20261216">24시·야간·심야 카드대리운전</a> · <a href="/service/card-daeri/#card-long-booking-20261216">장거리 카드대리운전</a> · <a href="/service/corporate/#corporate-card-daeri-20261210">법인카드 상담</a> · 배차 전 결제 가능 여부 확인</p>':'')+
   '<p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name||name)+'">'+esc(name)+' '+(kind==='taksong'?'탁송':'대리운전')+' 예상요금 조회</a> · <a href="/reviews/history/?region='+encodeURIComponent(r.slug)+'&amp;kind='+kind+'">'+esc(name)+' '+(kind==='taksong'?'탁송':'대리운전')+' 실제 운행기록 검색</a> · <a href="/'+kind+'/">전국 '+(kind==='taksong'?'자동차탁송':'대리운전')+' 안내</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p></section>':'';
 return regionalAnswerFirst;
}

// Reuse the exact reviewed local dining entries; unresolved names are never
// turned into invented URLs. Region paths are supplied by the canonical router.
function renderSuburbanDiningDirectory({regions,servicePath,esc}){
 const groups=[
  ['수도권',['경기도','서울특별시','인천광역시']],
  ['강원권',['강원특별자치도']],
  ['충청권',['충청북도','충청남도','대전광역시','세종특별자치시']],
  ['영남권',['경상북도','경상남도','부산광역시','대구광역시','울산광역시']],
  ['호남권',['전북특별자치도','전라남도','광주광역시']],
  ['제주권',['제주특별자치도']]
 ];
 const byName=new Map(regions.map(r=>[r.full_name,r]));
 const seen=new Set(),entries=[];
 for(const [name,guide] of Object.entries(suburbanDiningLocal)){
  const r=byName.get(name);if(!r)continue;
  const href=servicePath(r,'daeri');
  if(typeof href!=='string'||!/^\/daeri\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/.test(href)||seen.has(href))continue;
  seen.add(href);entries.push({name,href,title:guide[0]});
 }
 if(!entries.length)return '';
 const content=groups.map(([label,prefixes])=>{
  const items=entries.filter(x=>prefixes.includes(x.name.split(' ')[0]));
  return items.length?'<details><summary>'+esc(label)+' ('+items.length+'개 지역)</summary><ul>'+items.map(x=>'<li><a href="'+esc(x.href)+'">'+esc(x.title)+'</a></li>').join('')+'</ul></details>':'';
 }).join('');
 return '<section id="food-regional-dining-directory-20261230"><h2>권역별 외곽 음식점·골프장 주변 식사 후 대리운전</h2><p>신도시 외곽 음식점, 유원지 식당가, 골프 라운딩 뒤 식사 장소에서 출발할 때 실제 차량 주차 주소와 귀가 목적지를 확인하세요. 아래는 지역별 상담 안내이며 식당 영업 정보나 실시간 배차 보장을 뜻하지 않습니다.</p>'+content+'<p><a href="/service/golf/#golf-dining-regional-directory">전국 골프장 주변 음식점 귀가 안내</a> · <a href="/service/corporate/">산업단지·회사 회식 단체예약 상담</a> · <a href="/fare/?service=daeri">대리비 예상요금 조회</a> · <a href="tel:18114294">전화 예약 1811-4294</a></p></section>';
}
module.exports={render,renderSuburbanDiningGuide,renderSuburbanDiningDirectory,industrialDiningRegions};
