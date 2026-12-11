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
