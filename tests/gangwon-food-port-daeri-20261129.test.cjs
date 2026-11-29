'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {create,rows}=require('../lib/gangwon-food-port-daeri-20261129.cjs');
const {full_names}=require('../data/legal-regions/10.json');
const P='강원특별자치도';
const map=new Map(full_names.map(full_name=>[full_name,{full_name,name:full_name.split(' ').at(-1)}]));
const path=(r,k)=>'/'+k+'/'+encodeURIComponent(r.full_name)+'/';
const guide=create({regionByFullName:map,servicePath:path,esc:String});
test('18 municipality guides, 132 distinct food and port terms; daeri only',()=>{
 assert.equal(rows.length,18);assert.equal(guide.count,132);
 const hub=guide.section(map.get(P),'daeri');
 for(const [name,terms,advice] of rows){
  const r=map.get(P+' '+name);const html=guide.section(r,'daeri');
  assert.ok(hub.includes(path(r,'daeri')));assert.ok(html.includes(advice));assert.equal(guide.section(r,'taksong'),'');
  for(const term of terms){
   assert.ok(html.includes(term));
   const query=name==='고성군'&&/^(?:대진항|문암항)/.test(term)?'강원고성군'+term:term;
   for(const suffix of ['대리운전','장거리대리운전','심야대리'])assert.equal(guide.resolve(query+suffix)?.canonical,path(r,'daeri'),query+suffix);
  }
 }
});
test('exact food and coastal aliases, same canonical card and guide, no ambiguous ports or non-service searches',()=>{
 for(const [q,name] of [['춘천 닭갈비 대리운전','춘천시'],['홍천화로구이맛집대리운전','홍천군'],['속초곰치탕대리운전','속초시'],['대포항회센터대리운전','속초시'],['강원도고성군대진항회센터대리운전','고성군'],['고성군문암항횟집대리운전','고성군'],['아야진항횟집대리운전','고성군'],['봉평메밀국수대리운전','평창군']]){
  assert.equal(guide.resolve(q)?.canonical,path(map.get(P+' '+name),'daeri'),q);
 }
 for(const q of ['춘천닭갈비','홍천화로구이탁송','대진항대리운전','문암항대리운전','경남고성대진항대리운전','고성횟집대리운전','속초곰치탕맛집','설악산종주탁송'])assert.equal(guide.resolve(q),null,q);
 const server=fs.readFileSync(require.resolve('../server.js'),'utf8');
 assert.ok(server.includes('gangwonFoodPortDaeri.resolve(query)'));
 assert.ok(server.includes('gangwonFoodPortDaeri.resolve(searchIntent)?.url'));
 assert.ok(server.includes('gangwonFoodPortDaeri.section(r,kind)'));
});
