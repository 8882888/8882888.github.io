'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {enhance}=require('../lib/year-end-long-distance-20261208.cjs');
test('seven existing booking hubs provide distinct seasonal guidance and preserve first-screen CTA',()=>{
 const routes=['/','/daeri/','/taksong/','/service/long-distance-daeri/','/service/long-distance-taksong/','/service/corporate/','/special/24-hour-service/'];
 const original='<html><body><main><a href="tel:18114294">기존 전화</a></main></body></html>';
 const output=new Set();
 for(const route of routes){
  const html=enhance(original,route);
  assert(html.startsWith('<html><body><main><a href="tel:18114294">기존 전화</a>'));
  assert.equal((html.match(/id="year-end-long-distance-20261208"/g)||[]).length,1);
  assert(html.includes('href="/special/24-hour-service/"'));
  assert(html.includes('href="/service/long-distance-daeri/"'));
  assert(html.includes('즉시 배차나 고정 요금을 보장하지 않습니다'));
  assert.equal(enhance(html,route),html);
  const transport=route==='/taksong/'||route==='/service/long-distance-taksong/'||route==='/special/24-hour-service/';
  assert(html.includes('/fare/?service='+(transport?'taksong':'daeri')));
  output.add(html);
 }
 assert.equal(output.size,7);
 assert(enhance(original,'/special/24-hour-service/').includes('전국 24시탁송'));
 assert.equal(enhance(original,'/daeri/seoul/'),original);
});

test('overnight service entry presents distinct booking actions after the primary call and before review history',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'../special/24-hour-service/index.html'),'utf8');
 const marker='id="overnight-booking-choice-20261209"';
 const index=html.indexOf(marker),review=html.indexOf('id="night-taksong-review-discovery-20261106"');
 assert.equal(html.split(marker).length,2);
 assert.ok(html.indexOf('id="service-direct-call-20261203"')<index&&index<review);
 const section=html.slice(index,html.indexOf('</section>',index));
 for(const url of ['/fare/?service=daeri','/fare/?service=taksong','/service/long-distance-daeri/','/service/long-distance-taksong/'])assert.ok(section.includes('href="'+url+'"'),url);
 assert.match(section,/즉시 배차를 보장하지 않습니다/);
 assert.match(section,/고객 동승 · 야간 대리운전/);
 assert.match(section,/자동차만 이동 · 24시탁송/);
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
});
