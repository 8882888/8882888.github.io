'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const cases=[
  {
    "file": "data/naver-regional-focus-fourth-50.json",
    "id": 184,
    "region": "부산광역시 금정구",
    "kind": "daeri",
    "route": "/daeri/busan/geumjeong-gu/",
    "owner": "/sitemap-daeri.xml"
  },
  {
    "file": "data/naver-regional-focus-fourth-50.json",
    "id": 185,
    "region": "부산광역시 남구",
    "kind": "daeri",
    "route": "/daeri/busan/nam-gu/",
    "owner": "/sitemap-localities-district.xml"
  },
  {
    "file": "data/naver-regional-focus-next-50.json",
    "id": 53,
    "region": "부산광역시 중구",
    "kind": "taksong",
    "route": "/taksong/busan/jung-gu/",
    "owner": "/sitemap-taksong.xml"
  },
  {
    "file": "data/naver-regional-focus-thirteenth-daeri-100.json",
    "id": 1224,
    "region": "대구광역시 북구 복현동",
    "kind": "daeri",
    "route": null,
    "owner": null
  },
  {
    "file": "data/naver-regional-focus-thirteenth-taksong-100.json",
    "id": 1120,
    "region": "대구광역시 달서구 호산동",
    "kind": "taksong",
    "route": null,
    "owner": null
  }
];
test('five locality guides preserve exact identity and source body; only three existing sitemap owners are added',()=>{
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
