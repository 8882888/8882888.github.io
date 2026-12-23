'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('index.html');
const seo=JSON.parse(read('data/seo-pages.json'));
const catalog=JSON.parse(read('data/seo-keywords.json'));
const expansion=require('../lib/keyword-card-expansion');
const pages=new Map(seo.pages.map(p=>[p.path,p]));
for(const slug of ['/','/daeri/','/taksong/']){
 const item=pages.get(slug);
 assert(item && item.title && item.description,'Missing primary search metadata: '+slug);
 assert(item.title.length<85,'Search title must remain concise: '+slug);
}
assert(pages.get('/').title.startsWith('전국대리운전 실제 운행후기·24시탁송'),'National homepage target missing');
assert.equal(pages.get('/daeri/').title,'전국대리운전 비용 조회·전화예약 | 심야·장거리·24시','Designated-driver title must retain cost, telephone booking and 24-hour intent');
assert.match(pages.get('/daeri/').description,/출발·도착지별 예상요금/);
assert.ok([...pages.get('/daeri/').description].length<=80,'Concise national driver search snippet');
// The approved national title focuses on actual route evidence and fare intent.
// 24-hour searches have their own dedicated service guide and navigation link.
const taksongTitle=pages.get('/taksong/').title;
assert(/^전국\s*자동차탁송/.test(taksongTitle)
  && /비용 조회/.test(taksongTitle)
  && /예상요금·예약/.test(taksongTitle)
  && /실제 운행기록|실제 운행후기/.test(pages.get('/taksong/').description),
  'Vehicle transport metadata must retain national, actual ride and fare intent');
assert(home.includes('<title>'+pages.get('/').title+'</title>'),'Homepage source and runtime metadata differ');
assert(home.includes('id="keyword-service-navigation-20261106"'),'Keyword-specific customer routing missing');
assert(home.includes('실제 배차·최종 요금은 별도 확정합니다.'),'Never promise guaranteed 24-hour dispatch');
assert(home.includes('href="/special/24-hour-service/"'),'24-hour query must link to relevant service guide');
assert(home.includes('href="/daeri/"')&&home.includes('href="/taksong/"'),'Keep primary service routes');
const test=[
 ['대리','/daeri/'],['전국대리운전','/daeri/'],['전국대리','/daeri/'],['24시대리운전','/daeri/'],['24시간대리운전','/daeri/'],['전국24시대리운전','/daeri/'],['전국24시간대리운전','/daeri/'],
 ['24시탁송','/special/24-hour-service/'],['24탁송','/special/24-hour-service/'],
 ['전국24시탁송','/special/24-hour-service/'],['24시간탁송','/special/24-hour-service/'],
 ['전국24시간탁송','/special/24-hour-service/'],['심야탁송','/special/24-hour-service/'],
 ['전국자동차탁송','/taksong/']
];
for(const [word,expected] of test){
 const match=expansion.resolve(word);
 assert(match&&match.url===expected,'Bad service intent for '+word);
 assert(catalog.keywords.some(k=>k.keyword===word),'Missing editorial keyword '+word);
}
assert.equal(catalog.total,catalog.keywords.length,'Keyword catalog count must equal entries');
assert.equal(new Set(catalog.keywords.map(x=>x.keyword)).size,catalog.total,'SEO editorial keyword catalog must not contain duplicated phrases');
console.log('PASS: nationwide driver and 24-hour taksong metadata, visible copy, keyword routes and no dispatch promises');
