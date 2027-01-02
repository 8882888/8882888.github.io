'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seoRelease,matches}=require('../lib/national-seo-release-proof.cjs');
const root=path.resolve(__dirname,'..');
test('national SEO release proof is deterministic, rejects stale versions, and includes all province registries',()=>{
 const proof=seoRelease(root);
 assert.match(proof.revision,/^sha256-[a-f0-9]{64}$/);
 assert.equal(proof.provinces,17);
 assert.ok(proof.guideFiles>=33);
 assert.deepEqual(proof,seoRelease(root));
 assert.ok(matches(proof,proof));
 assert.equal(matches(proof,null),false);
 assert.equal(matches(proof,{...proof,files:proof.files-1}),false);
 assert.deepEqual(Object.keys(proof).sort(),['files','guideFiles','provinces','revision']);
});
test('changes to crawler diagnostics, seasonal guidance, completed rides and sitemap policy invalidate deployment proof without server change',t=>{
 const base=seoRelease(root),read=fs.readFileSync;
 for(const target of ['lib/regional-related-navigation.cjs','lib/regional-evidence-lookup.cjs','lib/locality-source-evidence.cjs','data/locality-source-evidence-20261127.json','data/locality-address-references-20261127.json','data/sitemap-owned-location-references.json','lib/owner-completed-reviews-20261129.cjs','lib/crawler-observability.js','lib/regional-html-cache.cjs','lib/year-end-long-distance-20261208.cjs','special/24-hour-service/index.html','lib/gangwon-zone-seo-20261129.cjs','data/sitemap-url-owners.json','data/verified-ride-publication-queue.json','data/owner-completed-rides-20261204.json','data/owner-completed-rides-20261205.json','data/owner-completed-rides-20261206.json','data/owner-completed-rides-20261208.json','data/owner-completed-rides-20261209.json','data/public-reviewed-rides-202610.json','data/published-ride-case-ids.json','data/legal-regions/10.json','data/naver-regional-focus-ninth-100.json']){
  const mock=t.mock.method(fs,'readFileSync',(filename,...args)=>{
   const result=read(filename,...args);
   return String(filename)===path.join(root,target)?Buffer.concat([Buffer.from(result),Buffer.from('\n')]):result;
  });
  try{const changed=seoRelease(root);assert.notEqual(changed.revision,base.revision,target);assert.equal(matches(base,changed),false,target);}
  finally{mock.mock.restore();}
 }
});

test('missing required completed review batch cannot silently produce a valid release fingerprint',t=>{
 const readdir=fs.readdirSync;
 const mock=t.mock.method(fs,'readdirSync',(dir,...args)=>{
  const items=readdir(dir,...args);
  return String(dir)===path.join(root,'data')?items.filter(n=>n!=='owner-completed-rides-20261209.json'):items;
 });
 try{assert.throws(()=>seoRelease(root),/Missing required public completed batch 20261209/);}
 finally{mock.mock.restore();}
});
