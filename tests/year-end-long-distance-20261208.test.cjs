'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {enhance,seasonalCallNote}=require('../lib/year-end-long-distance-20261208.cjs');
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

test('December Wednesday seasonal copy uses Korean date and keeps existing call action',()=>{
 const w=new Date('2026-12-09T09:00:00Z');
 const th=new Date('2026-12-09T15:00:00Z');
 assert.match(seasonalCallNote(w),/12월 수요일 송년회·망년회/);
 assert.match(seasonalCallNote(th),/12월 송년회·망년회/);
 assert.doesNotMatch(seasonalCallNote(th),/수요일/);
 assert.match(seasonalCallNote(new Date('2027-01-01T00:00:00Z')),/1월 신년회/);
 assert.equal(seasonalCallNote(new Date('2027-02-01T00:00:00Z')),'');
 const intro='<p>전국대리운전 예약 · 심야 귀가 · 장거리 이동 · 골프장·법인·일일기사 · 차량탁송</p>';
 const original='<html><body><header><a href="tel:18114294">기존 전화</a></header><main>'+intro+'</main></body></html>';
 const updated=enhance(original,'/',w);
 assert.match(updated,/<header><a href="tel:18114294">기존 전화<\/a><\/header>/);
 assert.match(updated,/<main><p><strong>12월 수요일 송년회·망년회/);
 assert.equal(enhance(updated,'/',w),updated);
 assert.match(updated,/year-end-daeri-fare-20261218/);
 assert.match(enhance(original,'/',new Date('2027-01-01T00:00:00Z')),/1월 신년회/);
 assert.ok(!enhance(original,'/taksong/',w).includes('year-end-daeri-fare-20261218'));
 assert(!enhance(original,'/taksong/',w).includes('12월 수요일 송년회'));
 const fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
 assert.ok(src.includes("const seasonalNote=isT?'':require('./lib/year-end-long-distance-20261208.cjs').seasonalCallNote();"));
 assert.ok(src.includes("seasonalNote?' · '+esc(seasonalNote):''"));
});

 test('Gangnam and national long-distance routes have distinct booking intent and reciprocal canonical discovery links',()=>{
 const html='<html><body><header><a href="tel:18114294">기존 전화</a></header><main></main></body></html>';
 const date=new Date('2026-12-09T09:00:00Z');
 const paths=['/daeri/seoul/gangnam-gu/','/service/long-distance-daeri/','/service/long-distance-taksong/'];
 const result=paths.map(route=>enhance(html,route,date));
 for(const out of result){assert.match(out,/id="gangnam-national-distance-booking-20261209"/);for(const route of paths)assert.ok(out.includes('href="'+route+'"'));assert.ok(out.startsWith('<html><body><header><a href="tel:18114294">기존 전화</a></header>'));}
 assert.equal(new Set(result).size,3);
 assert.match(result[0],/강남대리운전 · 강남역·역삼·삼성·청담·압구정/);
 assert.match(result[1],/고객이 동승하는 편도·왕복/);
 assert.match(result[2],/고객이 동승하지 않고 자동차만/);
 assert.ok(!result[2].includes('12월 수요일 송년회·망년회'));
 assert.equal(enhance(result[0],paths[0],date),result[0]);
 });
