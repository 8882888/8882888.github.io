'use strict';
// Only existing sitemap-owned service pages; no new keyword landing pages.
const groups={
 daeri:[['/daeri/gangwon/jeongseon-gun/sabuk-eup/','강원랜드·사북대리운전'],['/daeri/incheon/ganghwa-gun/','강화·강화도대리운전'],['/service/card-daeri/','카드대리운전']],
 taksong:[['/special/24-hour-service/','전국 24시탁송'],['/설악산탁송/','설악산탁송'],['/지리산탁송/','지리산탁송'],['/special/cycling-trail-transport/','전국 자전거길 종주탁송'],['/special/national-cycling-tour/','국토종주 자전거길 차량회수'],['/route-taksong/centers/','인증센터 차량회수'],['/service/long-distance-taksong/','전국 장거리탁송'],['/service/taksong/','서비스센터탁송'],['/service/heavy-truck-taksong/','대형화물차탁송']]
};
const intentLinks={daeri:[['/service/long-distance-daeri/','장거리대리운전 예약·요금'],['/special/24-hour-service/','심야·새벽·24시대리운전'],['/fare/','대리운전 비용 조회']],taksong:[['/fare/','자동차탁송 비용 조회']]};
function render(kind){const entries=kind==='home'?[...groups.daeri,...groups.taksong]:groups[kind]?[...groups[kind],...intentLinks[kind]]:null;if(!entries)return '';return '<nav id="priority-booking-nav-20261215" aria-label="주요 전문 예약 바로가기" style="margin:12px 0"><p><strong>주요 전문 예약 바로가기</strong></p><style>#priority-booking-nav-20261215 div{display:flex;flex-wrap:wrap;gap:8px}#priority-booking-nav-20261215 a{display:inline-flex;align-items:center;min-height:44px;padding:6px 10px;border:1px solid #b9cde0;border-radius:8px}</style><div>'+entries.map(([path,label])=>'<a href="'+path+'">'+label+'</a>').join('')+'</div></nav>';}
module.exports={groups,render};
