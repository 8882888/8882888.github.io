'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRegionalEvidenceLookup}=require('../lib/regional-evidence-lookup.cjs');
const {matchingHistoryRegion,publicPlace}=require('../lib/regional-history-evidence.js');
const root=path.join(__dirname,'..');
function oldSelection(rides,region,kind,regions,matcher){
 return rides.filter(ride=>ride.service===kind&&ride.departure&&ride.destination&&
  ride.departure!=='지역 비공개'&&ride.destination!=='지역 비공개'&&
  matcher(ride,region,regions)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))
  .filter((ride,i,all)=>all.findIndex(x=>x.date===ride.date&&x.departure===ride.departure&&x.destination===ride.destination&&x.fare===ride.fare)===i).slice(0,6);
}
test('source-order ties, privacy filters, service isolation, match-before-dedup and bounded LRU stay intact',()=>{
 const a={full_name:'A'},b={full_name:'B'},c={full_name:'C'};
 const row=(id,o={})=>({id,service:'daeri',date:'2026-11-20',departure:'서울',destination:'부산',fare:'1만원',regions:['A'],...o});
 const rows=[row('other-region',{regions:['B']}),row('first'),row('same-summary'),row('private',{departure:'지역 비공개'}),row('other-service',{service:'taksong'}),...Array.from({length:8},(_,i)=>row('different-'+i,{fare:String(i),regions:['A']}))];
 const matcher=(ride,region)=>ride.regions.includes(region.full_name);
 let calls=0;
 const lookup=createRegionalEvidenceLookup({rides:rows,regions:[a,b,c],matchingHistoryRegion:(...x)=>{calls++;return matcher(...x)},maxEntries:2});
 assert.deepEqual(lookup.get(a,'daeri').map(x=>x.id),oldSelection(rows,a,'daeri',[a,b,c],matcher).map(x=>x.id));
 assert.equal(lookup.get(a,'daeri')[0].id,'first');
 const afterCold=calls;lookup.get(a,'daeri');assert.equal(calls,afterCold,'cached request does not match again');
 assert.equal(lookup.get(b,'daeri')[0].id,'other-region');
 assert.deepEqual(lookup.get(c,'daeri'),[]);
 assert.equal(lookup.stats().entries,2);
 assert.equal(lookup.get(a,'taksong')[0].id,'other-service');
 assert.equal(lookup.stats().entries,2);
 assert.throws(()=>createRegionalEvidenceLookup({rides:rows,regions:[],matchingHistoryRegion:matcher,maxEntries:0}));
});
test('all current sitemap-owned regional service routes retain exactly the same six-row historical evidence as the previous implementation',async()=>{
 const {regionsFromLegal}=await import('../scripts/dynamic-url-inventory.mjs');
 const regions=regionsFromLegal(root),owners=require('../data/sitemap-url-owners.json');
 const raw=require('../data/ride-history.json'),canonical=require('../data/seo-history-duplicates.json').canonicalById;
 const server=fs.readFileSync(path.join(root,'server.js'),'utf8'),start=server.indexOf('function completedRidePublicPlace(raw)'),end=server.indexOf('const historicalRideById=',start);
 assert.ok(start>=0&&end>start);
 // Use the real production privacy-preserving model without executing server startup
 // or printing private source fields.
 const historical=vm.runInNewContext(server.slice(start,end)+'\nhistoricalRides;',{rides:raw,publicPlace});
 const rides=Array.from(historical).filter(x=>!canonical[x.id]||canonical[x.id]===x.id);
 let before=0,after=0,checked=0,withEvidence=0;
 const lookup=createRegionalEvidenceLookup({rides,regions,matchingHistoryRegion:(...args)=>{after++;return matchingHistoryRegion(...args)}});
 const sampleOutside=new Set();
 for(const region of regions)for(const kind of ['daeri','taksong']){
  const route='/'+kind+'/'+region.path+'/',group=region.province+'|'+region.level+'|'+kind;
  const owned=Object.hasOwn(owners,route);
  if(!owned&&sampleOutside.has(group))continue;
  if(!owned)sampleOutside.add(group);
  const baseline=oldSelection(rides,region,kind,regions,(...args)=>{before++;return matchingHistoryRegion(...args)});
  const actual=lookup.get(region,kind);
  assert.deepEqual(Array.from(actual,x=>x.id),Array.from(baseline,x=>x.id),route);
  if(actual.length)withEvidence++;
  checked++;
 }
 assert.ok(checked>=3167);assert.ok(sampleOutside.size>0);
 assert.ok(after<before,'early stop on six distinct matches should reduce exact matching work');
 assert.ok(lookup.stats().entries<=4096);
 assert.match(server,/regionalEvidenceLookup\.get\(region,kind\)/);
 console.log(JSON.stringify({checked,withEvidence,representativeUnownedGroups:sampleOutside.size,oldMatcherCalls:before,newMatcherCalls:after,matcherCallsSaved:before-after,cacheLimit:lookup.stats().maxEntries}));
});
