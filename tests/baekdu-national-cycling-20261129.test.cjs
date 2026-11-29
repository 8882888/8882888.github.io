'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const {identifier}=require('../lib/published-case-feed');
const expansion=require('../lib/keyword-card-expansion');
const booking=read('special/cycling-trail-transport/index.html'),national=read('special/national-cycling-tour/index.html'),hub=read('route-taksong/index.html'),centers=read('route-taksong/centers/index.html');
const owners=json('data/sitemap-url-owners.json'),server=read('server.js');
test('Baekdu record is real, exact, privacy safe and not claimed as cycling purpose',()=>{
 const ride=json('data/verified-ride-publication-queue.json').find(r=>identifier(r)==='b847d058b459eba7');
 assert.ok(ride&&ride.verified===true&&ride.status==='completed'&&ride.service==='taksong');
 const body=booking.match(/<section id="baekdu-cycling-priority-20261128"[\s\S]*?<\/section>/)[0];
 for(const word of [ride.date,ride.departure,ride.destination,ride.fare,String(ride.recordedDistanceKm)+'km','통행료 포함 표기','자전거 종주 목적 여부는 원자료에 명시되지 않아','/reviews/b847d058b459eba7/'])assert.ok(body.includes(word),word);
 assert.ok(!/하루 2회 보장|확정요금 10만원/.test(body));
 assert.ok(ride.conditions.includes('통행료 포함'));
});
test('Six national stage pairs use real certification center identifiers and both directions',()=>{
 const body=national.match(/<section class="panel" id="national-stage-pickup-20261129"[\s\S]*?<\/section>/)[0];
 const known=new Set(json('data/cycling-certification-centers.json').centers.map(c=>c.id));
 const pairs=[...body.matchAll(/href="\/route-taksong\/centers\/\?from=([^&]+)&amp;to=([^"]+)"/g)].map(x=>[x[1],x[2]]);
 assert.equal(pairs.length,14);
 for(let i=0;i<pairs.length;i+=2){assert.ok(pairs[i].every(x=>known.has(x)));assert.deepEqual(pairs[i],pairs[i+1].slice().reverse());}
 assert.equal((body.match(/<li>/g)||[]).length,6);
 for(const html of [hub,centers])assert.ok(html.includes('#national-stage-pickup-20261129'));
 for(const url of ['/route-taksong/','/route-taksong/centers/','/special/cycling-trail-transport/','/special/national-cycling-tour/'])assert.equal(owners[url],'/sitemap-priority.xml');
});
test('Explicit cycling search is distinct from hiking and general bicycle queries',()=>{
 const baekdu='/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',national='/special/national-cycling-tour/';
 for(const [q,url] of [['백두대간자전거길',baekdu],['백두대간자전거길종주탁송',baekdu],['상주화북추풍령탁송',baekdu],['추풍령상주화북탁송',baekdu],['국토종주자전거길',national],['국토종주부분종주탁송',national],['국토종주역코스탁송',national],['부산인천국토종주탁송',national]]){
  assert.ok(server.includes("'"+q+"':'"+url+"'"),q);
  assert.equal(expansion.resolve(q)?.url,url,q);
 }
 assert.equal(expansion.resolve('백두대간종주탁송')?.url,'/special/baekdudaegan/');
 assert.equal(expansion.resolve('자전거'),null);
});
