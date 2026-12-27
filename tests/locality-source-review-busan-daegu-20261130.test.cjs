'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const rows=[
  {
    "file": "naver-regional-focus-thirteenth-daeri-100.json",
    "id": 1217,
    "landmark": "금샘공영주차장",
    "path": "/daeri/busan/geumjeong-gu/bugok-dong/"
  },
  {
    "file": "naver-regional-focus-fourteenth-taksong-100.json",
    "id": 1314,
    "landmark": "렛츠런파크 부산경남",
    "path": "/taksong/busan/gangseo-gu/beombang-dong/"
  },
  {
    "file": "naver-regional-focus-fourteenth-taksong-100.json",
    "id": 1317,
    "landmark": "해운대수목원",
    "path": "/taksong/busan/haeundae-gu/seokdae-dong/"
  },
  {
    "file": "naver-regional-focus-tenth-100.json",
    "id": 713,
    "landmark": "월성2동 행정복지센터",
    "path": "/taksong/daegu/dalseo-gu/wolseong-dong/"
  },
  {
    "file": "naver-regional-focus-thirteenth-daeri-100.json",
    "id": 1220,
    "landmark": "성서산업단지",
    "path": "/daeri/daegu/dalseo-gu/hosan-dong/"
  }
];
test('five reviewed locality answers have distinct factual guidance in source and visible booking body',()=>{
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 const pickup=new Set(),handover=new Set();
 for(const e of rows){
  const item=JSON.parse(read('data/'+e.file)).priority.find(x=>x.id===e.id);
  assert.ok(item,e.id);
  assert.ok(item.pickup.includes(e.landmark),e.id);
  assert.ok(item.pickup.length>=80&&item.handover.length>=75,e.id);
  assert.ok(item.topic.length>=13&&item.related,e.id);
  assert.equal(item.bookingBody.pickup,item.pickup);
  assert.equal(item.bookingBody.handover,item.handover);
  pickup.add(item.pickup);handover.add(item.handover);
  if(e.path)assert.ok(owners[e.path],e.path);
 }
 assert.equal(pickup.size,5);assert.equal(handover.size,5);
 assert.equal(rows.filter(e=>e.path).length,5);
 assert.equal(owners['/taksong/busan/haeundae-gu/seokdae-dong/'],'/sitemap-locality-evidence.xml');
 const item=JSON.parse(read('data/naver-regional-focus-fourteenth-taksong-100.json')).priority.find(x=>x.id===1317);
 assert.equal(item.localEvidenceReviewed,true);
 const ref=JSON.parse(read('data/sitemap-owned-location-references.json'))['taksong|부산광역시 해운대구 석대동'];
 assert.equal(ref.name,'해운대수목원 야외주차장');
 assert.ok(item.pickup.includes('석대동 산 191-2')&&ref.address.includes('석대동 산 191-2'));
 assert.match(ref.source,/^https:\/\/www\.haeundae\.go\.kr\//);
});
