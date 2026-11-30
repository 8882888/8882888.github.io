'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const cases=[
  {
    "file": "data/naver-regional-focus-fourth-50.json",
    "id": 181,
    "region": "부산광역시 강서구",
    "route": "/daeri/busan/gangseo-gu/",
    "owner": "/sitemap-daeri.xml"
  },
  {
    "file": "data/naver-regional-focus-fourth-50.json",
    "id": 182,
    "region": "부산광역시 수영구",
    "route": "/daeri/busan/suyeong-gu/",
    "owner": "/sitemap-localities-district.xml"
  },
  {
    "file": "data/naver-regional-focus-fourth-50.json",
    "id": 183,
    "region": "부산광역시 사하구",
    "route": "/daeri/busan/saha-gu/",
    "owner": "/sitemap-localities-district.xml"
  },
  {
    "file": "data/naver-regional-focus-thirteenth-daeri-100.json",
    "id": 1222,
    "region": "대구광역시 수성구 중동",
    "route": null,
    "owner": null
  },
  {
    "file": "data/naver-regional-focus-thirteenth-daeri-100.json",
    "id": 1223,
    "region": "대구광역시 달성군 유가읍",
    "route": null,
    "owner": null
  }
];
test('five regional source answers retain identities and distinct booking guidance, only three approved for notification',()=>{
 const owners=read('data/sitemap-url-owners.json');
 const {reviewedLocalityTargets}=require('../scripts/indexnow-notify');
 const pickup=new Set(),handover=new Set();
 for(const e of cases){
  const row=read(e.file).priority.find(x=>x.id===e.id);
  assert.equal(row.region,e.region);assert.equal(row.kind,'daeri');
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.equal(row.bookingBody.pickup,row.pickup);assert.equal(row.bookingBody.handover,row.handover);
  assert.ok(row.pickup.includes(e.region));
  pickup.add(row.pickup);handover.add(row.handover);
  const entry=reviewedLocalityTargets.find(x=>x[0]==='daeri|'+e.region);
  if(e.route){assert.equal(owners[e.route],e.owner);assert.equal(entry[1],e.route);}
  else assert.equal(entry,undefined);
 }
 assert.equal(pickup.size,5);assert.equal(handover.size,5);
});
