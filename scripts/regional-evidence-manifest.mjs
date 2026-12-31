// Reproduce the runtime evidence selection from repository source data, not a
// fixed page count or the production health response.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {regionsFromLegal} from './dynamic-url-inventory.mjs';
import evidence from '../lib/regional-evidence-journeys.cjs';
import publishedFeed from '../lib/published-case-feed.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export function evidenceManifest(base=root){
 const read=p=>JSON.parse(fs.readFileSync(path.join(base,p),'utf8'));
 const owners=read('data/sitemap-url-owners.json');
 const publishedCases=publishedFeed.loadPublishedCases(base);
 const regionByFullName=new Map(regionsFromLegal(base).map(r=>[r.full_name,r]));
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const journeys=evidence.createRegionalEvidenceJourneys({
  reviewedRides:read('data/public-reviewed-rides-202610.json'),
  publicationQueue:read('data/verified-ride-publication-queue.json'),
  publishedCases,regionByFullName,owners,esc,servicePath:(r,kind)=>'/'+kind+'/'+r.path+'/'
 });
 const pairs=[];
 for(const p of publishedCases){
  const html=journeys.renderReviewLinks(p.path);
  if(!html)continue;
  const links=[...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(links.length,2,p.path);
  assert.ok(links[0]!==links[1]&&links.every(x=>owners[x]),p.path);
  pairs.push({id:p.id,route:p.path,service:p.service,date:p.rideDate,departure:p.departure,destination:p.destination,fare:p.fare,fromPath:links[0],toPath:links[1]});
 }
 for(const p of evidence.plans){
  const actual=pairs.find(x=>x.id===publishedFeed.identifier(p));
  assert.ok(actual,p.departure+' → '+p.destination+' missing reviewed pair');
  assert.equal(actual.fromPath,p.fromPath);
  assert.equal(actual.toPath,p.toPath);
 }
 assert.equal(pairs.length,journeys.reviewCount);
 assert.equal(pairs.length,evidence.plans.length+journeys.autoCount);
 assert.equal(new Set(pairs.flatMap(p=>[p.fromPath,p.toPath])).size,journeys.size);
 assert.equal(journeys.size,pairs.length*2);
 return {pairs,activeRegionServicePages:journeys.size,autoCount:journeys.autoCount};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1]))console.log(JSON.stringify(evidenceManifest()));
