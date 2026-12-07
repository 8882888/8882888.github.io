'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
for(const [kind,count] of [['daeri',3],['taksong',13]])test(kind+' canonical, header phone, direct quote and original evidence',()=>{
 const url='/service/long-distance-'+kind+'/',html=fs.readFileSync(path.join(root,url,'index.html'),'utf8');
 assert.ok(owners[url]);
 assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr'+url+'"'));
 assert.ok(html.includes('name="robots" content="index,follow,max-image-preview:large"'));
 const header=html.match(/<header>[\s\S]*?<\/header>/)[0];
 assert.match(header,/<\/h1><a id="long-distance-first-call-20261207" class="long-direct-call" href="tel:18114294"/);
 assert.equal((html.match(/id="long-distance-first-call-20261207"/g)||[]).length,1);
 const section=html.match(/<section id="long-distance-direct-quote-20261207"[\s\S]*?<\/section>/)[0];
 assert.ok(section.includes('<form action="/fare/" method="get">'));
 assert.ok(section.includes('name="service" value="'+kind+'"'));
 for(const field of ['from','to'])assert.ok(section.includes('name="'+field+'" required'));
 assert.ok(section.includes('href="tel:18114294"'));
 assert.ok(section.includes('배차 보장이 아닙니다'));
 assert.ok(html.includes('min-height:64px'));
 const evidence=html.match(/<section id="long-distance-evidence-149"[\s\S]*?<\/section>/)[0];
 const records=[...evidence.matchAll(/<tr data-evidence-case="([a-f0-9]{16})">[\s\S]*?<\/tr>/g)];
 assert.equal(records.length,count);
 assert.equal(new Set(records.map(r=>r[1])).size,count);
 for(const [row,id] of records){
  assert.ok(row.includes('href="/reviews/verified/'+id+'/"'));
  for(const label of ["같은 방향 조회","반대 방향 조회"])assert.ok(row.includes(">"+label+"</a>"));
 }
 assert.equal((evidence.match(/data-evidence-case=/g)||[]).length,count);
 assert.equal((evidence.match(/>같은 방향 조회<\/a>/g)||[]).length,count);
 assert.equal((evidence.match(/>반대 방향 조회<\/a>/g)||[]).length,count);
 for(const row of ['seoul','busan','daegu','incheon','gwangju','daejeon','ulsan','sejong','gyeonggi','gangwon','chungbuk','chungnam','jeonbuk','jeonnam','gyeongbuk','gyeongnam','jeju'])assert.ok(html.includes('href="/'+kind+'/'+row+'/"'),row);
});
