'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const cases=[
  {
    "file": "data/naver-regional-focus-seventh-100.json",
    "id": 408,
    "region": "부산광역시 강서구 명지동",
    "kind": "taksong",
    "route": "/taksong/busan/gangseo-gu/myeongji-dong/",
    "owner": "/sitemap-taksong.xml"
  },
  {
    "file": "data/naver-regional-focus-seventh-100.json",
    "id": 409,
    "region": "부산광역시 부산진구 부전동",
    "kind": "taksong",
    "route": null,
    "owner": null
  },
  {
    "file": "data/naver-regional-focus-next-50.json",
    "id": 51,
    "region": "부산광역시 연제구",
    "kind": "taksong",
    "route": "/taksong/busan/yeonje-gu/",
    "owner": "/sitemap-taksong.xml"
  },
  {
    "file": "data/naver-regional-focus-fourth-50.json",
    "id": 186,
    "region": "대구광역시 북구",
    "kind": "daeri",
    "route": "/daeri/daegu/buk-gu/",
    "owner": "/sitemap-localities-district.xml"
  },
  {
    "file": "data/naver-regional-focus-fourth-50.json",
    "id": 187,
    "region": "대구광역시 달성군",
    "kind": "daeri",
    "route": "/daeri/daegu/dalseong-gun/",
    "owner": "/sitemap-daeri.xml"
  }
];
test('five locality source guides retain exact identity and booking body; four registered targets only',()=>{
 const owners=read('data/sitemap-url-owners.json');
 const {reviewedLocalityTargets}=require('../scripts/indexnow-notify');
 const pickup=new Set(),handover=new Set();
 for(const e of cases){
  const row=read(e.file).priority.find(x=>x.id===e.id);
  assert.equal(row.region,e.region);assert.equal(row.kind,e.kind);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.equal(row.bookingBody.pickup,row.pickup);assert.equal(row.bookingBody.handover,row.handover);
  assert.ok(row.pickup.includes(e.region));
  pickup.add(row.pickup);handover.add(row.handover);
  const entry=reviewedLocalityTargets.find(x=>x[0]===e.kind+'|'+e.region);
  if(e.route){assert.equal(owners[e.route],e.owner);assert.equal(entry[1],e.route);}
  else assert.equal(entry,undefined);
 }
 assert.equal(pickup.size,5);assert.equal(handover.size,5);
});
