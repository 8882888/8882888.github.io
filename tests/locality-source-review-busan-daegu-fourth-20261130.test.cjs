'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const cases=[
  {
    "file": "data/naver-regional-focus-next-50.json",
    "id": 55,
    "region": "부산광역시 서구",
    "kind": "taksong",
    "route": "/taksong/busan/seo-gu/",
    "owner": "/sitemap-verified-regions.xml"
  },
  {
    "file": "data/naver-regional-focus-next-50.json",
    "id": 83,
    "region": "부산광역시 연제구",
    "kind": "daeri",
    "route": "/daeri/busan/yeonje-gu/",
    "owner": "/sitemap-daeri.xml"
  },
  {
    "file": "data/naver-regional-focus-seventh-100.json",
    "id": 406,
    "region": "부산광역시 해운대구 우동",
    "kind": "taksong",
    "route": null,
    "owner": null
  },
  {
    "file": "data/naver-regional-focus-thirteenth-taksong-100.json",
    "id": 1122,
    "region": "대구광역시 수성구 중동",
    "kind": "taksong",
    "route": null,
    "owner": null
  },
  {
    "file": "data/naver-regional-focus-thirteenth-taksong-100.json",
    "id": 1124,
    "region": "대구광역시 북구 복현동",
    "kind": "taksong",
    "route": null,
    "owner": null
  }
];
test('five reviewed guides retain source identity and booking body, only two registered targets added',()=>{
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
