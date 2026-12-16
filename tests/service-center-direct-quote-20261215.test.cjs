'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../service/taksong/index.html'),'utf8');
test('service center quote form submits pickup and destination explicitly for transport',()=>{
 const section=html.match(/<section id="service-center-direct-quote-20261215"[\s\S]*?<\/section>/)?.[0];
 assert.ok(section);
 const form=section.match(/<form\b[\s\S]*?<\/form>/)?.[0];
 assert.ok(form);
 assert.match(form,/<form action="\/fare\/" method="get"/);
 assert.match(form,/<input type="hidden" name="service" value="taksong">/);
 for(const name of ['from','to']){
  const input=form.match(new RegExp('<input name="'+name+'"[^>]*>'))?.[0];
  assert.ok(input);
  assert.match(input,/\brequired\b/);
  assert.match(input,/maxlength="150"/);
  assert.match(input,/min-height:48px/);
 }
 assert.match(form,/<button type="submit"/);
 assert.ok(!/name="auto"|<script|onload=/.test(form));
 assert.ok(section.includes('href="tel:18114294"'));
 assert.ok(section.includes('/service/taksong-purpose/#vehicle-inspection-tuning-20261215'));
 assert.ok(section.includes('현재 요금과 배차 여부는 별도 확인'));
 assert.ok(html.indexOf(section)<html.indexOf('id="service-center-brand-routes-20261102"'));
 assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr/service/taksong/"'));
 console.log('SERVICE_CENTER_DIRECT_QUOTE '+JSON.stringify({service:'taksong',requiredEndpoints:2,auto:false,phone:true}));
});

test('brand center direct quote keeps both endpoints and phone; no automatic quote or new route',()=>{
 const {createServiceCenterTaksong}=require('../lib/service-center-taksong.cjs');
 const data=require('../data/service-center-keywords-20261117.json');
 const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;');
 const helper=createServiceCenterTaksong({data,vehicleTopicMap:new Map(),vehicleTopicPath:()=>'',esc,compact:x=>String(x).replace(/\\s/g,'')});
 for(const [name,category] of [['현대서비스센터탁송','국산차 서비스센터 탁송'],['기아오토큐탁송','기아 오토큐 탁송'],['BMW서비스센터탁송','수입차 서비스센터 탁송'],['테슬라서비스센터탁송','수입차 서비스센터 탁송']]){
  const html=helper.brandBooking(name,category);
  assert.ok(html.includes(name+' 입고·출고 예상요금 조회'));
  for(const needle of ['href="tel:18114294"','action="/fare/" method="get"','name="service" value="taksong"','name="from" required','name="to" required','/service/taksong/','/taksong/types/#commercial-truck-service-centers'])assert.ok(html.includes(needle),needle);
  assert.ok(!html.includes('name="auto"'));
  assert.ok(html.indexOf('tel:18114294')<html.indexOf('<form'));
  assert.ok(html.includes(category.includes('수입차')?'#imported-service-centers':'#domestic-service-centers'));
 }
 const server=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
 assert.ok(server.includes("center?serviceCenterTaksong.brandBooking(name,topic.category):''"));
});
