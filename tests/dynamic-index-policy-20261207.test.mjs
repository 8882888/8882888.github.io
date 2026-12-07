import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {regionsFromLegal,buildInventory} from '../scripts/dynamic-url-inventory.mjs';
const regions=regionsFromLegal(),registry=buildInventory(regions);
const byUrl=new Map(registry.items.map(x=>[x.url,x]));
test('all legal regional directories carry correct candidate policy without assuming noindex',()=>{
 assert.equal(regions.length,20562);
 for(const r of regions){
  const item=byUrl.get('/region/'+r.slug+'/');
  assert.equal(item.family,'region-directory');
  assert.equal(item.policy,r.level==='리'?'possibly-intentional-noindex':'inspect',r.full_name);
 }
 assert.equal(registry.items.filter(x=>x.family==='region-directory').length,regions.length);
});
test('representative route policy remains separate from complete route directory policy',()=>{
 for(const row of registry.items){
  if(row.family==='route-directory')assert.equal(row.policy,'intentional-noindex');
  if(row.family==='route-pair-representative')assert.equal(row.policy,'representative-only');
 }
 const source=fs.readFileSync(new URL('../scripts/audit-dynamic-off-sitemap.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("if(item.policy==='submitted-indexable')problems.push('submitted_noindex')"));
 assert.ok(source.includes('noindexRepresentativeOnly:'));
 assert.ok(source.includes("noindex_on_representative_route_check_intent"));
});
