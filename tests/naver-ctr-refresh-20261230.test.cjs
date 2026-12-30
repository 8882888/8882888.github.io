'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const rules=new Map(read('data/seo-pages.json').pages.map(x=>[x.path,x]));
const baseline=read('data/naver-ctr-baseline-20261228.json');
const {applyReviewedSearchSnippet}=require('../lib/seo-head-guard.cjs');
test('user supplied baseline retains all 10 document metrics and prioritizes the two low-CTR Gangneung pages',()=>{
 assert.equal(baseline.top_documents.length,10);
 assert.deepEqual(baseline.top_documents.filter(x=>x.path.endsWith('/gangreung-si/')).map(x=>[x.clicks,x.impressions,x.ctr_percent]),[[14,3238,0.4],[4,1154,0.3]]);
 assert.equal(baseline.updated_paths.length,5);
});
test('five reviewed canonical snippets describe actual phone and quote intent without fixed fares',()=>{
 for(const p of baseline.updated_paths){
  const rule=rules.get(p);assert.ok(rule);
  assert.ok([...rule.description].length<=80,p);
  assert.match(rule.description,/전화번호 1811-4294/);
  assert.match(rule.description,/대리비|탁송비용|탁송 비용|예상요금/);
  assert.doesNotMatch(rule.description,/\d[\d,]*원/);
  const url='https://jeongukdaeri.kr'+p;
  const body='<body><a href="tel:18114294">1811-4294</a></body>';
  const doc='<html><head><title>old</title><meta name="description" content="old"><meta name="robots" content="index,follow"><link rel="canonical" href="'+url+'"></head>'+body+'</html>';
  const result=applyReviewedSearchSnippet(doc,rule);
  assert.ok(result.includes('<title>'+rule.title+'</title>')&&result.includes('name="description" content="'+rule.description+'"')&&result.includes('property="og:description" content="'+rule.description+'"'));
  assert.ok(result.includes('<link rel="canonical" href="'+url+'">')&&result.includes('name="robots" content="index,follow"')&&result.endsWith(body+'</html>'));
 }
 assert.equal(rules.get('/daeri/gangwon/gangreung-si/').title,'강릉대리운전 요금조회·전화예약 | 경포·안목·주문진·심야·장거리 | 전국대리운전');
 assert.match(rules.get('/daeri/gangwon/gangreung-si/').description,/강릉대리운전 요금조회.*경포·안목·교동·주문진/);
 assert.equal(rules.get('/taksong/gangwon/gangreung-si/').title,'강릉탁송 비용조회 | 자동차탁송·강릉역·장거리 차량회수 | 전국대리운전');
 assert.match(rules.get('/taksong/gangwon/gangreung-si/').description,/강릉 자동차탁송 비용조회.*동해안 차량회수/);
 assert.match(rules.get('/').description,/예상요금/);
 assert.equal(rules.get('/daeri/').title,'전국대리운전 비용 조회·전화예약 | 심야·장거리·24시');
 assert.equal(rules.get('/taksong/').title,'전국 자동차탁송 비용 조회 | 출발·도착 예상요금·예약');
});

test('homepage static and central title and descriptions agree; preserve recorded-fare wording',()=>{
 const home=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const rule=rules.get('/');
 assert.ok(home.includes('<title>'+rule.title+'</title>'));
 assert.ok(home.includes('<meta name="description" content="'+rule.description+'">'));
 assert.ok(home.includes('<meta property="og:description" content="'+rule.description+'">'));
 assert.match(rules.get('/daeri/').description,/출발·도착지별 예상요금·실제 운행기록과 당시 요금\./);
 assert.match(rules.get('/taksong/').description,/실제 운행기록\./);
});
