'use strict';

const localitySources = require('../data/locality-source-evidence-20261127.json');
const addressReferences = require('../data/locality-address-references-20261127.json');
// Existing editorially stored references keyed by exact service and legal locality.
const ownedLocationReferences = require('../data/sitemap-owned-location-references.json');
const parkingSource = 'https://bridge.inu.ac.kr/dataset/national_parking-lot-information-standard-data/resource/c30b9f63-f048-4b1c-a650-3c7fd5ccf0d9';
const busSource = 'https://bus.harudiary.com/datasets/locations/';
const boundarySource = 'https://github.com/KnellBalm/kr-admin-geojson/tree/3a859f2a45be8acf8237d9eefd9565f99cc603da';

function mapLink(query, label, esc) {
 return '<a href="https://map.naver.com/p/search/' + encodeURIComponent(query) + '">' + esc(label) + '</a>';
}

function parkingMarkup(places, isTaksong, esc) {
 const items = places.map(place => {
  const location = mapLink(place.area + ' ' + place.name, place.name, esc);
  return '<li>' + location + ' · ' + esc(place.area) + ' · ' + esc(place.type) +
   ' ' + esc(place.spaces) + '면 (자료 기준 ' + esc(place.date) + ')</li>';
 });
 const advice = isTaksong
  ? '차량을 이곳에 주차했다면 차량 위치, 출차 방법과 차키 전달 절차를 알려주세요. 큰 차량은 진입 제한을 별도로 확인합니다.'
  : '차량이 이곳에 있다면 주차한 구역과 고객이 기다릴 출입구를 알려주세요. 출차 요금과 운영시간은 방문 전 확인해 주세요.';
 return '<div class="locality-public-parking"><h4>공영주차장 위치 참고</h4>' +
  '<ul>' + items.join('') + '</ul><p>' + advice + ' <a href="' + parkingSource + '">전국주차장정보표준데이터 보존본</a></p></div>';
}

function busMarkup(stop, region, isTaksong, esc) {
 const name = mapLink(stop.area + ' ' + stop.name, stop.name, esc);
 const scope = stop.area === region ? '법정구역 경계 안에서 확인한 위치' : '상위 행정구역에서 마을 이름으로 확인한 정류장';
 const advice = isTaksong
  ? '기사에게 정류장 이름과 함께 차량이 주차된 도로명주소 및 키 보관 위치를 전달해 주세요.'
  : '같은 이름의 정류장이 맞은편에도 있을 수 있으므로 진행 방향과 고객이 기다릴 장소를 알려주세요.';
 return '<div class="locality-public-transit"><h4>정류장으로 차량 위치 설명하기</h4><p>' + name + ' · ' +
  esc(stop.area) + ' · ' + scope + ' (정류장 자료 기준 ' + esc(stop.date) + ')</p><p>' + advice +
  ' 정류장에서는 정차가 허용되는 별도 차량 위치를 찾아 주세요. <a href="' + busSource +
  '">정류장 위치 원자료</a> · <a href="' + boundarySource + '">법정구역 경계 자료</a></p></div>';
}

function locationMarkup(reference, region, isTaksong, esc) {
 const isRoad = reference.type === '도로';
 const where = mapLink(region + ' ' + reference.name, reference.name, esc);
 const advice = isTaksong
  ? '실제 차량 인수 장소의 건물번호, 차량 위치와 차키 전달 방법을 알려주세요.'
  : '실제 차량 위치의 건물번호와 고객이 기다릴 출입구를 알려주세요.';
 return '<div class="locality-address-reference"><h4>' + (isRoad ? '도로명으로 출발지 확인' : '주변 시설로 출발지 설명') + '</h4><p>' +
  esc(region) + ' · ' + where + ' 위치 참고. ' + advice +
  ' <a href="' + esc(reference.source) + '">주소·시설 정보 출처</a></p></div>';
}

function renderLocalitySources(region, kind, esc) {
 const data = localitySources[region] || {};
 const isTaksong = kind === 'taksong';
 const parking = data.parking?.length ? parkingMarkup(data.parking, isTaksong, esc) : '';
 const bus = data.bus ? busMarkup(data.bus, region, isTaksong, esc) : '';
 const addressReference = addressReferences[region];
 const address = addressReference ? locationMarkup(addressReference, region, isTaksong, esc) : '';
 const completed = data.completed?.[kind];
 const dispatch = completed ? '<div class="locality-dispatch-summary"><h4>완료 배차 집계</h4><p>제공된 배차기록에서 ' +
  esc(region) + '이 출발 또는 도착 행정구역으로 확인된 ' + (isTaksong ? '탁송' : '대리운전') +
  ' 완료 내역 ' + esc(completed) + '건을 집계했습니다. 집계는 제공 자료 범위에 한정합니다.</p></div>' : '';
 const map = mapLink(region, region + ' 지도에서 확인', esc);
 return '<div class="locality-source-evidence"><p>' + map + ' · ' + (isTaksong
  ? '차량을 넘겨줄 위치와 받을 위치를 각각 확인해 주세요.'
  : '차량을 주차한 곳과 탑승 장소를 각각 확인해 주세요.') +
  '</p>' + parking + bus + address + dispatch + '</div>';
}

const childStopsByParent = new Map();
for (const [key, value] of Object.entries(localitySources)) {
 const stop = value.bus;
 if (stop?.name && stop.area && key.startsWith(stop.area + ' ') && !childStopsByParent.has(stop.area)) childStopsByParent.set(stop.area, [key, value]);
}

function bookingReference(region, kind) {
 const data = localitySources[region] || {};
 const parking = data.parking?.find(place => place.name && (place.area === region || place.area?.startsWith(region + ' ')));
 if (parking) return {name: parking.name, area: parking.area, type: 'parking', source: parkingSource, date: parking.date, label: '주차장 위치 자료'};
 if (data.bus?.name && data.bus.area === region) {
  return {name: data.bus.name, area: data.bus.area, type: 'bus', source: busSource, date: data.bus.date, label: '정류장 위치 자료'};
 }
 const address = addressReferences[region];
 if (address?.name && /^https:\/\//.test(address.source)) {
  return {name: address.name, area: region, type: address.type === '도로' ? 'road' : 'facility', source: address.source, label: '주소·시설 위치 자료'};
 }
 const childStop = childStopsByParent.get(region);
 if (childStop) { const stop = childStop[1].bus; return {name: stop.name, area: stop.area, type: 'bus', source: busSource, date: stop.date, label: '하위 마을 정류장 위치 자료'}; }
 // Keep the existing region-level public-source reference ahead of the supplemental
 // service-specific reference. Never infer the other service or a same-named locality.
 if (kind === 'daeri' || kind === 'taksong') {
  const stored = ownedLocationReferences[kind + '|' + region];
  if (typeof stored?.name === 'string' && stored.name.trim() && /^https:\/\//.test(stored.source || '')) {
   return {name:stored.name,area:region,type:'stored-reference',source:stored.source,date:stored.date,address:stored.address,label:'보관된 지역 위치 자료'};
  }
 }
 return null;
}

function bookingPlace(region, kind) {
 return bookingReference(region,kind)?.name;
}

const pickupAnswerId = 'locality-pickup-answer';

function pickupAnswer(region, kind, esc, {includeOwnedReference=false}={}) {
 const ref = bookingReference(region,includeOwnedReference?kind:undefined);
 if (!ref) return '';
 const taksong = kind === 'taksong';
 const question = region + (taksong ? '에서 차량을 보낼 때 인수 위치는 어떻게 알려주나요?' : '에서 대리기사를 만날 위치는 어떻게 알려주나요?');
 const guidance = {
  parking: taksong
   ? '에 주차했다면 주차 구역, 출차 방법과 열쇠 전달자를 알려 주세요. 수령 주소와 시각은 별도로 정합니다.'
   : '에서 출발한다면 주차 구역과 고객이 기다릴 출입구를 알려 주세요. 주차장 운영시간과 출차 조건도 확인해 주세요.',
  bus: taksong
   ? '은 위치를 설명하는 기준점입니다. 정류장이 아닌 정차가 허용되는 실제 차량 위치와 열쇠 전달자를 알려 주세요. 수령 주소와 시각은 별도로 정합니다.'
   : '은 위치를 설명하는 기준점입니다. 진행 방향과 정차가 허용되는 실제 차량 위치, 고객이 기다릴 장소를 알려 주세요.',
  road: taksong
   ? ' 주변의 실제 차량 인수 도로명주소와 건물번호, 열쇠 전달자를 알려 주세요. 수령 주소와 시각은 별도로 정합니다.'
   : ' 주변에서 출발한다면 실제 차량 위치의 건물번호와 고객이 기다릴 출입구를 알려 주세요.',
  facility: taksong
   ? ' 주변의 실제 차량 인수 주소와 주차 구역, 열쇠 전달자를 알려 주세요. 수령 주소와 시각은 별도로 정합니다.'
   : ' 주변에서 출발한다면 실제 차량 위치와 시설 출입구, 고객이 기다릴 장소를 알려 주세요.',
  'stored-reference': taksong
   ? '은 기존 위치 자료의 기준점입니다. 실제 차량 인수 주소와 주차 위치, 열쇠 전달자를 알려 주세요. 수령 주소와 시각은 별도로 정합니다.'
   : '은 기존 위치 자료의 기준점입니다. 실제 차량 위치와 고객이 기다릴 장소, 출발 시각을 알려 주세요.'
 };
 const location = mapLink(ref.area + ' ' + ref.name, ref.name, esc);
 return '<div class="locality-pickup-answer" id="' + pickupAnswerId + '"><h4>' + esc(question) + '</h4><p>' + location + guidance[ref.type] +
  '</p>' + (ref.type==='stored-reference'&&ref.address?'<p>보관 자료의 주소: '+esc(ref.address)+' · 현재 출입·주차 가능 여부는 별도 확인.</p>':'') + '<p><a href="' + esc(ref.source) + '">' + esc(ref.label) + '</a>' +
  (ref.date ? ' · 자료 기준 ' + esc(ref.date) : '') + (ref.type==='stored-reference'?' · 현재 운영·주차·배차 여부를 보장하지 않습니다.':'') + '</p></div>';
}

function localityBookingDescription(region, kind, intent, phone) {
 const place = bookingPlace(region,kind);
 const service = kind === 'daeri' ? '대리운전' : '자동차탁송';
 const location = place && place.length <= 32 ? place + ' 주변 위치 확인. ' : '';
 return region + ' ' + service + ' · ' + intent[0] + '. ' + location + intent[1] + ' 확인. 예약 상담 ' + phone + '.';
}

function localitySearchDescription(region, kind, phone) {
 const landmark = bookingPlace(region,kind);
 const label = kind === 'taksong' ? '자동차탁송' : '대리운전';
 const checklist = kind === 'taksong' ? '차량 인수·인계 위치와 차종' : '차량 주차 위치와 탑승·하차 장소';
 const location = landmark && landmark.length <= 32 ? landmark + ' 위치 참고. ' : '';
 return region + ' ' + label + ' 예약. ' + location + checklist +
  '로 예상요금과 기사 배차를 확인하세요. 상담 ' + phone + '.';
}

module.exports = {renderLocalitySources, localitySearchDescription, localityBookingDescription, bookingPlace, pickupAnswer, pickupAnswerId};
