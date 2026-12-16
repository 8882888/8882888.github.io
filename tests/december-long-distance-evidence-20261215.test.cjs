'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
for(const [kind,min,count,batches] of [['daeri',100,2,['20261208','20261213']],['taksong',300,3,['20261208','20261210','20261213']]]){
 test(kind+' December evidence matches source records and directional quote links',()=>{
  const expected=batches.flatMap(d=>JSON.parse(read('data/owner-completed-rides-'+d+'.json')).records).filter(r=>r.service===kind&&r.status==='completed'&&r.verified===true&&r.recordedDistanceKm>=min);
  assert.equal(expected.length,count);
  const html=read('service/long-distance-'+kind+'/index.html');
  const start=html.indexOf('<section id="long-'+kind+'-december-completed-20261215"');
  assert.ok(start>=0);
  assert.ok(start>html.indexOf('id="long-distance-direct-quote-20261207"')&&start<html.indexOf('id="long-distance-evidence-149"'));
  const section=html.slice(start,html.indexOf('</section>',start));
  const cards=[...section.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
  assert.equal(cards.length,count);
  assert.ok(section.includes('현재 확정요금이 아닙니다'));
  assert.ok(section.includes('반대 방향은 예상요금 조회이며 완료 사례가 아닙니다'));
  for(const r of expected){
   const matches=cards.filter(c=>c.includes(r.departure+' → '+r.destination));
   assert.equal(matches.length,1);
   const card=matches[0];
   assert.ok(card.includes('<time datetime="'+r.date+'">'+r.date+'</time>'));
   assert.ok(card.includes('기록거리 '+r.recordedDistanceKm+'km'));
   assert.ok(card.includes('당시 요금 <strong>'+r.fare+'</strong>'));
   const links=[...card.matchAll(/href="(\/fare\/\?[^"]+)"/g)].map(m=>new URL(m[1].replace(/&amp;/g,'&'),'https://jeongukdaeri.kr'));
   assert.equal(links.length,2);
   for(const [i,from,to] of [[0,r.departure,r.destination],[1,r.destination,r.departure]]){
    assert.equal(links[i].searchParams.get('service'),kind);
    assert.equal(links[i].searchParams.get('from'),from);
    assert.equal(links[i].searchParams.get('to'),to);
    assert.equal(links[i].searchParams.has('auto'),false);
   }
   assert.ok(card.includes('href="tel:18114294"'));
   assert.ok(!/01[016789][- ]?\d{3,4}[- ]?\d{4}/.test(card));
  }
  assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr/service/long-distance-'+kind+'/"'));
  console.log('DECEMBER_LONG_DISTANCE_EVIDENCE '+JSON.stringify({kind,cases:count,quoteLinks:count*2,phoneLinks:count}));
 });
}
