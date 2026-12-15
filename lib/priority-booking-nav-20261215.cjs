'use strict';
// Only existing sitemap-owned service pages; no new keyword landing pages.
const groups={
 daeri:[['/daeri/gangwon/jeongseon-gun/sabuk-eup/','강원랜드·사북대리운전'],['/daeri/incheon/ganghwa-gun/','강화·강화도대리운전'],['/service/card-daeri/','카드대리운전']],
 taksong:[['/설악산탁송/','설악산탁송'],['/지리산탁송/','지리산탁송'],['/special/cycling-trail-transport/','자전거길종주탁송'],['/route-taksong/centers/','인증센터 차량회수'],['/service/long-distance-taksong/','전국 장거리탁송'],['/service/taksong/','서비스센터탁송'],['/service/heavy-truck-taksong/','대형화물차탁송']]
};
function render(kind){const entries=kind==='home'?[...groups.daeri,...groups.taksong]:groups[kind];if(!entries)return '';return '<nav id="priority-booking-nav-20261215" aria-label="주요 전문 예약 바로가기" style="margin:12px 0"><p><strong>주요 전문 예약 바로가기</strong></p><div style="display:flex;flex-wrap:wrap;gap:8px">'+entries.map(([path,label])=>'<a href="'+path+'" style="display:inline-flex;align-items:center;min-height:44px;padding:6px 10px;border:1px solid #b9cde0;border-radius:8px">'+label+'</a>').join('')+'</div></nav>';}
module.exports={groups,render};
