'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const doc=fs.readFileSync(path.join(__dirname,'../service/golf/index.html'),'utf8');
test('golf dining guide connects verified local destinations with nationwide restaurant quote',()=>{
 const guide=doc.match(/<div id="golf-after-round-dining-20261230"[\s\S]*?<\/div>/)?.[0];assert.ok(guide);
 assert.match(guide,/식당의 실제 차량 주차 주소/);assert.match(guide,/점심·저녁/);assert.match(guide,/차량별로 상담/);
 for(const href of ['/daeri/gyeonggi/yongin-si/suji-gu/gogi-dong/','/daeri/gyeonggi/yongin-si/cheoin-gu/idong-eup/','/daeri/gyeonggi/gimpo-si/yangchon-eup/','/daeri/gyeonggi/pocheon-si/soheul-eup/','/daeri/gyeonggi/yangju-si/jangheung-myeon/','/daeri/busan/gijang-gun/','/daeri/daejeon/dong-gu/','/daeri/jeonnam/damyang-gun/','/daeri/activities/food/','#golf-route-quote-20261227','tel:18114294'])assert.ok(guide.includes('href="'+href+'"'),href);
 const form=doc.match(/<section id="golf-route-quote-20261227"[\s\S]*?<\/section>/)?.[0];assert.ok(form);assert.match(form,/골프장 또는 식당 이름과 차량 주차 위치/);assert.match(form,/<form action="\/fare\/" method="get"/);for(const field of ['service','from','to'])assert.ok(form.includes('name="'+field+'"'));
 assert.equal((doc.match(/id="golf-after-round-dining-20261230"/g)||[]).length,1);
 assert.match(doc,/<link rel="canonical" href="https:\/\/jeongukdaeri.kr\/service\/golf\/">/);
});

test('all 38 local dining guides are linked once with valid sitemap-owned paths, except the verified dynamic Gogi-dong route',()=>{
 const directory=doc.match(/<section id="golf-dining-regional-directory"[\s\S]*?<\/section>/)?.[0];assert.ok(directory);
 const links=[...directory.matchAll(/<a data-region="([^"]+)" href="([^"]+)">/g)].map(m=>[m[1],m[2]]);
 const source=fs.readFileSync(path.join(__dirname,'../lib/regional-answer-v2.cjs'),'utf8');
 const map=source.slice(source.indexOf('const suburbanDiningLocal'),source.indexOf('function renderSuburbanDiningGuide'));
 const regions=[...map.matchAll(/^\s*(['"])([^'"]+)\1:\s*\[/gm)].map(m=>m[2]);
 assert.equal(links.length,38);assert.equal(new Set(links.map(a=>a[1])).size,38);
 assert.deepEqual(links.map(a=>a[0]).sort(),regions.sort());
 const owners=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/sitemap-url-owners.json'),'utf8'));
 assert.deepEqual(links.filter(a=>!owners[a[1]]).map(a=>a[1]),['/daeri/gyeonggi/yongin-si/suji-gu/gogi-dong/']);
 assert.equal((directory.match(/<details\b/g)||[]).length,6);
});
