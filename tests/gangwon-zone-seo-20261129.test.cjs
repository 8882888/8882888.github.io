'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create,groups}=require('../lib/gangwon-zone-seo-20261129.cjs');
const {full_names}=require('../data/legal-regions/10.json');
const P='강원특별자치도';
const regions=new Map(full_names.map(full_name=>[full_name,{full_name,name:full_name.split(' ').at(-1)}]));
const path=(r,k)=>'/'+k+'/'+encodeURIComponent(r.full_name)+'/';
const guide=create({regionByFullName:regions,servicePath:path,esc:String});
test('18 municipalities split into 12 inland and 6 coastal without duplicates',()=>{
 const names=groups.flatMap(g=>g[2]);
 assert.equal(names.length,18);assert.equal(new Set(names).size,18);
 assert.equal(groups.filter(g=>g[0].startsWith('yeongdong')).flatMap(g=>g[2]).length,6);
 for(const k of ['daeri','taksong']){
  const hub=guide.section(regions.get(P),k);
  for(const [id,label,items] of groups){
   assert.ok(hub.includes('id="'+id+'"'));
   for(const n of items){
    const r=regions.get(P+' '+n);assert.ok(r,n);
    assert.ok(hub.includes(path(r,k)));
    const local=guide.section(r,k);
    assert.ok(local.includes(label));
    assert.ok(local.includes(path(regions.get(P),k)+'#gangwon-'+(id.startsWith('yeongseo')?'yeongseo':'yeongdong')));
   }
  }
  assert.ok(guide.section(regions.get(P+' 평창군'),k).includes(path(regions.get(P+' 강릉시'),k)));
  assert.ok(guide.section(regions.get(P+' 강릉시'),k).includes(path(regions.get(P+' 평창군'),k)));
 }
});
test('explicit Gangwon zone aliases use existing canonical paths and valid anchors only',()=>{
 for(const [word,id] of [['영서','yeongseo'],['영동','yeongdong']])for(const [suffix,k] of [['탁송','taksong'],['장거리대리운전','daeri'],['새벽대리','daeri'],['자동차탁송','taksong']]){
  const x=guide.resolve('강원도 '+word+'지역 '+suffix);
  assert.equal(x.canonical,path(regions.get(P),k));assert.equal(x.url,x.canonical+'#gangwon-'+id);
  assert.ok(guide.section(regions.get(P),k).includes('id="gangwon-'+id+'"'));
 }
 for(const q of ['충북영동탁송','영동군대리운전','강원도영동','강원도영서맛집','설악산종주탁송'])assert.equal(guide.resolve(q),null,q);
});
