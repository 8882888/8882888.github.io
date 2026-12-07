'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
test('homepage long-distance labels open dedicated driver canonical',()=>{
 const dest='/service/long-distance-daeri/';
 assert.equal(owners[dest],'/sitemap-priority.xml');
 for(const label of ['장거리대리운전 상담 안내','전국 장거리대리운전 안내','장거리 대리운전']){
  assert.ok(html.includes('<a href="'+dest+'">'+label+'</a>'),label);
 }
 assert.ok(!/<a\b[^>]*href="\/daeri\/"[^>]*>[^<]*(?:장거리|시외)[^<]*<\/a>/.test(html));
 assert.ok(html.includes('href="/daeri/" rel="nosublink">대리운전 이용 안내'));
 assert.ok(html.includes('href="/service/long-distance-taksong/">장거리 자동차탁송'));
 assert.ok(html.includes('href="tel:18114294"'));
 assert.ok(html.includes('전화클릭은 1811-4294만 집계합니다.'));
});
