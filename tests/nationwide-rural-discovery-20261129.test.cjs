'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {create,groups}=require('../lib/nationwide-rural-discovery-20261129.cjs');
const root=path.resolve(__dirname,'..');
const full=Array.from({length:17},(_,i)=>require('../data/legal-regions/'+String(i+1).padStart(2,'0')+'.json').full_names).flat();
const regions=new Map(full.map(n=>[n,{name:n.split(' ').at(-1),full_name:n}]));
const route=(r,k)=>'/'+k+'/'+encodeURIComponent(r.full_name)+'/';
const owners=Object.fromEntries(full.flatMap(n=>['daeri','taksong'].map(k=>[route(regions.get(n),k),true])));
test('44 selected counties, 9 provinces, both services, preserve distinct legal regions',()=>{
 const guide=create({regionByFullName:regions,servicePath:route,owners,esc:String});
 assert.equal(groups.length,9);assert.equal(guide.size,44);
 const topics=new Set(),details=new Set();
 for(const [province,rows] of groups)for(const [name,topic,d,t] of rows){
  const r=regions.get(province+' '+name);assert.ok(r,name);assert.ok(!topics.has(topic));topics.add(topic);
  for(const [kind,detail] of [['daeri',d],['taksong',t]]){
   assert.ok(!details.has(detail));details.add(detail);
   assert.ok(guide.national(kind).includes(route(r,kind)));
   assert.ok(guide.section(regions.get(province),kind).includes(route(r,kind)));
   assert.ok(guide.section(r,kind).includes(detail));
  }
 }
 assert.equal(details.size,88);
 assert.equal(guide.section(regions.get('서울특별시'),'daeri'),'');
});
test('only owned URLs are linked; no promotion of unowned villages or false ride claims',()=>{
 const keep=regions.get('강원특별자치도 평창군');
 const other=regions.get('강원특별자치도 정선군');
 const restricted={[route(keep,'taksong')]:true};
 const g=create({regionByFullName:regions,servicePath:route,owners:restricted,esc:String});
 const national=g.national('taksong');
 assert.ok(national.includes(route(keep,'taksong')));
 assert.ok(!national.includes(route(other,'taksong')));
 assert.equal(g.section(other,'taksong'),'');
 assert.equal(g.section(keep,'daeri'),'');
 assert.ok(g.section(keep,'taksong').includes('즉시배차를 뜻하지 않습니다'));
 const server=fs.readFileSync(path.join(root,'server.js'),'utf8');
 assert.ok(server.includes('ruralDiscovery.national(kind)'));
 assert.ok(server.includes('ruralDiscovery.section(r,kind)'));
 assert.ok(server.includes("const sparseVillage=r.level==='리'&&!priorityMeta&&!historicalMatches.length&&!matches.length"));
});
