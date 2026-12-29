'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {renderSuburbanDiningDirectory}=require('../lib/regional-answer-v2.cjs');
const golf=fs.readFileSync(path.join(__dirname,'../service/golf/index.html'),'utf8');
const source=golf.match(/<section id="golf-dining-regional-directory"[\s\S]*?<\/section>/)[0];
const regions=[...source.matchAll(/<a data-region="([^"]+)" href="([^"]+)">/g)].map(m=>({full_name:m[1],href:m[2]}));
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const servicePath=(r,kind)=>{assert.equal(kind,'daeri');return r.href;};
test('restaurant directory reuses all 38 golf dining region URLs exactly once',()=>{
 const h=renderSuburbanDiningDirectory({regions,servicePath,esc});
 const links=[...h.matchAll(/href="(\/daeri\/[^"]+)"/g)].map(m=>m[1]);
 assert.equal(links.length,38);assert.equal(new Set(links).size,38);
 assert.deepEqual(links.sort(),regions.map(r=>r.href).sort());
 assert.equal((h.match(/<details>/g)||[]).length,6);
 assert.match(h,/tel:18114294/);assert.match(h,/\/service\/golf\/#golf-dining-regional-directory/);
});
test('unresolved or malformed region paths do not produce links',()=>{
 assert.equal(renderSuburbanDiningDirectory({regions:[],servicePath,esc}),'');
 assert.equal(renderSuburbanDiningDirectory({regions:[{full_name:regions[0].full_name,href:'/daeri/undefined?bad'}],servicePath,esc}),'');
});
test('only the dedicated restaurant driver page receives the new directory',()=>{
 const k=fs.readFileSync(path.join(__dirname,'../lib/keyword-engine.js'),'utf8');
 assert.match(k,/topic==='맛집'&&requestedKind==='daeri'\?diningDirectory:''/);
});
