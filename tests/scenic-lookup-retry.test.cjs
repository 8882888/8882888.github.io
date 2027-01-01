'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {lookupWithRetry}=require('../tools/scenic-lookup-retry.cjs');
const url='https://example.invalid/api';
function fixture(events){
 const requested=[],waits=[],disposed=[];
 const request={get:async(u,options)=>{requested.push([u,options]);const e=events.shift();if(e instanceof Error)throw e;return {status:()=>e,dispose:async()=>disposed.push(e)};}};
 return {request,requested,waits,disposed,delay:async(ms)=>waits.push(ms)};
}
test('socket reset retries once and reports recovery',async()=>{
 const f=fixture([new Error('apiRequestContext.get: socket hang up'),200]);
 const r=await lookupWithRetry(f.request,url,{delay:f.delay});
 assert.equal(r.response.status(),200);assert.equal(r.attempts,2);
 assert.equal(f.requested.length,2);assert.deepEqual(f.waits,[1500]);
});
test('transient gateway response is disposed before one retry',async()=>{
 const f=fixture([503,200]);const r=await lookupWithRetry(f.request,url,{delay:f.delay});
 assert.equal(r.attempts,2);assert.deepEqual(f.disposed,[503]);assert.deepEqual(f.waits,[1500]);
});
test('persistent transport failures stay failures and cannot exceed two attempts',async()=>{
 const f=fixture([new Error('socket hang up'),new Error('socket hang up'),200]);
 await assert.rejects(lookupWithRetry(f.request,url,{delay:f.delay}),/socket hang up/);
 assert.equal(f.requested.length,2);assert.deepEqual(f.waits,[1500]);
});
test('429 and hard errors are not retried and second 503 remains visible',async()=>{
 for(const status of [400,404,429]){const f=fixture([status,200]);const r=await lookupWithRetry(f.request,url,{delay:f.delay});assert.equal(r.response.status(),status);assert.equal(r.attempts,1);assert.equal(f.requested.length,1);}
 const f=fixture([new Error('invalid URL'),200]);
 await assert.rejects(lookupWithRetry(f.request,url,{delay:f.delay}),/invalid URL/);assert.equal(f.requested.length,1);
 const p=fixture([502,503,200]);const r=await lookupWithRetry(p.request,url,{delay:p.delay});assert.equal(r.response.status(),503);assert.equal(r.attempts,2);
});
test('deployment uses province sample; full scheduled and manual audits remain enabled',()=>{
 const w=fs.readFileSync(path.join(__dirname,'../.github/workflows/live-regional-scenic-photos.yml'),'utf8');
 assert.match(w,/workflow_dispatch:/);assert.match(w,/cron: '25 21 \* \* \*'/);
 assert.match(w,/SMART24_SCENIC_PROVINCES_ONLY: .*github.event_name == 'pull_request' \|\| github.event_name == 'workflow_run'/);
 assert.match(w,/run: node --test tests\/scenic-lookup-retry.test.cjs/);
 const s=fs.readFileSync(path.join(__dirname,'../tools/audit_live_regional_scenic_photos.cjs'),'utf8');
 assert.match(s,/if\(passed!==rows.length\)process.exitCode=1/);
 assert.match(s,/municipal-scenic-photos-20261128.json/);
});
