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
