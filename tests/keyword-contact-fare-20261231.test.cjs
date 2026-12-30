'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createNationwideLocalityExplorer}=require('../lib/nationwide-locality-explorer');
const {render}=require('../lib/regional-answer-v2.cjs');
const regions=[
 {full_name:'경기도 김포시',name:'김포시',slug:'gimpo-si',level:'시'},
 {full_name:'경기도 김포시 양촌읍',name:'양촌읍',slug:'gimpo-si/yangchon-eup',level:'읍'},
 {full_name:'강원특별자치도 강릉시',name:'강릉시',slug:'gangreung-si',level:'시'},
 {full_name:'서울특별시 중구',name:'중구',slug:'seoul/jung-gu',level:'구'},
 {full_name:'부산광역시 중구',name:'중구',slug:'busan/jung-gu',level:'구'}
];
const servicePath=(r,k)=>'/'+k+'/'+r.slug+'/';
const explorer=createNationwideLocalityExplorer({regions,servicePath});
test('Precise locality contact and fare expressions preserve canonical routing and ambiguity',()=>{
 for(const r of regions)for(const [kind,word] of [['daeri','대리운전'],['taksong','탁송']]){
  for(const term of ['전화번호','연락처'])assert.equal(explorer.resolve(r.full_name+word+term).url,servicePath(r,kind)+'#regional-contact-price-20261230');
  for(const term of ['금액','금액조회','요금조회','비용조회'])assert.equal(explorer.resolve(r.full_name+word+term).url,'/fare/?service='+kind+'&from='+encodeURIComponent(r.full_name));
 }
 assert.equal(explorer.resolve('강릉대리비조회').url,'/fare/?service=daeri&from='+encodeURIComponent(regions[2].full_name));
 assert.equal(explorer.resolve('중구탁송전화번호'),null);
 assert.equal(explorer.combinedBookingChoices('중구탁송전화번호').candidates.length,2);
 assert.equal(explorer.resolve('존재하지않는지역탁송금액'),null);
 assert.equal(explorer.resolve('김포시탁송예약').url,servicePath(regions[0],'taksong'));
});
test('Regional contact paragraph contains genuine phone and prefilled quote link for both services',()=>{
 for(const kind of ['daeri','taksong']){
  const r=regions[2],html=render({r,kind,keyword:r.name+(kind==='daeri'?'대리운전':'탁송'),name:r.name,priorityByKey:new Map(),bookingPlace:()=>null,esc:String,publicEvidence:[],regionalPrimaryQuoteForm:()=>'<form></form>'});
  assert.ok(html.includes('id="regional-contact-price-20261230"')&&html.includes('tel:18114294'));
  assert.ok(html.includes(kind==='daeri'?'대리비·대리운전 비용 조회':'탁송비용·탁송금액 조회'));
  assert.ok(html.includes('/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)));
 }
});
