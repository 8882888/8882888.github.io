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
