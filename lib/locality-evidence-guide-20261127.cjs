'use strict';
const {renderLocalitySources}=require('./locality-source-evidence.cjs');
// Deterministic evidence-limited guidance for the existing editorial backlog.
// This is navigation and address disambiguation, NOT local ride evidence.
// Source-backed first remediation batch; public landmarks are not ride records.
const localSources={
  "경기도 여주시 가남읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"태평리 가남읍 1공영주차장과 가남태평공영주차장은 보존 자료에서 서로 다른 명칭으로 등재되어 있습니다. 가남읍에서 장거리 대리운전을 예약할 때는 실제 차량이 있는 주차장과 고객이 기다리는 장소를 구분하고 최종 하차지까지의 경유 순서를 알려 주세요. 출발 시각에 따른 기사 접근과 도착 후 복귀 교통편을 고려해 이용 조건을 상담합니다.","taksong":"태평리 가남읍 1공영주차장과 가남태평공영주차장은 위치 확인용 보존 자료이며 사고대차 차량의 지정 반납점은 아닙니다. 가남읍에서 대차 차량을 반납할 때 계약 업체의 반납 승인, 실제 차량 보관지와 정상 주행 여부를 확인하세요. 대차 종료 시각과 수령 담당자 근무 시간을 맞추고 계약상 검수와 정산은 해당 업체에 별도로 문의합니다."},
  "경기도 용인시 처인구 이동읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"송전리 이동읍 부설 주차시설과 천리 자투리주차장은 보존 자료에 서로 다른 위치로 표시됩니다. 이동읍에서 정장 기사 등 선호 조건을 요청할 때 실제 차량 위치와 출발 시각, 최종 목적지를 먼저 알려 주세요. 현장 주차 및 진입 조건과 요청한 기사 조건의 제공 가능 여부, 대기 일정에 따른 비용을 예약 전에 확인합니다.","taksong":"천리 자투리주차장은 보존 자료상 차량 위치 참고 명칭이며 자동차 매매단지 출고장이 아닙니다. 이동읍에서 판매 차량을 구매자에게 보낼 때 실제 판매업체의 보관 주소와 반출 허가, 차량번호 및 차키 담당자를 확인하세요. 차량의 정상 주행 상태를 점검한 뒤 도착지 인수 담당자와 외관 확인 및 서류 인계 방법을 협의합니다."},
  "광주광역시 북구 우산동": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"우산공영주차장과 북구우산생활체육관은 보존 주차 자료에서 별도로 기록된 위치입니다. 광주 북구 우산동의 주말 모임 후 귀가할 때 방문지 이름만 전달하지 말고 실제 차량이 있는 주차 구역과 고객 합류 지점을 알려 주세요. 현재 출차 조건과 모임 종료 시각의 변경 가능성, 여러 목적지 경유 여부를 확인하여 예약 조건을 상담합니다.","taksong":"광주 북구 우산공영주차장과 북구우산생활체육관은 보존 주차 자료에 표시된 위치이며 매매상사 차량 출고 시설이라는 뜻이 아닙니다. 우산동에서 거래 차량을 이동하려면 실제 업체의 보관 주소, 차량 관리번호와 반출 승인 담당자를 확인하세요. 차키 수령 시각과 도착지의 구매자 인수 일정에 맞춰 주행 가능 상태 및 인계 기록 방법을 협의합니다."},
  "경상남도 김해시 생림면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"생철리 무척산 주차장과 마사리 낙동강레일파크는 보존 주차 자료에서 서로 다른 위치입니다. 생림면 단체 행사 후 여러 차량의 대리운전이 필요하다면 실제 주차 장소별 차량 대수와 이용자별 하차지를 정리해 주세요. 행사 종료 예상 시각과 차가 출발할 수 있는 시각을 구분하고 외곽 기사 접근과 동시 배정 가능 여부를 상담합니다.","taksong":"생철리 무척산 주차장과 마사리 낙동강레일파크는 보존 자료에 기록된 차량 위치 참고 명칭입니다. 생림면에서 출고 차량을 옮길 때 실제 보관지의 진입로와 이동 승인 담당자, 차량의 제동·조향 등 정상 주행 가능 여부를 확인하세요. 직접 운전하기 어려운 차량은 일반 로드탁송으로 접수하지 말고 다른 이동 방법을 상담하며 수령 일정을 별도로 조율합니다."},
  "강원특별자치도 양양군 양양읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"남문리 양양시장주차장과 미전거리주차장은 보존 자료에서 서로 구분되는 위치입니다. 양양읍에서 시장 방문이나 여행을 마치고 장거리 귀가를 요청한다면 짐을 싣는 장소와 실제 차량 주차 구역을 알려 주세요. 주차시설의 현재 출차 조건을 확인한 뒤 최종 하차 주소와 경유 순서, 늦은 시간 기사 복귀 교통을 함께 상담합니다.","taksong":"남문리 양양시장주차장과 미전거리주차장은 차량 위치를 확인하는 보존 자료의 명칭이며 회사 차량의 실제 차고지라는 뜻이 아닙니다. 양양읍 법인차량을 이동할 때 차량별 보관 주소와 반출 승인 시각, 차키 담당자를 정리하세요. 여러 대를 보내는 경우 수령 부서의 업무 일정과 차량별 인수 확인 및 정산 방식을 별도로 협의합니다."},
  "강원특별자치도 영월군 북면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"마차리 마차보건지소 앞과 마차중고 가는길은 보존 주차 자료에 별도로 기록된 위치입니다. 영월 북면의 주말 모임 뒤 귀가할 때는 실제 차량 주소와 안전한 합류 지점을 구분하고 출발 시각 변경 가능성도 알려 주세요. 현재 이용 가능한 진입로와 주차 조건을 확인한 후 최종 하차지 및 기사 복귀 교통에 맞춰 사전 예약을 상담합니다.","taksong":"마차리 마차보건지소 앞은 과거 주차 자료의 위치 명칭이며 자동차 매매상사 출고장이 아닙니다. 영월 북면에서 판매 차량을 이동하려면 실제 판매업체의 보관 주소와 차량 관리번호, 반출 승인 담당자 및 열쇠 수령 시간을 확인하세요. 차량 주행 가능 상태와 구매자의 수령 장소를 확정한 뒤 인수 전후 차량 상태를 확인할 방법을 협의합니다."},
  "경기도 용인시 처인구 모현읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"갈담리 모현읍 부설주차시설과 왕산리 외대 진입로는 보존 주차 자료에 구분되어 있으며 골프장 주차장으로 확인된 곳은 아닙니다. 모현읍에서 골프 후 대리운전을 이용하려면 실제 골프장 명칭과 주차 구역, 라운드 종료 및 식사 종료 예상 시간을 각각 알려 주세요. 편도 귀가와 왕복 대기 일정에 따라 차량별 이용 조건을 상담합니다.","taksong":"왕산리 외대 진입로는 보존 자료에 기록된 주차 위치이며 정비센터 접수 구역이 아닙니다. 모현읍에서 정비 차량의 입고나 출고를 맡길 때 실제 차량 보관 주소와 센터 접수 위치를 구분하고 담당자 승인 및 차키 인계 시간을 확인하세요. 정비 전후 정상 주행 가능 여부와 센터의 업무 일정에 맞춰 도착지 수령 시점을 정합니다."},
  "경상북도 구미시 산동읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"신당리 우항공원1과 우항공원2는 보존 주차 자료에서 별도 시설로 표시됩니다. 산동읍 저녁 모임 뒤 차량을 찾을 때 같은 공원 이름만으로 기사 합류 장소를 지정하지 말고 실제 주차장 번호와 출입구를 알려 주세요. 심야 귀가의 최종 하차 주소, 경유 여부와 기사 접근 및 도착 후 복귀 여건을 함께 상담합니다.","taksong":"신당리 우항공원1과 우항공원2는 보존 자료상 서로 다른 위치이므로 산동읍 차량을 장거리 탁송하기 전 실제 보관 주소부터 확인하세요. 차량 소유자의 이동 승인과 키 보관자, 연료 및 주행 가능 상태를 점검하고 주차 정산이 남아 있는지 알려 주세요. 도착지 인수자의 연락 방법과 수령 가능 시간에 맞춰 통행료 및 기사 복귀 조건을 협의합니다."},
  "광주광역시 북구 운암동": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"운암어린이공원 지하공영주차장과 운암2동주민센터는 보존 주차 자료에 별도로 표시된 위치입니다. 운암동 법인 회식에서 여러 대의 대리운전이 필요하다면 회식 장소와 각 차량의 주차 층, 고객이 합류할 출입구를 구분해 주세요. 참석자별 목적지와 출발 가능 시간을 정리한 뒤 동시 기사 배정 가능 여부 및 회사 정산 방식을 상담합니다.","taksong":"운암어린이공원 지하공영주차장은 보존 자료에 기재된 위치이며 중고차 거래 차량의 실제 인도 장소를 뜻하지 않습니다. 운암동 개인 거래 차량의 이동을 맡길 때 매도인이 지정한 주차 층과 차량번호, 출차 권한 및 차키 보관자를 먼저 확인하세요. 매수인의 수령 장소와 외관 확인 방식을 정하고 주행거리 기록이나 서류 전달 조건은 인수 전에 협의합니다."},
  "경상북도 문경시 문경읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"하초리 제4주차장과 제3주차장은 보존 자료에서 서로 다른 번호로 등재된 시설입니다. 문경읍에서 정장 착용이나 비흡연 등 기사 조건을 지정해 귀가하려면 실제 주차장 번호와 차량 합류 장소, 목적지 및 희망 출발 시각을 알려 주세요. 요청한 기사 조건과 장시간 대기 제공 가능 여부, 현재 출차 조건 및 기사 복귀 비용은 예약 전에 확인합니다.","taksong":"하초리 제4주차장과 제3주차장은 보존 주차 자료상 위치 참고용으로 사고대차 차량의 계약상 반납점이 아닙니다. 문경읍에서 대차 차량을 반납할 때 렌터카 업체의 반납 승인과 실제 보관 주소, 대차 종료 시점 및 정상 주행 여부를 확인하세요. 업체가 지정한 수령 담당자의 근무 시간과 검수 방법을 정하고 대차 계약 및 비용 정산은 해당 계약기관에 문의합니다."},
  "경기도 파주시 탄현면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"보존 주차 자료의 성동리 통일동산과 법흥리 헤이리 GATE 1은 서로 다른 위치입니다. 탄현면에서 심야 귀가를 요청할 때 방문한 식당이나 행사장과 실제 차량이 있는 구역을 구분하고 출차 가능한 입구를 알려 주세요. 주차시설의 현재 이용 조건을 확인한 뒤 최종 하차지와 경유 순서, 늦은 시간 기사 접근 가능 여부를 상담합니다.","taksong":"성동리 통일동산과 법흥리 헤이리 GATE 1은 보존 자료상 차량 위치를 구분하는 참고 명칭입니다. 탄현면에서 장거리 자동차탁송을 예약한다면 실제 보관 주소와 소유자의 이동 승인, 열쇠를 건넬 사람을 먼저 정하세요. 정상 주행 가능 여부에 따라 로드탁송 또는 다른 운송 방법을 협의하고 도착 예정 시간에 차량 수령자가 대기할 수 있는지 확인합니다."},
  "경기도 파주시 조리읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"봉일천리 봉일천 공영과 조리 1-2는 보존 자료에 구분되어 있습니다. 조리읍에서 일일기사나 왕복 대리운전을 이용할 경우 첫 탑승 장소, 업무 방문 순서, 각 장소의 체류 시간과 마지막 하차 주소를 정리해 주세요. 실제 차량의 주차 위치와 출차 조건을 확인하고 편도 요금과 달리 전체 이용 시간 및 대기 조건을 협의합니다.","taksong":"봉일천리 봉일천 공영은 보존 주차 자료의 명칭이며 매매상사 출고장으로 확인된 장소가 아닙니다. 조리읍에서 판매 차량을 인수할 때 실제 매매업체 주소와 차량 관리번호, 보관 구역 및 반출 승인 담당자를 확인하세요. 영업장 출입 시간과 구매자 수령 일정이 다르면 인계 시점을 미리 조율하고 차량 주행 상태를 확인합니다."},
  "경기도 오산시 원동": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"운암공영주차장과 어울림(복개천)공영주차장은 원동 보존 주차 자료에서 별도로 확인되는 명칭입니다. 원동에서 여러 업무 장소를 왕복하거나 기사 대기가 필요할 때 실제 출발 주차시설과 방문지별 체류 예정 시간을 구분하세요. 일정 종료 후 처음 출발지로 돌아올지 다른 곳에서 마칠지 알려 주고 총 이용 시간과 추가 경유 비용을 상담합니다.","taksong":"원동 운암공영주차장과 어울림(복개천)공영주차장은 보존 자료상 위치 참고용이며 중고차 출고 시설이라는 뜻이 아닙니다. 매매상사 차량의 로드탁송은 판매자가 지정한 정확한 보관 구역, 반출 허가와 차키 전달 절차를 확인한 후 접수합니다. 도착지 인수 담당자와 외관 확인 방식을 정하고 거래대금 및 명의이전은 당사자가 처리하세요."},
  "경상남도 하동군 하동읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"광평리 섬진강 생활공원 주차장과 송림공원공영주차장은 보존 자료에 각각 등재되어 있습니다. 하동읍에서 장거리 대리운전으로 귀가할 때 산책이나 모임을 마친 장소와 실제 차량 위치를 구별하고 고객이 합류할 지점을 알려 주세요. 심야 장거리 이동은 도착지와 경유 순서, 기사 휴식 및 복귀 교통편을 함께 고려하여 배차와 요금을 상담합니다.","taksong":"광평리 섬진강 생활공원 주차장과 송림공원공영주차장은 보존 자료에서 확인한 위치 참고 명칭입니다. 하동읍에서 개인 간 중고차 거래 차량을 보낼 때 매도인이 실제 차량을 보관한 주소와 이동 동의를 확인하고 매수인의 수령 시간 및 주차 장소를 정하세요. 인수 전 차량 외관과 주행 가능 상태를 기록하는 방식도 거래 당사자와 협의합니다."},
  "경상북도 영천시 금호읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"교대리 금호공설시장 부설주차장과 금호1 임시공영주차장은 보존 자료에 기재된 서로 다른 시설명입니다. 금호읍 기업 업무차량에 기사가 필요하면 실제 차량 보관지, 임직원 탑승 장소와 사내 이용 승인자를 구분해 알려 주세요. 임시시설의 현재 이용 가능 여부는 별도로 확인하고 업무 종료 시각, 최종 하차지 및 회사 결제 증빙 조건을 협의합니다.","taksong":"교대리 금호공설시장 부설주차장과 금호1 임시공영주차장은 기업 차량의 실제 차고지로 확인된 곳이 아닙니다. 금호읍에서 회사 차량을 반복 이동할 때 차량별 차고지 주소와 이동 주기, 차키 관리 담당자 및 반출 승인 절차를 정리하세요. 각 도착지 수령 부서와 운영 일정에 맞춰 인계하고 정기 배차와 정산 조건은 별도 협의합니다."},
  "경상남도 김해시 한림면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"장방리 한림신봉마을과 병동리 병동농공단지 주변은 보존 주차 자료에 등재된 서로 다른 위치입니다. 한림면 대리운전 업체를 비교할 때 실제 차량이 있는 마을이나 사업장 주소, 고객 합류 시간 및 최종 하차지를 동일하게 제시하세요. 외곽 기사 접근 여건과 경유 여부를 상담하며 지역 안내는 현지 지점 설치 또는 기사의 현장 대기를 확인한 정보가 아닙니다.","taksong":"장방리 한림신봉마을과 병동리 병동농공단지 주변은 보존 자료상 위치 참고 명칭으로 공항 또는 항만의 인계 구역이 아닙니다. 한림면에서 공항·항만으로 차량을 보낼 때 출발 차고지와 실제 터미널, 허용된 차량 인계 장소 및 수령 가능 시간을 정하세요. 공항 주차 정산이나 항만 반출입 승인, 선적 필요 여부를 구분하고 육상 차량 이동 조건을 상담합니다."},
  "강원특별자치도 정선군 고한읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"보존 자료에는 고한리 고한역앞 (철도청 임대)과 고한 제2공영주차장(구. 고한초교위)이 별도로 기재되어 있습니다. 고한읍에서 장거리로 귀가할 때 열차 도착 장소와 실제 차량 보관지를 구분하고, 최종 하차 주소와 동승 인원, 중간 경유 순서를 전달하세요. 현재 주차시설의 출차 조건은 직접 확인하고 늦은 시간 도착 후 기사 복귀 교통도 협의합니다.","taksong":"고한역앞 (철도청 임대)은 보존 주차 자료의 위치 명칭이며 정비센터 접수 장소가 아닙니다. 고한읍에서 정비 예약 차량을 보낼 경우 실제 보관지와 정비업체 주소, 예약 시간 및 접수 담당자의 차키 수령 가능 시간을 각각 확인하세요. 차량이 정상 주행할 수 있는지 먼저 확인하고 센터 입고 가능 시간에 맞춰 출발을 협의합니다."},
  "강원특별자치도 영월군 상동읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"구래리 상동소방서 앞과 구래리 103-13번지 맞은편은 보존 주차 자료에서 서로 다른 위치로 확인됩니다. 상동읍 외곽에서 귀가할 때 시설명만 말하기보다 실제 차량이 있는 주소와 안전하게 합류할 지점을 알려 주세요. 특히 늦은 시간에는 차량 진입로와 목적지에서 기사가 돌아갈 교통편에 따라 예약 가능 여부가 달라질 수 있습니다.","taksong":"보존 자료의 상동소방서 앞과 구래리 103-13번지 맞은편은 차량 회수 위치를 구분하는 참고 지명입니다. 상동읍에서 야간에 차량을 맡길 때 실제 보관지의 출입 허가와 차키 전달 방법을 먼저 확정하고 현재 주차시설 운영 여부를 확인하세요. 현장에 소유자가 없으면 이동 승인 및 목적지 수령 담당자를 별도로 협의합니다."},
  "강원특별자치도 정선군 정선읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"봉양리 공설운동장 주변 주차장과 녹송공원 주차장은 보존 자료에 등재된 위치이며 골프장 주차장이라는 뜻은 아닙니다. 정선읍에서 골프 일정 후 귀가하려면 라운드가 끝나는 실제 골프장과 식사 장소, 차량을 둔 곳을 구분하세요. 차량별 출발 가능 시간과 편도 귀가 또는 기사 대기 요청을 따로 전달하면 이용 조건을 협의하기 좋습니다.","taksong":"봉양리 공설운동장 주변 주차장은 보존 자료에 표시된 위치로 중고차 매매시설로 확인된 곳이 아닙니다. 정선읍에서 거래 차량을 보내는 경우 판매자가 지정한 실제 차량 보관지와 인도 권한, 차량번호 및 차키 보관자를 확인하세요. 구매자의 수령 가능 시간과 외관 확인 방법을 정하고 매매대금 및 명의이전은 거래 당사자가 처리합니다."},
  "경기도 남양주시 화도읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"마석우리 화도 제10공영과 화도 제1공영은 보존 주차 자료에 별도로 기재되어 있습니다. 화도읍 모임 후 대리운전을 요청할 때 모임을 마친 장소가 아니라 실제 차를 세운 주차시설과 출차 가능한 입구를 알려 주세요. 경유지가 있다면 순서를 정하고 차량별 최종 하차지 및 희망 출발 시각을 전달해 예상요금과 기사 배정을 상담합니다.","taksong":"마석우리 화도 제10공영과 화도 제1공영은 차량 보관 위치 확인에 참고할 수 있는 과거 자료상의 명칭입니다. 화도읍에서 자동차만 다른 지역으로 보낼 때는 두 시설을 혼동하지 말고 실제 주소, 주차 층이나 구역과 차키를 전달할 사람을 확인하세요. 차량 정상 주행 여부와 도착지 수령 가능 시간, 미정산 주차료 처리 방법도 인수 전에 협의합니다."},
  "경상북도 칠곡군 석적읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"중리 공영주차장과 성곡리 팥재 주차장은 2020년 보존 주차 자료에서 확인되는 위치입니다. 석적읍에서 다른 시군으로 장거리 귀가할 때 실제 차량이 있는 리와 주차장 입구, 중간 하차 순서를 알려 주세요. 오래된 자료이므로 현재 출차 조건을 직접 확인하고 통행료·대기 및 도착 후 기사 복귀 여건을 상담합니다.","taksong":"석적읍 중리 공영주차장과 성곡리 팥재 주차장은 정비센터의 접수 장소를 뜻하지 않습니다. 정비 예약 차량을 이동할 때 실제 보관 주소와 센터 접수 주소를 구분하고 입고 예약번호, 차량 주행 가능 상태와 차키 전달 담당자를 확인하세요. 센터의 수령 가능 시각에 맞춰 차량 인수 일정을 협의합니다."},
  "경상북도 경산시 진량읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"신상리 경산국민체육센터 앞과 양기리 진량 양기리 공영주차장은 보존 자료상 위치가 다릅니다. 심야나 새벽에 진량읍에서 귀가할 때 실제 차량이 있는 리와 주차 구역, 안전하게 합류할 수 있는 장소를 알려 주세요. 희망 출발 시각에 출차할 수 있는지와 목적지에서의 기사 복귀 여건을 확인하여 예약을 상담합니다.","taksong":"신상리 경산국민체육센터 앞 주차 위치와 양기리 공영주차장 자료는 법인차량 보관 장소를 확인하는 참고 자료입니다. 진량읍 업무차량을 여러 대 옮길 때는 실제 차고지와 차량별 반출 승인 담당자, 열쇠 전달 시간 및 수령 부서를 구분하세요. 반복 이동의 정산과 인수 확인 절차를 회사 담당자와 협의합니다."},
  "경상북도 경주시 건천읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"화천리 KTX신경주역공영주차장은 보존 주차 자료에 기재된 위치입니다. 철도 이용 후 건천읍에서 프리미엄 대리운전을 예약할 때 열차 도착 시각과 실제 차량에 합류할 시간을 구분하세요. 원하는 기사 조건과 최종 하차 주소, 대기 여부를 알려 주고 지정 조건의 제공 가능 여부와 요금을 미리 상담합니다.","taksong":"화천리 KTX신경주역공영주차장은 경매장으로 볼 수 없습니다. 건천읍에서 경매 낙찰 차량을 이동할 때는 실제 경매업체 또는 보관 장소 주소와 반출 서류, 출고 승인 및 차키 수령 담당자를 확인하세요. 차량의 정상 주행 여부와 구매자 인수 시간을 정하고 주행 불가 차량은 다른 운송 방법을 상담합니다."},
  "경상남도 양산시 동면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"석산리 석산공영화물주차장과 내송리 동면사송 제2공영주차장은 자료상 서로 다른 위치이며 모든 차량의 이용이 허용된다고 볼 수 없습니다. 단체 행사 뒤 귀가할 때 실제 차량별 주차 장소와 고객 합류 시각, 하차지를 정리하세요. 차량별 출차 조건과 동시 배차 가능 여부, 정산 방식을 예약 담당자가 협의합니다.","taksong":"동면 석산리 석산공영화물주차장은 중고차 매매단지의 출고장이 아닙니다. 거래 차량을 맡길 때 실제 판매업체 보관 주소와 차량 인도 권한, 차키 관리 담당자 및 정상 주행 여부를 별도로 확인하세요. 구매자의 수령 일정과 외관 확인 기록을 정하고 차량 거래대금이나 명의이전은 당사자가 처리합니다."},
  "경상남도 남해군 창선면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"대벽리 단항회센타 앞 주차장과 상죽리 면소재지 복개 주차장은 보존 자료에서 확인되는 서로 다른 위치입니다. 창선면 골프 모임 뒤 귀가할 때 실제 골프장에 차량이 있는지 별도 식사 장소에 있는지 확인하세요. 라운드 종료와 식사 종료 시간을 구분하고 차량별 귀가 방향 및 왕복 대기, 외곽 기사 복귀 조건을 상담합니다.","taksong":"대벽리 단항회센타 앞 주차장이나 상죽리 면소재지 복개 주차장에 차량을 두었다면 실제 보관 위치부터 확인하세요. 창선면에서 공항으로 차량만 보내거나 출장 후 회수할 때는 이용 공항·터미널과 허용된 인계 구역, 차키 전달 가능 시각을 정합니다. 항공편 일정과 수령 담당자 근무 시간, 기사 복귀 조건도 별도로 협의합니다."},
  "경상남도 하동군 진교면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"진교리 진교공영주차장과 진교시장주차장은 보존 자료에 각각 등재되어 있습니다. 진교면에서 대리운전 업체를 알아볼 때 방문한 시장 점포와 실제 차량의 주차 위치를 구분하고 동일한 목적지와 출발 시각으로 견적을 상담하세요. 외곽 귀가의 기사 접근, 경유지와 출차 정산 여부도 예약 전에 확인합니다.","taksong":"진교리 진교공영주차장과 진교시장주차장은 정비 완료 차량의 실제 인수 장소로 단정할 수 없습니다. 정비업체에서 출고할 차량의 보관 주소와 정상 주행 상태, 출고 승인 담당자 및 키 수령 시간을 확인하세요. 도착지에서 차량을 받을 사람과 인계 시각을 정하고 정비 결과나 수리비는 업체에 별도로 확인합니다."},
  "충청북도 진천군 광혜원면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"광혜원면 화랑교 하부 공영주차장(상)과 광혜원 화랑 임시주차장은 보존 자료에서 구분되는 시설입니다. 광혜원리 업무시설이나 식당에서 귀가하려면 실제 주차 위치와 고객이 기다릴 곳을 따로 알려 주세요. 견적을 비교할 때는 같은 하차 주소와 경유·대기 조건을 제시하고 늦은 시간의 기사 접근과 복귀 가능 여부를 확인합니다.","taksong":"광혜원면 화랑교 하부 공영주차장(상)은 정비센터의 차량 출고장이 아닙니다. 정비 완료 차량을 맡길 때 실제 정비업체 주소, 출고 승인 담당자와 차키 전달 시각을 확인하세요. 정상 주행이 가능한지 센터에 확인한 뒤 목적지 주차 위치 및 수령 일정을 조율하며 수리비와 차량 이동 비용은 구분합니다."},
  "충청북도 음성군 감곡면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"보존 자료에는 왕장리와 오향리에 각각 감곡면 공영주차장이 등재되어 있습니다. 같은 시설명만으로 업무 출장 후 귀가 차량의 위치를 정하지 말고 실제 리와 도로명주소를 알려 주세요. 업무 종료 시간과 최종 하차지, 추가 방문지 및 회사 정산 승인 조건을 확인하고 외곽 기사 접근 시간을 상담합니다.","taksong":"왕장리 감곡면 공영주차장과 오향리 감곡면 공영주차장은 동일 명칭이지만 별도 위치입니다. 기업 렌터카를 옮길 때 실제 보관 주소와 계약상 반납 장소, 업체 이동 승인 및 차량별 차키 관리자를 확인하세요. 수령 부서나 반납 담당자 일정과 검사 가능 시간을 구분하고 계약상 추가 정산은 렌터카 업체에 문의합니다."},
  "충청남도 예산군 예산읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"예산리의 도시개발사업 구역 내 공영주차장과 신성아파트 인근 공영주차장은 보존 자료에 별도로 등재되어 있습니다. 모임을 마친 여러 차량이 서로 다른 주차시설에 있다면 차량별 합류 장소와 최종 하차 주소를 정리해 주세요. 예약 담당자는 출발 희망 시간대와 결제 방식을 전달하고 동시 기사 배정 가능 여부를 별도로 확인합니다.","taksong":"예산리 도시개발사업 구역 내 공영주차장은 자동차 검사소가 아닙니다. 검사 예약 차량이 이곳이나 다른 장소에 있다면 실제 보관지와 검사기관 접수 주소를 따로 확인하세요. 검사 예약 시각, 접수 서류와 차키 인계 권한을 정한 뒤 정상 주행 상태 및 검사 종료 후 차량 회수 필요 여부를 상담합니다."},
  "충청남도 공주시 유구읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"유구읍 주차장은 석남리, 유구자카드 주차장은 백교리의 보존 위치 자료에서 확인됩니다. 예약 이후 식당이나 모임 장소가 바뀌었다면 차량까지 이동했는지 먼저 확인하고 변경된 리와 실제 주차 위치를 전달하세요. 기사 이동이 이미 시작되었거나 경유지가 추가되면 기존 배차 조건과 예상요금의 적용 여부를 다시 상담합니다.","taksong":"석남리 유구읍 주차장과 백교리 유구자카드 주차장은 구분해 차량 인수 위치를 설명해야 합니다. 업체별 탁송 견적을 비교할 때는 실제 차량 보관 주소와 차종, 주행 상태, 인수 가능 시각 및 목적지를 동일하게 전달하세요. 차키 인계 권한, 출차 정산 및 통행료·기사 복귀 비용의 포함 여부도 확인합니다."},
  "강원특별자치도 고성군 거진읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"보존 자료에 등재된 화진포 해변 주차 위치는 화포리이며 거진읍사무소 광장은 송포리로 구분됩니다. 프리미엄 대리운전을 예약할 때 실제 차량이 있는 리와 주차시설을 확인하고 희망 기사 조건, 최종 하차지 및 대기 요청을 알려 주세요. 해안 외곽의 기사 접근·귀환 여건과 조건 충족 가능 여부를 예약 전에 상담합니다.","taksong":"화포리 화진포 해변과 송포리 거진읍사무소 광장은 경매 차량의 보관장이 아닙니다. 낙찰 차량을 이동하려면 실제 경매업체 주소, 반출 서류와 차량 인도 승인 담당자를 별도로 확인하세요. 정상 주행이 가능한 차량에 대해 도착지 수령 일정과 차키 전달 방법을 정하고 주행 불가 차량은 다른 이동 방법을 상담합니다."},
  "강원특별자치도 양구군 양구읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"상리 한우마을과 경동약국 앞 주차시설은 보존 자료에서 구분되는 위치입니다. 양구읍 단체 행사를 마치고 귀가할 때 참가자별 차량이 어느 주차 구역에 있는지, 실제 합류 시각과 하차 주소가 무엇인지 정리해 주세요. 행사 종료가 늦어지면 예약 담당자가 변경 내용을 전달하고 차량별 배차 가능 시간과 정산 조건을 상담합니다.","taksong":"상리 한우마을과 경동약국 앞 주차시설은 중고차 매매단지로 자동 지정되는 곳이 아닙니다. 양구읍에서 거래 차량을 인수할 때는 실제 매매업체 또는 판매자 보관 주소와 출고 승인, 차량 상태 및 열쇠 담당자를 확인하세요. 구매자 수령 시간과 인계 기록 방법을 협의하고 매매계약과 명의이전은 거래 당사자가 별도로 처리합니다."},
  "강원특별자치도 강릉시 강문동": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"강문해변 제1공영주차장과 제2공영주차장은 보존 자료에 별도로 등재되어 있습니다. 해변 방문지와 차량이 주차된 구역을 구분하고, 숙소를 경유해 다른 시군으로 귀가할 때는 짐을 싣는 시간과 최종 하차 주소까지 알려 주세요. 기사 접근과 복귀 여건에 따라 실제 요금과 배차 가능 시간을 상담합니다.","taksong":"강문해변 제1공영주차장은 경매 차량 보관장이 아닙니다. 강문동에서 낙찰 차량 이동을 요청한다면 실제 경매장 또는 보관 업체 주소, 차량 반출증과 출고 승인 담당자를 별도로 확인합니다. 해변 인근 일반 주차 차량은 차키 전달 위치와 출차 정산부터 정하고 정상 주행 가능한 차량인지 알려 주세요."},
  "강원특별자치도 강릉시 옥계면": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"옥계성당 근처 주차장은 현내리의 위치 참고 시설입니다. 옥계면에서 하루 동안 기사를 이용할 때 현내리 출발인지 다른 리에 있는 숙소 출발인지 구분하고, 방문 순서와 체류 시간을 정리합니다. 왕복 일정이라면 마지막 귀환 주소와 기사 대기, 통행료 및 식대 조건을 편도 견적과 구분해 상담합니다.","taksong":"현내리 옥계성당 근처 주차장 자료는 사고대차 차량의 실제 보관지를 뜻하지 않습니다. 옥계면에서 대차 차량을 회수할 때 렌터카 업체가 승인한 이동 방법과 반납 기한, 보관 주소를 확인하세요. 계약상 반납 담당자의 검수 시각과 키 인계 방법을 정하고 대차 계약 종료 정산은 해당 업체에서 별도로 확인합니다."},
  "강원특별자치도 강릉시 저동": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"3.1 기념탑 주차장과 경포대광장 주차장(충혼탑)은 저동의 보존 위치 자료에 각각 등재되어 있습니다. 업무 모임을 마친 임직원 차량이 어느 시설에 있는지 확인하고 차량별 희망 출발 시간과 귀가 주소를 정산 담당자에게 전달하세요. 법인카드 이용이나 후불 정산은 회사 승인 및 계약 조건을 별도로 상담합니다.","taksong":"경포대광장 주차장(충혼탑) 인근과 기업 차고지는 서로 다른 차량 인수 장소입니다. 저동의 업무 차량을 반복 이동할 경우 차량별 보관 주소, 반출 승인 부서, 차키 관리 담당자와 수령 일정을 표로 정리하면 좋습니다. 정기 의뢰라도 고정 단가나 전담 기사 배정이 확정된 것은 아니며 실제 운행 조건을 협의합니다."},
  "충청북도 보은군 보은읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"보은읍 남다리하상은 죽전리, 동다리하상은 교사리의 보존 주차 자료에 등재되어 있습니다. 골프 일정 후 귀가할 때 실제 골프장에 차가 있는지 보은읍 별도 모임 장소에 주차했는지 구분하세요. 동반자별 종료 시각과 하차지, 편도 귀가 또는 기사 대기를 포함한 왕복 일정에 맞춰 배차를 상담합니다.","taksong":"죽전리 남다리하상과 교사리 동다리하상 중 실제 차량 위치를 확인하고 공항 탁송이라면 이용할 공항과 터미널을 따로 지정하세요. 출장 중 차량만 이동할 때는 항공편 출발 시각과 차키 전달 가능 시간, 도착지 차량 수령 시각이 서로 다를 수 있습니다. 주차비와 일정 변경 조건도 예약 전에 확인합니다."},
  "충청남도 서천군 서천읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"군사리 서천(1) 공영주차장과 서천(16) 공영주차장은 자료상 다른 시설입니다. 숙박을 마치고 귀가할 때 숙소 정문에서 만날지 차량이 주차된 시설에서 출발할지 구분하고, 체크아웃과 짐을 싣는 시간을 알려 주세요. 시외 귀가의 하차지와 추가 경유, 기사 복귀 조건을 함께 상담합니다.","taksong":"군사리 서천(1) 공영주차장 또는 서천(16) 공영주차장에 차량을 두고 다른 지역으로 먼저 이동했다면 실제 보관 시설을 확인하세요. 장거리 회수 차량의 출차 승인, 차키를 전달할 사람과 목적지 수령인의 가능한 시간을 맞춥니다. 장거리 운행에 필요한 통행료와 주차료, 도착 후 기사 복귀 비용의 포함 여부를 상담합니다."},
  "충청남도 금산군 금산읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"신대리 엑스포주차장과 중도리 인삼·약초시장주차장은 서로 다른 출발 후보입니다. 거래처 방문이나 회사 행사 뒤 반복적으로 대리운전을 이용할 때 직원별 실제 주차 위치와 업무 종료 시각, 귀가 주소를 각각 접수하세요. 법인 결제 승인과 영수증 제출 기준, 일정 변경 시 정산 조건을 사전에 협의합니다.","taksong":"금산읍 주말 차량 인수는 신대리 엑스포주차장인지 중도리 인삼·약초시장주차장인지, 아니면 별도 사업장인지 확인하는 것부터 시작합니다. 판매업체 차량이면 휴일 반출 가능 시간과 키 보관자를 확인하고 도착지 수령 담당자의 근무 일정도 조율하세요. 주차 정산이나 인계 지연에 따른 비용은 별도 상담합니다."},
  "전북특별자치도 임실군 임실읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"이도리 임실시장제2주차장과 임실무료공영주차장은 보존 자료에 각각 등재되어 있습니다. 시장이나 인근 식당에서 귀가할 때 방문 장소와 차량의 실제 주차 시설, 합류 가능한 출입구를 구분하세요. 업체별 견적은 동일한 목적지와 희망 출발 시각, 경유 및 대기 조건으로 비교하고 외곽 기사 복귀 여건을 확인합니다.","taksong":"이도리 임실시장제2주차장은 매매단지로 지정된 장소가 아닙니다. 임실읍에서 매매 차량을 장거리 이동하려면 실제 판매업체 주소나 차량 보관지, 소유자의 출고 승인과 정상 주행 상태를 확인하세요. 구매자 인수 주소와 도착 희망 시간, 외관 확인 및 차키 전달 방법을 먼저 협의하고 매매대금은 별도로 처리합니다."},
  "전라남도 보성군 벌교읍": {"source":"https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9","name":"전국주차장정보표준데이터 보존본 · 위치 참고","daeri":"장양리 벌교생태공원주차장과 벌교스포츠센터주차장은 보존 자료에서 확인되는 별개 시설입니다. 골프 모임 후 벌교읍에서 출발한다면 차량이 실제 골프장에 있는지 장양리 또는 다른 모임 장소에 있는지 구분하세요. 차량별 하차지, 라운드 종료 시각과 왕복 대기 여부를 정리해 기사 접근 가능 시간을 상담합니다.","taksong":"장양리 벌교생태공원주차장이나 벌교스포츠센터주차장은 렌터카 업체의 반납점으로 자동 지정되지 않습니다. 벌교읍 렌터카 배차·회수는 업체가 허용한 이동 방법, 실제 차량 보관 주소와 계약상 반납 장소를 확인하고 키 전달 권한과 검수 일정을 정하세요. 계약상 비용 및 연료 정산은 업체와 별도로 협의합니다."},
  "서울특별시 은평구 불광동": {
    "source": "https://pts.map.naver.com/end-subway/ends/web/322/home",
    "name": "불광역 3·6호선 환승 안내",
    "daeri": "불광역 환승 구역에서 귀가를 요청할 때는 지하철 출구 번호만 전달하지 말고 차량이 정차 가능한 지상 도로와 탑승 장소를 구분해 주세요. 통일로 건너편에서 만나는 경우에는 고객과 기사가 같은 방향에 있는지 확인합니다.",
    "taksong": "불광역 주변 차량을 인수할 때는 통일로 접근 방향과 실제 주차장 입구를 먼저 확인합니다. 지하철 출구는 차량 인수 장소가 아니므로 주차 위치와 차키 전달 방식을 별도로 정합니다."
  },
  "부산광역시 남구 용당동": {
    "source": "https://www.busanpa.com/board/view.bpa?boardId=BBS_0000011&dataSid=5205&menuCd=DOM_000000102006001001&paging=ok&startPage=117",
    "name": "부산항만공사 신선대부두 위치 안내",
    "daeri": "신선대부두 인근에서 퇴근하거나 귀가할 때는 항만 출입구 안쪽인지 일반 도로에서 만날 수 있는지 먼저 알려 주세요. 출입 제한 구역이라면 허용된 외부 만남 장소와 실제 차량 위치를 확인합니다.",
    "taksong": "신선대부두 관련 차량 이동이라면 일반 도로 주차 차량인지 항만 내부 반출 차량인지 구분해야 합니다. 항만 출입 및 반출 권한은 고객 또는 담당 업체가 확인하며, 차량 제원과 인계 지점을 기준으로 육상 이동 견적을 문의할 수 있습니다."
  },
  "강원특별자치도 양양군 현남면": {
    "source": "https://tour.yangyang.go.kr/pub/yysea.do?sfld=hit",
    "name": "양양군 인구항·현남면 관광 안내",
    "daeri": "인구항 주변에서 귀가를 요청한다면 항구 방문 장소와 실제 차량을 세워 둔 숙소 또는 주차 장소가 같은지 확인해 주세요. 해안에서 출발해 다른 시군으로 이동할 때는 귀가 시간과 최종 하차지를 함께 알려 주시면 됩니다.",
    "taksong": "인구항과 인근 해변을 방문한 뒤 차량만 이동시키려면 항구명 대신 실제 차량이 있는 주차장이나 숙소 주소를 전달해 주세요. 주차장 출차 가능 여부와 열쇠 인계 방법을 확인한 뒤 목적지까지의 이동을 상담합니다."
  },
  "전북특별자치도 무주군 무주읍": {
    "source": "https://tour.muju.go.kr/tour/contents.do?key=155",
    "name": "무주군 반딧불장터 안내",
    "daeri": "무주반딧불장터 주변에서 귀가할 때는 시장 안 점포 이름보다 차량이 주차된 도로 쪽 위치를 먼저 확인합니다. 다른 읍면이나 인접 시군으로 이동한다면 최종 하차 주소를 예약 때 전달해 주세요.",
    "taksong": "무주반딧불장터 주변에서 차량 인수가 필요한 경우 시장 방문 장소와 실제 차고지를 구분합니다. 상가에 맡겨 둔 차량이면 보관자의 인계 동의와 차키 위치, 출차 조건을 확인한 뒤 차량 이동을 의뢰해 주세요."
  },
  "경상남도 김해시 내동": {
    "source": "https://access.visitkorea.or.kr/ms/detail.do?cotId=4eda0e4f-a05b-47aa-a019-ca51f00d6787",
    "name": "한국관광공사 연지공원 위치 안내",
    "daeri": "연지공원 방문 후 대리운전을 이용할 때는 산책로에서 기다리는 대신 실제 차량 주차 구역과 합류 가능한 장소를 알려 주세요. 금관대로1368번길 인근이라면 차량이 있는 쪽을 정확히 확인합니다.",
    "taksong": "연지공원 인근 차량을 탁송할 때는 공원 주소와 차량이 실제 보관된 장소를 구분합니다. 주차장 출차 승인과 요금 정산 여부를 확인하고 수령인에게 도착 예정 장소를 전달해 주세요."
  },
  "대구광역시 서구 내당동": {
    "source": "https://www.data.go.kr/data/15119035/fileData.do?recommendDataYn=Y",
    "name": "대구교통공사 역 위치 공공데이터",
    "daeri": "내당역 부근에서 귀가할 때는 달구벌대로 어느 방향에서 차량에 탑승할지 확인해 주세요. 도로를 건너야 하는 경우 고객과 기사에게 같은 합류 지점을 안내하고 버스 정류장 등 정차 제한 구간은 피합니다.",
    "taksong": "내당역 주변 차량 탁송은 달구벌대로의 차량 접근 방향과 건물 주차장 진입로가 중요합니다. 역 출구가 아닌 실제 차량 보관 장소와 출차 승인 담당자를 전달해 주세요."
  },
  "광주광역시 북구 양산동": {
    "source": "https://www.gwangju.go.kr/envi/contentsView.do?pageId=envi287",
    "name": "광주광역시 양산저수지 공원 안내",
    "daeri": "양산저수지 산책이나 모임 이후 귀가할 경우 수변 산책로의 위치와 차량을 세운 도로 쪽 위치를 구분해 주세요. 공원 안에서 기다리기보다 차량에 접근할 수 있는 안전한 합류 장소를 협의합니다.",
    "taksong": "양산저수지 인근에서 차량을 맡길 때는 공원 방문 위치가 아니라 실제 보관지 주소를 기준으로 접수합니다. 주변 상가나 주거지 주차 차량이라면 관리자의 출차 조건과 차키 인계 방법을 확인해 주세요."
  },
  "울산광역시 동구 방어동": {
    "source": "https://donggu.ulsan.kr/donggu/contents/contents.do?mId=7070301",
    "name": "울산 동구 방어진항 공영주차장 안내",
    "daeri": "방어진항 공영주차장에 차량을 두고 식사한 뒤 귀가하는 경우 항구 내 방문 점포보다 주차 구역을 먼저 알려 주세요. 주차장 운영 및 출차 조건은 이용 시점에 확인하고 탑승 위치를 협의합니다.",
    "taksong": "방어진항 공영주차장 또는 주변 사업장에 보관된 차량은 서로 다른 인수 장소로 접수해야 합니다. 항만이나 사업장 출입이 제한되는 경우 허가된 외부 인계 장소를 정하고 주차 요금 처리 여부를 확인합니다."
  },
  "경기도 이천시 부발읍": {
    "source": "https://pts.map.naver.com/end-subway/ends/web/11229/home",
    "name": "부발역 경강선 위치 안내",
    "daeri": "부발역 신아로 주변에서 귀가할 때는 열차 도착 시각과 고객이 실제 차량에 합류할 시간을 구분해 주세요. 부발읍 다른 리에 주차했다면 역 이름만으로 접수하지 말고 해당 차량 위치를 알려 주세요.",
    "taksong": "부발역 주변에 차량을 남겨 두고 철도로 이동하는 경우 열차 출발 전에 차키 인계 가능 시간을 협의해 주세요. 신아로 역 주소와 실제 주차장 주소가 다를 수 있으므로 출차 가능 여부 및 수령인 연락 방법도 확인합니다."
  },
  "경기도 군포시 당동": {
    "source": "https://www.bustrain.kr/subway/3",
    "name": "군포역 위치 및 출구 안내",
    "daeri": "군포역1길 주변에서 대리운전을 예약할 때는 역 앞에서 합류할지 당동 골목 안 주차 위치에서 만날지 정해 주세요. 차량이 있는 좁은 골목까지 접근이 어려우면 안전하게 만날 수 있는 지점을 협의합니다.",
    "taksong": "군포역1길 인근 주거지나 상가에 보관된 차량은 건물명과 주차장 진입 방향을 함께 알려 주세요. 골목 내 주차 차량의 이동이 가능한 상태인지 확인하고 차량 인도 권한을 가진 담당자와 차키 전달을 정합니다."
  },
  "서울특별시 강동구 고덕동": {
    "source": "https://www.gangdong.go.kr/web/newportal/contents/gdp_004_001_003_001",
    "name": "강동구청 행정구역도",
    "daeri": "고덕동 법인카드 대리운전은 고덕1동과 고덕2동 중 실제 차량이 있는 주소를 확인하는 것부터 시작합니다. 회사 행사 장소와 차량이 주차된 아파트 또는 업무시설이 다르면 정산 담당자에게 출발지를 별도로 전달하고 법인카드 결제 가능 여부를 예약 전에 확인해 주세요."
  },
  "부산광역시 사상구 덕포동": {
    "source": "https://meis.kr/m/mMetroLine.jsp?afc=6228&line=202&sel=0",
    "name": "덕포역 운영 및 주소 안내",
    "daeri": "사상로 지하 320-1에 위치한 덕포역 인근에서 법인 대리운전을 요청할 경우 사상로 양방향 중 차량이 있는 쪽과 합류 가능한 장소를 확인해 주세요. 업무 방문 후 귀가하는 차량이 여러 대라면 각각의 하차지와 회사 정산 담당자를 구분해 접수합니다."
  },
  "경기도 김포시 통진읍": {
    "source": "https://www.gcf.or.kr/main/content/view.do?sn=44",
    "name": "김포문화재단 통진두레문화센터",
    "daeri": "통진두레문화센터는 마송리 김포대로 2347-8에 있습니다. 통진읍 행사 참석 후 법인카드 대리운전이 필요하다면 공연장 방문 주소와 실제 차량 주차 장소가 같은지 확인해 주세요. 행사 종료 시각이 달라질 수 있으므로 차량별 출발 예정 시각과 정산 방식을 미리 협의합니다."
  },
  "경기도 양평군 서종면": {
    "source": "https://www.yp21.go.kr/sj/contents.do?key=194",
    "name": "양평군 서종면 기본현황 및 지리",
    "daeri": "북한강에 인접한 서종면은 여러 리로 구성되므로 북한강로의 식당이나 숙소 이름만으로 법인 대리운전 출발지를 확정하지 않습니다. 실제 주차 주소와 서울 등 최종 하차지를 함께 전달하고, 회사 카드 결제와 장거리 통행료 정산 조건을 사전에 확인해 주세요."
  },
  "대전광역시 중구 목동": {
    "source": "https://djjunggu.go.kr/kr/sub05_04_02_01.do",
    "name": "대전 중구청 목동 소개",
    "daeri": "목동 행정복지센터가 있는 목중로39번길과 목동의 다른 골목 주소를 구분해 법인카드 대리운전 출발지를 접수합니다. 서울 양천구 목동과 혼동하지 않도록 대전 중구를 함께 전달하고, 업무 방문지와 실제 차량 주차지가 다르면 주차지 기준으로 예약해 주세요."
  },
  "강원특별자치도 고성군 간성읍": {
    "source": "https://access.visitkorea.or.kr/ms/detail.do?cotId=9513f504-5b86-4e6a-8b87-3721397c963b",
    "name": "한국관광공사 간성전통시장 안내",
    "daeri": "간성전통시장의 장날은 매월 끝자리가 2일 또는 7일인 날입니다. 시장 방문 뒤 법인카드 대리운전을 요청할 때는 행사나 거래처 방문 종료 시각과 실제 주차 장소를 알려 주세요. 경남 고성군과 구분하고 속초 등 다른 시군으로 이동할 경우 최종 하차지와 정산 조건도 협의합니다."
  },
  "대구광역시 달서구 성당동": {
    "source": "https://access.visitkorea.or.kr/ms/detail.do?cotId=e62af88b-6f5a-463e-b25f-75689a969c41",
    "name": "한국관광공사 성당못 안내",
    "daeri": "성당못은 공원순환로 216에 위치합니다. 두류공원 일대에서 법인 모임을 마친 뒤 귀가한다면 행사 장소와 실제 주차 위치가 일치하는지 확인합니다. 여러 임직원이 서로 다른 방향으로 귀가할 경우 차량별 탑승 인원과 하차지를 구분해 회사 정산 담당자에게 전달해 주세요."
  },
  "경기도 남양주시 오남읍": {
    "source": "https://www.nyj.go.kr/www/viewTnResrceU.do?key=4691&resrceNo=386",
    "name": "남양주시 오남호수공원 안내",
    "daeri": "오남호수공원(팔현로 85-1) 주변 모임 후 법인대리운전을 예약하는 경우 오남역과 호수공원 주차장을 서로 다른 출발 후보로 구분해 주세요. 실제 차량 위치와 모임 종료 예정 시각을 확인한 후 차량별 하차지 및 회사 정산 담당자를 전달하면 됩니다."
  },
  "부산광역시 수영구 남천동": {
    "source": "https://www.busan.go.kr/depart/traditionalmarket02?bbsNo=13&curPage=11",
    "name": "부산광역시 전통시장 현황",
    "daeri": "남천해변시장은 광안해변로15번길 77에 있습니다. 남천동 식사 모임 뒤 법인대리운전을 요청할 때는 시장 골목의 방문 장소와 차량을 맡긴 주차시설을 구분하고, 해변도로 방면에서 합류할지 실제 주차 위치에서 만날지 협의해 주세요. 회사별 정산과 다수 차량의 목적지는 각각 확인합니다."
  },
  "서울특별시 영등포구 도림동": {
    "source": "https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id=S201224140828388288",
    "name": "서울시 공공서비스예약 도림동 주민센터 안내",
    "daeri": "도영로7길 10의 도림동 주민센터는 서울시 안내에 따르면 주차 공간이 부족한 시설입니다. 인근 업무 모임에서 법인대리운전을 요청할 때 주민센터를 무조건 승차 장소로 지정하지 말고 실제 주차시설과 출차 가능 시각을 알려 주세요. 법인 정산은 차량별 목적지와 함께 협의합니다."
  },
  "대전광역시 동구 원동": {
    "source": "https://www.donggu.go.kr/dg/kor/contents/137",
    "name": "대전 동구청 전통시장 주차 안내",
    "daeri": "원동 중앙시장 제1공영주차장은 대전로779번길 8에 있습니다. 거래처 방문이나 시장 주변 회식 뒤 법인대리운전을 요청할 때는 이용한 주차장의 명칭과 출구를 확인하고, 시장 골목 안 방문지와 구분해 주세요. 주차 정산과 법인 결제 조건은 별도로 확인합니다."
  },
  "경상북도 경주시 교동": {
    "source": "https://www.gyeongju.go.kr/gyochon/page.do?mnu_uid=3039",
    "name": "경주시 교촌마을 공식 안내",
    "daeri": "교촌마을 안내 주소는 교촌길 39-2입니다. 교동 한옥 체험이나 업무 행사 후 법인대리운전을 이용할 경우 체험장과 실제 차량 주차 위치를 구분합니다. 다른 관광지를 경유하거나 숙소로 먼저 이동할 계획이라면 경유 순서와 차량별 법인 정산 조건을 예약 시 알려 주세요."
  },
"대구광역시 수성구 상동": {
    "source": "https://www.suseong.kr/index.do?menu_id=00031392",
    "name": "수성구청 공영주차장 현황",
    "daeri": "수성못공영주차장은 상동 481-6에 있습니다. 수성못 주변 식사 후 장거리대리운전을 예약한다면 방문한 식당과 실제 주차장 명칭을 구분하고, 출차 정산 후 합류할 위치를 알려 주세요. 다른 시군으로 이동할 때는 최종 하차지와 경유 순서를 함께 확인합니다."
  },
  "광주광역시 서구 금호동": {
    "source": "https://seogufmc.or.kr/board.es?bid=0024&mid=a10102010100",
    "name": "서구시설관리공단 공영주차장 안내",
    "daeri": "금호동 공영주차장 위치는 금호동 764입니다. 금호동에서 장거리대리운전을 요청할 때는 공영주차장에 차량을 두었는지 상가 주차시설에 있는지 먼저 구분합니다. 장시간 이동 전에 출차 가능 여부와 최종 하차 주소, 통행료 정산 조건을 협의해 주세요."
  }
};
const clean=v=>String(v||'').replace(/\s+/g,' ').trim();
const key=x=>x.kind+'|'+x.region;
function reviewTargets(rows){
 const counts=new Map();
 for(const row of rows)for(const f of ['pickup','handover']){
  const k=f+'|'+clean(row[f]);counts.set(k,(counts.get(k)||0)+1);
 }
 const out=new Map();
 for(const row of rows){
  const region=clean(row.region),keyword=clean(row.keyword),topic=clean(row.topic);
  const pickup=clean(row.pickup),handover=clean(row.handover),related=clean(row.related),issues=[];
  if(!region||!keyword)issues.push('missing_region_or_keyword');
  if(topic.length<13)issues.push('thin_topic');
  if(pickup.length<80)issues.push('thin_pickup_context');
  if(handover.length<75)issues.push('thin_handover_context');
  if(!related)issues.push('missing_related_service_link');
  if(counts.get('pickup|'+pickup)>1)issues.push('repeated_pickup_text');
  if(counts.get('handover|'+handover)>1)issues.push('repeated_handover_text');
  if(/100%\s*(?:보장|배차)|즉시\s*배차\s*보장|상시\s*상주|무조건\s*배차/.test([topic,pickup,handover].join(' ')))issues.push('review_unverified_dispatch_claim');
  if(region.split(' ').at(-1)&&![topic,pickup,handover].join(' ').includes(region.split(' ').at(-1)))issues.push('last_locality_not_in_guidance');
  if(issues.length)out.set(key(row),issues);
 }
 return out;
}
function intentGuide(info){
 const text=info.keyword+' '+info.topic+' '+info.related;
 if(info.kind==='taksong'){
  if(/렌트|렌터|rental/i.test(text))return ['렌터카 반납·회수','계약상 반납점과 업체 승인 여부','반납 검수 시각, 추가 정산 담당자'];
  if(/서비스센터|정비|출고|repair|service-center/i.test(text))return ['정비 입출고','정비 접수 또는 완료 상태, 운행 가능 여부','센터 인계 담당자와 영업시간'];
  if(/수출|항만|항구|선적|export-port/i.test(text))return ['항만·선적 연계','반출 승인, 선적 접수 번호 및 실제 인수 장소','선적과 육상 이동 구간을 분리해 견적'];
  if(/화물|특수|트럭|truck/i.test(text))return ['화물·특수차','차종·톤수·제원, 정상 주행 및 면허 조건','차량 제원에 맞는 기사와 운행 가능 조건'];
  if(/중고|매매|경매|used-car|auction/i.test(text))return ['거래 차량 인수','차량 인도 승인, 차키 보관자 및 차량 상태','판매·구매 당사자 인계 시각'];
  if(/법인|기업|corporate/i.test(text))return ['법인 차량 이동','차량별 반출 승인 및 담당자','정산 증빙과 수령 부서'];
  if(/장거리|시외|long-distance/i.test(text))return ['장거리 차량 이동','시·군·구가 포함된 양쪽 주소와 정상 주행 여부','도착 시각, 통행료·주차료 및 기사 복귀 조건'];
  return ['일반 차량 이동','차량 주차 위치, 차키와 소유자 이동 승인','수령인, 도착지 주차 위치 및 인계 방식'];
 }
 if(/법인|기업|회식|corporate/i.test(text))return ['법인·단체 귀가','차량별 출발시간과 탑승자','정산 담당자, 증빙 조건 및 목적지별 배차'];
 if(/골프|golf/i.test(text))return ['골프장 이동','실제 골프장 명칭과 차량 주차 구역','라운드 종료 예상 시간과 기사 대기 여부'];
 if(/일일기사|왕복|daily-driver/i.test(text))return ['일일기사·왕복','출발·경유지·종료지 및 전체 일정','대기 시간과 추가 경유, 종료 조건'];
 if(/장거리|시외|long-distance/i.test(text))return ['장거리 동승 이동','탑승 위치, 최종 하차지 및 경유 순서','유료도로, 대기, 기사 복귀 교통 조건'];
 return ['일반 동승 이동','차량 위치와 고객 탑승 지점을 구분','최종 하차지, 경유 및 대기 여부'];
}

function normalizedCopy(text,row){
 let value=String(text||'').normalize('NFKC').toLowerCase();
 const parts=row.region.split(/\s+/);
 for(const alias of [...new Set([row.region,parts.join(''),...parts])].sort((a,b)=>b.length-a.length)){
  if(alias)value=value.split(alias.toLowerCase()).join('지역');
 }
 return value.replace(/[^\p{L}\p{N}]/gu,'');
}
function duplicateKeys(rows,targets){
 const groups=new Map();
 for(const row of rows){
  if(!targets.has(key(row)))continue;
  const fingerprint=row.kind+'|'+['topic','pickup','handover'].map(f=>normalizedCopy(row[f],row)).join('|');
  const group=groups.get(fingerprint)||[];
  group.push(key(row));groups.set(fingerprint,group);
 }
 return new Set([...groups.values()].filter(group=>group.length>1).flat());
}

function create({rows,regions,servicePath,esc,historyFor=()=>[],publishedPosts=[],reviewedOriginals=require('../data/seo-reviewed-local-originals-20261116.json').items,priorityOriginals=require('../data/priority-blog-links.json').pages}){
 const targets=reviewTargets(rows);
 const duplicates=duplicateKeys(rows,targets);
 // Retain evidence for previously repeated pages even after editorial remediation.
 const originals=new Map(require('../data/locality-remediation-originals-20261128.json').map(row=>[key(row),row]));
 const baselineRows=rows.map(row=>row.localEvidenceReviewed&&originals.has(key(row))?originals.get(key(row)):row);
 const evidenceKeys=new Set([...duplicates,...duplicateKeys(baselineRows,reviewTargets(baselineRows))]);
 const suppressed=new Set([...evidenceKeys].filter(k=>!rows.some(row=>key(row)===k&&row.localEvidenceReviewed)));
 const byName=new Map(regions.map(r=>[r.full_name,r]));
 const postById=new Map(publishedPosts.filter(p=>p&&/^https:\/\/blog\.naver\.com\/wjdtnr4757\/\d+$/.test(p.url||'')).map(p=>[p.url.split('/').at(-1),p]));
 const exactOriginals=new Map();
 function addOriginal(region,kind,id,note){
  if(!byName.has(region)||!['daeri','taksong'].includes(kind)||!postById.has(String(id)))return;
  const k=kind+'|'+region,list=exactOriginals.get(k)||[];
  if(!list.some(p=>p.id===String(id)))list.push({id:String(id),post:postById.get(String(id)),note:String(note||'')});
  exactOriginals.set(k,list);
 }
 for(const item of reviewedOriginals)if(item.scope!=='related_service')addOriginal(item.region,item.kind,item.post_id,item.note);
 for(const item of priorityOriginals)for(const id of item.ids||[])addOriginal(item.region,item.kind,id,item.focus);
 const byShort=new Map(),byParent=new Map();
 const curatedKeys=new Set(rows.map(key));
 for(const r of regions){
  const last=r.full_name.split(' ').at(-1),list=byShort.get(last)||[];
  list.push(r);byShort.set(last,list);
  const parentName=r.full_name.split(' ').slice(0,-1).join(' ');
  const siblings=byParent.get(parentName)||[];siblings.push(r);byParent.set(parentName,siblings);
 }
 const plans=new Map();
 for(const info of rows){
  const issues=targets.get(key(info))||[];if(!issues.length&&!evidenceKeys.has(key(info)))continue;
  const r=byName.get(info.region);
  if(!r)throw Error('Unresolved reviewed locality: '+info.region);
  const hierarchy=info.region.split(' ');
  const parent=byName.get(hierarchy.slice(0,-1).join(' '))||null;
  const homonyms=(byShort.get(hierarchy.at(-1))||[]).filter(x=>x.full_name!==info.region);
  plans.set(key(info),{region:r,parent,homonyms,issues,info,intent:intentGuide(info)});
 }



 // Build collision-checked aliases from the complete legal registry, not the target subset.
 const aliases=new Map(),byAliasRegion=new Map(),matchers=new Map(),originalCache=new Map();
 const shorten=(p,i)=>i===0?p.replace(/특별자치도$|특별자치시$|특별시$|광역시$|도$/,''):p.replace(/[시군구읍면동리]$/,'');
 for(const name of byName.keys()){
  const parts=name.split(' ');
  const variants=new Set([parts.join('')]);
  for(let start=0;start<parts.length-1;start++){
   const tail=parts.slice(start);
   // Require at least two administrative components for abbreviated matching.
   variants.add(tail.join(''));
   variants.add(tail.map((p,i)=>shorten(p,start+i)).join(''));
   variants.add(tail.map((p,i)=>i===tail.length-1?p:shorten(p,start+i)).join(''));
  }
  for(const a of variants){
   if(a.length<4)continue;
   if(!aliases.has(a))aliases.set(a,name);
   else if(aliases.get(a)!==name)aliases.set(a,null);
  }
  byAliasRegion.set(name,variants);
 }
 function titleMatches(name,title){
  const words=title.normalize('NFKC');
  if(matchers.has(name))return matchers.get(name).some(re=>re.test(words));
  const compiled=[];
  for(const a of byAliasRegion.get(name)||[]){
   if(aliases.get(a)!==name)continue;
   // Prevent matching inside a longer Korean place name.
   const pattern=a.split('').join('\\s*');
   const re=new RegExp('(?:^|[^가-힣])'+pattern+'(?=$|[^가-힣]|에서|으로|까지|탁송|대리운전|자동차탁송)');
   compiled.push(re);
  }
  matchers.set(name,compiled);
  return compiled.some(re=>re.test(words));
 }

 // Only match full or collision-checked qualified administrative names in the published title.
 // A category or a bare neighborhood name alone is never sufficient.
 function publishedFor(r,kind){
  const cacheKey=kind+'|'+r.full_name;
  if(originalCache.has(cacheKey))return originalCache.get(cacheKey);
  const result=[];
  for(const post of publishedPosts){
   if(!post||!/^https:\/\/blog\.naver\.com\/wjdtnr4757\/\d+$/.test(post.url||''))continue;
   const title=String(post.title||''),category=String(post.category||'');
   if(kind==='taksong'?(!/탁송/.test(title)||/대리운전/.test(title)):(!/대리운전/.test(title)||/탁송/.test(title)))continue;
   if(!titleMatches(r.full_name,title))continue;
   result.push(post);
   if(result.length===3)break;
  }
  originalCache.set(cacheKey,result);
  return result;
 }

 function batchEvidence(plan,kind){
  if(!evidenceKeys.has(kind+'|'+plan.region.full_name))return '';
  const {region:r,parent}=plan;
  const label=kind==='taksong'?'자동차탁송':'대리운전';
  const children=(byParent.get(r.full_name)||[]).filter(x=>curatedKeys.has(kind+'|'+x.full_name));
  const siblings=parent?(byParent.get(parent.full_name)||[]).filter(x=>x.full_name!==r.full_name&&curatedKeys.has(kind+'|'+x.full_name)):[];
  const links=children.length?children:siblings;
  const ancestorNames=r.full_name.split(' ');
  const ancestors=ancestorNames.slice(0,-1).map((_,i)=>byName.get(ancestorNames.slice(0,i+1).join(' '))).filter(Boolean).reverse();
  const relatedAreas=ancestors.filter(x=>curatedKeys.has(kind+'|'+x.full_name)).slice(0,3);
  const relatedNavigation='<nav aria-label="'+esc(r.full_name+' '+label+' 관련 안내')+'" class="locality-batch-navigation"><p><a href="/'+kind+'/">전국 '+label+' 안내</a>'+relatedAreas.map(x=>' · <a href="'+esc(servicePath(x,kind))+'">'+esc(x.full_name+' '+label)+'</a>').join('')+'</p><p>상위 지역 안내는 해당 세부 지역의 운행 실적이나 고유자료를 뜻하지 않습니다.</p></nav>';
  const scope=children.length?'하위 행정구역':'같은 상위 행정구역의 다른 지역';
  const navigation=links.length?'<p>'+scope+' 안내 ('+links.length+'개): '+links.slice(0,5).map(x=>'<a href="'+esc(servicePath(x,kind))+'">'+esc(x.full_name)+'</a>').join(' · ')+'</p>':'';
  const records=(historyFor(r,kind)||[]).filter(x=>x.service===kind&&/^excel-\d+$/.test(x.id)&&x.departure&&x.destination&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개').slice(0,3);
  const history=records.length?'<p>해당 행정구역과 일치하는 공개 완료 운행기록:</p><ul>'+records.map(x=>'<li><a href="/reviews/history/'+esc(x.id)+'/">'+esc(x.departure+' → '+x.destination)+'</a> · '+esc(x.date)+'</li>').join('')+'</ul><p>과거 기록이며 현재 배차나 요금을 보장하지 않습니다.</p>':'<p>이 안내에 연결된 공개 완료 운행기록이 없습니다. 다른 지역의 운행을 이 지역의 실적으로 표시하지 않습니다.</p>';
  const posts=publishedFor(r,kind);
  const originals=posts.length?'<div class="locality-original-articles"><p>해당 행정구역 또는 구분 가능한 축약 지명이 제목에 명시된 공개 블로그 자료 (완료 운행 증빙과 별도):</p><ul>'+posts.map(p=>'<li><a href="'+esc(p.url)+'" rel="noopener noreferrer">'+esc(p.title)+'</a></li>').join('')+'</ul></div>':'';
  const reviewed=(exactOriginals.get(kind+'|'+r.full_name)||[]).filter(x=>!posts.some(p=>p.url===x.post.url));
  const reviewedMarkup=reviewed.length?'<div class="locality-reviewed-originals"><p>기존 수동 검토 지역 안내 원문 (완료 운행 증빙과 별도):</p><ul>'+reviewed.map(x=>'<li><a href="'+esc(x.post.url)+'" rel="noopener noreferrer">'+esc(x.post.title)+'</a> · '+esc(x.note)+'</li>').join('')+'</ul></div>':'';
  const parentScope=parent?'<p>'+esc(parent.full_name)+' 전체 안내와 '+esc(r.full_name)+'의 실제 차량 위치는 구분하여 상담합니다.</p>':'';
  return '<div class="locality-batch-evidence"><h4>'+esc(r.full_name+' '+label+' 지역 선택 및 운행자료')+'</h4>'  +renderLocalitySources(r.full_name,kind,esc)+history+originals+reviewedMarkup+navigation+relatedNavigation+parentScope+'</div>';
 }

 function render(r,kind){
  const plan=plans.get(kind+'|'+r.full_name);if(!plan)return '';
  const {parent,homonyms,info,intent,issues}=plan;
  const label=kind==='taksong'?'자동차탁송':'대리운전';
  // Retain every original field in source files and in existing SSR copy.
  // Add only actual registry distinctions and booking checks, not invented local landmarks.
  const parentLink=parent?'<p>상위 행정구역 안내: <a href="'+esc(servicePath(parent,kind))+'">'+esc(parent.full_name+' '+label)+'</a></p>':'';
  const otherPlaces=homonyms.length?'<p>같은 마지막 행정구역 명칭이 다른 주소에도 '+homonyms.length+'곳 있습니다. '+esc(homonyms.slice(0,3).map(x=>x.full_name).join(' · '))+(homonyms.length>3?' 등':'')+'과 구분해 전체 주소를 확인해 주세요.</p>':'';
  const exact='<dl><dt>행정구역</dt><dd>'+esc(r.full_name)+'</dd><dt>이용 유형</dt><dd>'+esc(intent[0])+'</dd><dt>출발 전</dt><dd>'+esc(intent[1])+'</dd><dt>도착·정산 전</dt><dd>'+esc(intent[2])+'</dd></dl>';
  const route='<p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">이 주소에서 출발</a> · <a href="/fare/?service='+kind+'&amp;to='+encodeURIComponent(r.full_name)+'">이 주소로 도착</a> · <a href="/reviews/history/?kind='+kind+'&amp;region='+encodeURIComponent(r.slug)+'">해당 행정구역 기록 확인</a></p>';
  const evidence=localSources[r.full_name];
  const local=evidence&&evidence[kind]?'<h4>지역별 차량 위치와 이용 조건</h4><p>'+esc(evidence[kind])+'</p><p>지역 정보 출처: <a href="'+esc(evidence.source)+'">'+esc(evidence.name)+'</a></p>':'';
  return '<div class="locality-evidence-guide" id="locality-evidence-guide-20261127"><h3>'+esc(r.full_name+' '+label+' 주소 확인 및 예약 조건')+'</h3>'+exact+local+batchEvidence(plan,kind)+otherPlaces+parentLink+route+'</div>';
 }
 return {targets,plans,duplicates,evidenceKeys,suppressed,render};
}
module.exports={reviewTargets,intentGuide,duplicateKeys,create};
