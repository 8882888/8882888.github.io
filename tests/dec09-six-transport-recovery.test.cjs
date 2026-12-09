'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
test('six additional owned transport guides retain source identity and pass editorial review',()=>{
 const originals=read('data/locality-remediation-baseline-dec09-six-transport-recovery.json'),loc=read('data/locality-source-evidence-20261127.json'),owners=read('data/sitemap-url-owners.json');
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(originals.length,6);
 for(const old of originals){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 차량탁송 | '+current.topic);
  const ref=loc[current.region];
  for(const place of [...(ref.parking||[]),...(ref.bus?[ref.bus]:[])])assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[old.route]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});
