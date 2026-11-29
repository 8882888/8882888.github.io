import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {regionsFromLegal} from '../scripts/dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
test('All 154 exact completed eup/myeon region-service pairs have one existing sitemap owner; 77 additions are evidence-backed',()=>{
 const regions=regionsFromLegal(),byFull=new Map(regions.map(r=>[r.full_name,r]));
 const queue=read('data/verified-ride-publication-queue.json');
 const owners=read('data/sitemap-url-owners.json');
 const {paths}=read('data/owner-rural-sitemap-20261129.json');
 const exact=new Set();
 for(const x of queue.filter(x=>x.ownerExport20261129&&x.verified===true&&x.status==='completed'&&['daeri','taksong'].includes(x.service))){
  for(const endpoint of [x.departure,x.destination]){
   const r=byFull.get(endpoint);
   assert.ok(r);
   if(['읍','면'].includes(r.level))exact.add('/'+x.service+'/'+r.path+'/');
  }
 }
 assert.equal(exact.size,154);
 assert.equal(paths.length,77);assert.equal(new Set(paths).size,77);
 for(const p of paths){assert.ok(exact.has(p),p);assert.equal(owners[p],'/sitemap-locality-evidence.xml');}
 for(const p of exact)assert.ok(owners[p],p);
 assert.equal(paths.filter(p=>p.startsWith('/daeri/')).length,36);
 assert.equal(paths.filter(p=>p.startsWith('/taksong/')).length,41);
 console.log('OWNER_RURAL_SITEMAP '+JSON.stringify({exact:exact.size,added:paths.length,daeri:36,taksong:41}));
});
