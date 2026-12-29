'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {renderSuburbanDiningGuide,industrialDiningRegions}=require('../lib/regional-answer-v2.cjs');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const doc=fs.readFileSync(path.join(__dirname,'../service/corporate/index.html'),'utf8');
const owners=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/sitemap-url-owners.json'),'utf8'));
test('corporate industrial dining directory links 26 known unique canonical regions',()=>{
 const section=doc.match(/<section id="industrial-dining-booking-20261230"[\s\S]*?<\/section>/)?.[0]; assert.ok(section);
 const links=[...section.matchAll(/href="(\/daeri\/(?!activities\/)[^"]+)"/g)].map(m=>m[1]);
 assert.equal(links.length,26);assert.equal(new Set(links).size,26);
 assert.deepEqual(links.sort(),Object.values(industrialDiningRegions).map(x=>x[2]).sort());
 assert.ok(links.every(x=>owners[x]));assert.match(section,/tel:18114294/);
});
test('industrial region guidance links back to corporate, preserves local food guide, and leaves taksong untouched',()=>{
 for(const name of Object.keys(industrialDiningRegions)){
  const r={full_name:name,level:name.endsWith('구')?'구':name.endsWith('군')?'군':'시'};
  const h=renderSuburbanDiningGuide({r,kind:'daeri',esc});
  assert.match(h,/industrial-dining-booking-20261230/);assert.ok(h.includes(industrialDiningRegions[name][1]));
  assert.equal(renderSuburbanDiningGuide({r,kind:'taksong',esc}),'');
 }
 const h=renderSuburbanDiningGuide({r:{full_name:'경기도 김포시',level:'시'},kind:'daeri',esc});
 assert.match(h,/김포한강신도시/);
});
test('unlisted regions receive guidance only when source evidence indicates an industrial place',()=>{
 const r={full_name:'가상 지역',level:'동'};
 assert.equal(renderSuburbanDiningGuide({r,kind:'daeri',esc}),'');
 assert.match(renderSuburbanDiningGuide({r,kind:'daeri',sourceTopic:'산업단지',esc}),/industrial-dining-booking-20261230/);
});
