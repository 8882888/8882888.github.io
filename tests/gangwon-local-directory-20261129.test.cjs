'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create,F,C}=require('../lib/gangwon-local-directory-20261129.cjs');
const {full_names}=require('../data/legal-regions/10.json');
const regions=full_names.map(full_name=>{const name=full_name.split(' ').at(-1);return {full_name,name,level:!full_name.includes(' ')?'시도':/리$/.test(name)?'리':/읍$/.test(name)?'읍':/면$/.test(name)?'면':/구$/.test(name)?'구':/군$/.test(name)?'군':/시$/.test(name)?'시':'동'}});
const map=new Map(regions.map(r=>[r.full_name,r]));
const path=(r,k)=>'/'+k+'/'+encodeURIComponent(r.full_name)+'/';
const guide=create({regionByFullName:map,servicePath:path,esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')});
const P='강원특별자치도';
test('All legal Gangwon cities/counties, both services; no fabricated administrative districts',()=>{
 assert.equal(regions.length,1473);
 const city=regions.filter(r=>['시','군'].includes(r.level)&&r.full_name.split(' ').length===2);
 assert.equal(city.length,18);
 for(const k of ['daeri','taksong']){
  const html=guide.section(map.get(P),k);
  for(const r of city){assert.ok(html.includes(path(r,k)));const h=guide.section(r,k);for(const child of regions.filter(x=>x.full_name.split(' ').slice(0,-1).join(' ')===r.full_name))assert.ok(h.includes(path(child,k)));}
 }
});
test('26 priority townships and all their existing ri navigation plus three county guides',()=>{
 assert.equal(Object.keys(F).length,26);assert.equal(Object.keys(C).length,3);
 const prose=new Set();
 for(const [name,row] of Object.entries(F)){const r=map.get(P+' '+name);assert.ok(r,name);
  for(const k of ['daeri','taksong']){const html=guide.section(r,k),p=row[k==='taksong'?2:1];assert.ok(html.includes(p),name);assert.ok(!prose.has(p));prose.add(p);
   assert.ok(html.includes(path(r,k==='daeri'?'taksong':'daeri')));
   for(const child of regions.filter(x=>x.full_name.split(' ').slice(0,-1).join(' ')===r.full_name))assert.ok(html.includes(path(child,k)));
  }
 }
 assert.equal(prose.size,52);
 for(const [name,row] of Object.entries(C))for(const k of ['daeri','taksong'])assert.ok(guide.section(map.get(P+' '+name),k).includes(row[k==='taksong'?2:1]));
 assert.ok(guide.section(map.get(P+' 정선군 사북읍'),'taksong').includes('강원랜드'));
 assert.ok(guide.section(map.get(P+' 평창군 진부면'),'daeri').includes('오대산'));
 assert.equal(guide.section({full_name:'경기도'},'daeri'),'');
});
test('New metadata is short and limited to selected service pages',()=>{
 for(const name of ['영월군','평창군 진부면'])for(const k of ['daeri','taksong']){const m=guide.meta(map.get(P+' '+name),k);assert.ok(m.title.includes(k==='daeri'?'대리운전':'탁송'));assert.ok([...m.description].length<=80);}
 assert.ok(guide.meta(map.get(P),'taksong').title.includes('강원도탁송'));
 assert.equal(guide.meta(map.get(P+' 정선군 사북읍'),'daeri'),null);
});

test('All 1473 legal regions in both services receive connected, address-aware navigation',()=>{
 const counts={};const seen=new Set();
 for(const r of regions){
  counts[r.level]=(counts[r.level]||0)+1;
  const parent=map.get(r.full_name.split(' ').slice(0,-1).join(' '));
  const children=regions.filter(x=>x.full_name.split(' ').slice(0,-1).join(' ')===r.full_name);
  for(const k of ['daeri','taksong']){
   const html=guide.section(r,k),opposite=k==='daeri'?'taksong':'daeri';
   assert.ok(html.includes('gangwon-local-directory-20261129'),r.full_name+' '+k);
   assert.ok(html.includes(path(r,opposite)));
   assert.ok(html.includes(encodeURIComponent(r.full_name)));
   if(parent)assert.ok(html.includes(path(parent,k)));
   for(const child of children)assert.ok(html.includes(path(child,k)),child.full_name);
   assert.ok(!seen.has(html));seen.add(html);
  }
 }
 assert.equal(seen.size,2946);
 assert.deepEqual(counts,{'시도':1,'시':7,'군':11,'읍':24,'면':95,'동':179,'리':1156});
 assert.equal(guide.section({full_name:'경상남도 고성군'},'taksong'),'');
});

test('Gangwon province taksong metadata retains the exact source-backed priority context required by SEO audit',()=>{
 const focus=require('../data/priority-regions.json').pages.find(x=>x.region===P&&x.kind==='taksong');
 assert.ok(focus);
 const meta=guide.meta(map.get(P),'taksong');
 assert.ok(meta.description.includes(focus.topic));
 assert.ok(meta.description.includes(focus.detail.split(/[.!?。]/)[0].trim().slice(0,16)));
 assert.ok([...meta.description].length<=80);
});
