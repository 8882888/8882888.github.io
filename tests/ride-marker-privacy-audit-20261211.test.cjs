'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {markers,summarize}=require('../scripts/audit-ride-markers-20261211.cjs');
test('owner marker rules detect explicit tonnage and toll suffix without changing legacy history',()=>{
 assert.equal(markers({departure:'탁/서울',destination:'부산'}).legacy,true);
 assert.equal(markers({departure:'서울',destination:'부산 톨포'}).legacy,true);
 assert.equal(markers({departure:'서울',destination:'부산 톨비'}).additionalCandidate,true);
 assert.equal(markers({departure:'3.5톤 서울',destination:'대구'}).tonnes,3.5);
 assert.equal(markers({departure:'5톤 서울',destination:'대구'}).additionalCandidate,true);
 assert.equal(markers({departure:'서울 5톤',destination:'대구'}).tonnes,null);
 assert.equal(markers({departure:'서울',destination:'톨비 문의 대구'}).toll,false);
 assert.equal(markers({departure:'탁송+대리 1톤 서울',destination:'대구 톨비'}).additionalCandidate,false);
});
test('aggregate output never includes raw address, name, notes, identifiers or fare',()=>{
 const result=summarize([{departure:'1톤 테스트주소',destination:'테스트도착 톨비',name:'테스트이름',note:'테스트메모',fare:'테스트금액'}]);
 assert.equal(result.total,1);
 assert.equal(result.additionalCandidates,1);
 assert.equal(result.tonCounts['1'],1);
 assert.doesNotMatch(JSON.stringify(result),/테스트|departure|destination|fare|note/);
});

test('Dec 12 privacy-cleaned completed records reconcile, match legal localities, and preserve only explicit markers',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const root=path.join(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const {create}=require('../lib/owner-completed-reviews-20261129.cjs');
 const {identifier}=require('../lib/published-case-feed');
 const names=fs.readdirSync(path.join(root,'data/legal-regions')).filter(n=>/^\d{2}\.json$/.test(n)).flatMap(n=>read('data/legal-regions/'+n).full_names);
 const regions=new Map(names.map(full_name=>[full_name,{full_name}]));
 const batch=read('data/owner-completed-rides-20261212.json');
 assert.deepEqual([batch.input,batch.completed,batch.excludedNonCompleted,batch.eligible,batch.eligibleDaeri,batch.eligibleTaksong],[38,23,15,23,14,9]);
 assert.equal(batch.records.length,23);
 const args={queue:read('data/verified-ride-publication-queue.json'),summary:read('data/owner-completed-rides-20261129.json'),latestBatch:read('data/owner-completed-rides-20261204.json'),additionalBatch:read('data/owner-completed-rides-20261205.json'),currentBatch:read('data/owner-completed-rides-20261206.json'),dec08Batch:read('data/owner-completed-rides-20261208.json'),dec09Batch:read('data/owner-completed-rides-20261209.json'),dec10Batch:read('data/owner-completed-rides-20261210.json'),regions,routeFor:()=>'',owners:{},published:[],esc:String};
 const old=create(args),now=create({...args,dec12Batch:batch});
 assert.equal(now.rows,old.rows+23);
 const allowed=new Set(['date','service','departure','destination','fare','status','verified','recordedDistanceKm','conditions','vehicleType','paymentType']);
 for(const x of batch.records){
  assert(Object.keys(x).every(k=>allowed.has(k)));
  assert.equal(x.status,'completed');assert.equal(x.verified,true);
  assert(regions.has(x.departure)&&regions.has(x.destination));
  assert.doesNotMatch(x.departure+' '+x.destination,/01[016789][ -]?\d{3,4}[ -]?\d{4}|\d{6}[- ]?[1-8]\d{6}/);
 }
 assert.equal(batch.records.filter(x=>x.conditions?.includes('통행료 포함')).length,9);
 const card=batch.records.filter(x=>x.paymentType);assert.equal(card.length,1);
 const truck=batch.records.filter(x=>x.vehicleType);assert.equal(truck.length,1);
 assert.equal(card[0].paymentType,'법인카드');assert.equal(truck[0].vehicleType,'1톤 화물차');
 assert.match(now.detail(identifier(card[0])).body,/법인카드 표기/);
 assert.match(now.detail(identifier(truck[0])).title,/^1톤탁송 후기/);
 assert.match(now.serviceExamples('<main></main>','/service/corporate/'),/법인카드대리운전 후기/);
 assert.match(now.serviceExamples('<main></main>','/service/long-distance-taksong/'),/167\.8km/);
 assert.match(now.serviceExamples('<main></main>','/taksong/types/'),/1톤탁송 후기/);
 for(const invalid of [{...card[0],customerName:'fixture'},{...card[0],paymentType:'fixture'},{...card[0],status:'reserved'}]){
  assert.throws(()=>create({...args,dec12Batch:{...batch,records:batch.records.map(x=>x===card[0]?invalid:x)}}),/Invalid Dec 12/);
 }
});
