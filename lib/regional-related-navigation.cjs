'use strict';
// Prefer the existing editorially selected service destination. This is a
// customer-navigation/anchor improvement, never a new indexable URL or ranking claim.
const defaultLinks={
 daeri:[['/service/golf/','골프장 대리운전'],['/service/corporate/','법인카드·법인 대리운전'],['/service/daily-driver/','일일기사·왕복 대기']],
 taksong:[['/service/long-distance-taksong/','장거리 차량탁송'],['/business/used-car/','중고차·매매차량 인수'],['/service/taksong-purpose/','정비·서비스센터 차량 인계']]
};
const labels={
 daeri:{
  '/service/long-distance-daeri/':'장거리대리운전 비용·편도 귀가 예약',
  '/service/golf/':'골프장대리운전·라운딩 후 귀가 예약',
  '/service/corporate/':'법인대리운전·법인카드 결제 상담',
  '/daeri/':'전국대리운전 지역별 비용·예약',
  '/service/daily-driver/':'일일기사·왕복 대리운전 예약',
  '/special/24-hour-service/':'24시대리운전·심야·새벽 예약',
  '/special/pension-daeri/':'펜션대리운전·외곽 숙박시설 귀가 준비',
  '/service/card-daeri/':'카드대리운전 결제 조건·예약'
 },
 taksong:{
  '/business/export-port/':'수출단지·항만 차량탁송 반입 상담',
  '/service/long-distance-taksong/':'장거리 자동차탁송 비용·인수인계',
  '/business/rental-car/':'렌터카·사고대차 회송 탁송 상담',
  '/service/taksong/':'서비스센터탁송·입고·출고 예약',
  '/service/taksong-purpose/':'자동차검사·구조변경검사 차량탁송 안내',
  '/business/used-car/':'중고차 매매단지 출고 차량탁송 상담',
  '/service/heavy-truck-taksong/':'화물차탁송 비용·차량 제원별 견적',
  '/fare/jeju/':'제주도탁송 비용·선적 구간 조회',
  '/business/auction/':'자동차경매장 낙찰 차량 출고탁송',
  '/special/24-hour-service/':'24시탁송·야간 차량 인수 예약',
  '/route-taksong/':'자전거길 종주탁송·코스별 차량회수',
  '/taksong/':'전국자동차탁송 지역별 비용·예약',
  '/fare/':'자동차 탁송 비용 조회·차량 탁송 예상요금'
 }
};
function relatedLinks(info,kind){
 if(!Object.hasOwn(defaultLinks,kind))return [];
 const defaults=defaultLinks[kind];
 const selected=info?.kind===kind&&Object.hasOwn(labels[kind],info?.related)?info.related:null;
 // Preserve the intended existing pension guide even though it is outside the
 // sitemap registry; do not promote it to the sitemap or alter its index policy.
 if(!selected)return defaults.map(x=>[...x]);
 return [[selected,labels[kind][selected]],...defaults.filter(([url])=>url!==selected).map(x=>[...x])];
}
function renderRelatedLinks(info,kind,esc){
 return relatedLinks(info,kind).map(([url,label])=>'<a href="'+esc(url)+'">'+esc(label)+'</a>').join(' · ');
}
module.exports={relatedLinks,renderRelatedLinks};
