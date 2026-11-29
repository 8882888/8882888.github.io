'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {aliases,resolve}=require('../lib/gangwon-priority-search-20261129.cjs');
const {full_names}=require('../data/legal-regions/10.json');
const regions=new Map(full_names.map(full_name=>[full_name,{full_name}]));
const path=(r,k)=>'/'+k+'/'+r.full_name;
test('every explicit Gangwon alias resolves both services to the same real legal locality',()=>{
 for(const [a,n] of Object.entries(aliases))for(const [suffix,k] of [['탁송','taksong'],['자동차탁송','taksong'],['대리운전','daeri'],['장거리대리운전','daeri'],['심야대리','daeri'],['새벽탁송','taksong']]){
  const actual=resolve(a+suffix,regions,path);assert.ok(actual,a+suffix);assert.equal(actual.region.full_name,n);assert.equal(actual.kind,k);assert.equal(actual.url,path(regions.get(n),k));assert.equal(actual.url,actual.canonical);
 }
 for(const q of ['강원랜드','강원랜드호텔예약','춘천사북면탁송','사북면대리운전','민둥산등산','오대산종주탁송','진부역시간표','광주탁송'])assert.equal(resolve(q,regions,path),null,q);
 assert.equal(resolve('강원랜드대리운전',regions,path).region.full_name,'강원특별자치도 정선군 사북읍');
});
test('four focused township paths have a single existing feed owner; routing and card previews share resolver',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 for(const k of ['daeri','taksong'])for(const name of ['jinbu-myeon','daegwanryeong-myeon'])assert.equal(owners['/'+k+'/gangwon/pyeongchang-gun/'+name+'/'],'/sitemap-locality-evidence.xml');
 const s=fs.readFileSync(require.resolve('../server.js'),'utf8');
 assert.match(s,/const gangwon=gangwonPrioritySearch\.resolve\(query,regionByFullName,servicePath\)/);
 assert.match(s,/gangwonPrioritySearch\.resolve\(searchIntent,regionByFullName,servicePath\)\?\.url/);
 assert.ok(s.includes('displayBrand+gangwonCardContext'));
});
