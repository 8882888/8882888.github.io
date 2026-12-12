'use strict';
// Tests a read-only locality-masked nationwide repetition report.
// It is neither an indexing score nor an automatic rewrite queue.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const reportPath = path.join(root,'ai-index-template-reuse.json');

test('all 2900 source guides and all 17 legal provinces enter masked template audit',()=>{
  assert.ok(fs.existsSync(reportPath),'Run the template audit before this test');
  const d=JSON.parse(fs.readFileSync(reportPath,'utf8'));
  assert.equal(d.sourceFiles,33);
  assert.equal(d.totalRecords,2900);
  assert.equal(d.totalParagraphs,5800);
  assert.equal(d.officialProvinces,17);
  assert.equal(d.missingProvinceCount,0);
  assert.equal(d.provinceBreakdown.length,17);
  assert.equal(d.provinceBreakdown.reduce((n,x)=>n+x.total,0),2900);
  assert.ok(d.affectedDistinctGuideCount >=0 && d.affectedDistinctGuideCount <=2900);
  assert.ok(d.repeatedParagraphInstances >= d.affectedDistinctGuideCount);
  assert.ok(Number.isInteger(d.repeatedTemplateGroups)&&d.repeatedTemplateGroups>=0);
  assert.equal(d.repeatedTemplateGroups===0,d.affectedDistinctGuideCount===0);
  if(d.repeatedTemplateGroups===0){assert.equal(d.repeatedParagraphInstances,0);assert.deepEqual(d.affectedByField,{pickup:0,handover:0});}
  for (const province of d.provinceBreakdown) {
    assert.ok(province.total>=province.affected);
    assert.ok(province.total>0);
  }
  for (const field of ['pickup','handover']){
    assert.ok(d.affectedByField[field]>=0);
    assert.ok(d.affectedByField[field]<=2900);
  }
  assert.equal(d.naverIndexed,null);
  assert.equal(d.naverImpressions,null);
  assert.equal(d.naverClicks,null);
  assert.equal(d.naverCtr,null);
  assert.equal(d.nationalRepeatReviewQueueCount,d.affectedDistinctGuideCount);
  const queue=fs.readFileSync(path.join(root,'ai-index-template-reuse-queue.csv'),'utf8').trimEnd().split('\n');
  assert.equal(queue.length,d.affectedDistinctGuideCount+1,'Complete queue must not be truncated to top 100');
  assert.equal(queue[0],'province,kind,region,id,source,position,maxGroupSize,groupCount,fields,groupHashes');

});
test('groups identify distinct localities while preserving diagnostic-only source scope',()=>{
  const d=JSON.parse(fs.readFileSync(reportPath,'utf8'));
  assert.equal(d.topGroups.length,Math.min(100,d.repeatedTemplateGroups));
  for (const g of d.topGroups) {
    assert.ok(['daeri','taksong'].includes(g.kind));
    assert.ok(['pickup','handover'].includes(g.field));
    assert.ok(g.count>=2 && g.distinctRegions>=2);
    assert.ok(g.provinceCount>=1 && g.provinceCount<=17);
    assert.match(g.hash,/^[a-f0-9]{16}$/);
    assert.ok(g.examples.length>=1 && g.examples.length<=6);
    assert.ok(g.examples.every(x=>x.source.startsWith('data/naver-regional-focus-')));
    assert.ok(!('naverIndexed' in g),'Never attribute search-index status to a template');
  }
  assert.match(d.method,/masking/);
  assert.match(d.note,/never modified/);
});

test('actual audit still detects injected locality-only duplicates in an isolated synthetic inventory',()=>{
 const os=require('node:os'),{execFileSync}=require('node:child_process');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'template-audit-fixture-'));
 try{
  const data=path.join(temp,'data'),legal=path.join(data,'legal-regions');
  fs.mkdirSync(legal,{recursive:true});
  const legalDir=path.join(root,'data','legal-regions');
  const names=fs.readdirSync(legalDir).filter(f=>/^\d{2}\.json$/.test(f)).sort();
  const provinces=names.map(f=>JSON.parse(fs.readFileSync(path.join(legalDir,f),'utf8')).full_names[0]);
  assert.equal(provinces.length,17);
  names.forEach((f,i)=>fs.writeFileSync(path.join(legal,f),JSON.stringify({full_names:[provinces[i]]})));
  const files=Array.from({length:33},()=>[]);
  for(let i=0;i<2900;i++){
   const region=provinces[i%17]+' 가상구 가상'+i+'동';
   const row={id:i+1,kind:i<2?'taksong':i%2?'daeri':'taksong',region,keyword:'fixture-'+i,
    pickup:region+' 실제 차량 출발 위치를 확인하는 합성 테스트 전용 안내입니다. '+(i<2?'동일한 예약 조건을 일부러 반복하여 검사합니다.':'고유 식별문장 '+i),
    handover:region+' 도착 담당자와 합성 테스트 전용 인계 시간을 협의합니다. 고유번호 '+i};
   files[i%33].push(row);
  }
  files.forEach((priority,i)=>fs.writeFileSync(path.join(data,'naver-regional-focus-fixture-'+i+'.json'),JSON.stringify({priority})));
  execFileSync(process.execPath,[path.join(root,'scripts','audit-national-template-reuse-20261121.mjs')],{cwd:temp,stdio:'pipe',timeout:30000});
  const d=JSON.parse(fs.readFileSync(path.join(temp,'ai-index-template-reuse.json'),'utf8'));
  assert.equal(d.totalRecords,2900);assert.equal(d.repeatedTemplateGroups,1);
  assert.equal(d.affectedDistinctGuideCount,2);
  assert.deepEqual(d.affectedByField,{pickup:2,handover:0});
  assert.equal(d.topGroups[0].distinctRegions,2);
  assert.equal(d.naverIndexed,null);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
