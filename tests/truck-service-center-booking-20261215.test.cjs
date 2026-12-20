'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('truck service-center booking precedes reference photos and preserves dedicated quote',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../service/heavy-truck-taksong/index.html'),'utf8');
 const section=html.match(/<section id="truck-service-center-booking-20261215"[\s\S]*?<\/section>/)?.[0];
 assert.ok(section);
 assert.ok(html.indexOf(section)<html.indexOf('id="heavy-truck-reference-photos-20261126"'));
 for(const brand of ['현대 상용','엑시언트','파비스','타타대우','볼보트럭','벤츠트럭','스카니아','만트럭','이베코'])assert.ok(section.includes(brand),brand);
 for(const value of ['tel:18114294','일반 승용차 예상요금은 대형트럭 확정 견적이 아닙니다','운행 불가능 차량','면허·보험','/taksong/types/#commercial-truck-service-centers','제조사 공식 제휴를 뜻하지 않습니다'])assert.ok(section.includes(value),value);
 assert.ok(!section.includes('/fare/'));
 assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr/service/heavy-truck-taksong/"'));
});

test('truck quote answer prioritizes actual costs and corporate conditions',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../service/heavy-truck-taksong/index.html'),'utf8');
 const first=html.slice(html.indexOf('id="truck-quote-decision-151"'),html.indexOf('id="truck-service-center-booking-20261215"'));
 for(const value of ['화물차탁송 비용은 톤수나 거리만으로 결정하지 않습니다','5톤','25톤','암롤','탱크로리','무진동','전자세금계산서','일반 승용차 요금 계산값을 화물차 확정 금액으로 적용하지 않습니다','tel:18114294'])assert.ok(first.includes(value),value);
 assert.match(html,/<title>전국 화물차탁송 비용·견적/);
});
