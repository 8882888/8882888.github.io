'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {relatedLinks,renderRelatedLinks}=require('../lib/regional-related-navigation.cjs');
const root=path.join(__dirname,'..'),data=path.join(root,'data');
const owners=require('../data/sitemap-url-owners.json');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sources=fs.readdirSync(data).filter(n=>/^naver-regional-focus-.*\.json$/.test(n)&&!n.includes('candidates'));
const rows=sources.flatMap(n=>JSON.parse(fs.readFileSync(path.join(data,n),'utf8')).priority);
test('all original region-service guides use an existing editorial destination first and preserve the old destination set without duplicates',async()=>{
 const {regionsFromLegal}=await import('../scripts/dynamic-url-inventory.mjs');
 const regions=new Map(regionsFromLegal(root).map(r=>[r.full_name,r.path]));
 const province=new Set(),service=new Set(),target=new Set();
 let duplicateRemoved=0,owned=0;
 assert.equal(rows.length,2900);
 for(const row of rows){
  const links=relatedLinks(row,row.kind),urls=links.map(([url])=>url);
  const oldBase=row.kind==='daeri'?['/service/golf/','/service/corporate/','/service/daily-driver/']:['/service/long-distance-taksong/','/business/used-car/','/service/taksong-purpose/'];
  const expected=[...oldBase,row.related];
  assert.equal(urls[0],row.related,row.keyword||row.region);
  assert.deepEqual(new Set(urls),new Set(expected));
  assert.equal(urls.length,new Set(urls).size,row.region);
  assert.ok(links[0][1].length>8&&!links[0][1].includes('관련 서비스 상세 안내'));
  assert.ok(renderRelatedLinks(row,row.kind,esc).startsWith('<a href="'+esc(row.related)+'">'));
  for(const url of urls)assert.ok(Object.hasOwn(owners,url)||url==='/special/pension-daeri/',url);
  if(urls.includes('/special/pension-daeri/'))assert.ok(fs.existsSync(path.join(root,'special/pension-daeri/index.html')),'preserve existing user navigation only');
  duplicateRemoved+=expected.length-urls.length;
  const route='/'+row.kind+'/'+regions.get(row.region)+'/';
  assert.ok(regions.has(row.region),row.region);
  owned+=Number(Object.hasOwn(owners,route));
  province.add(row.region.split(' ')[0]);service.add(row.kind);target.add(row.related);
 }
 assert.equal(province.size,17);assert.equal(service.size,2);assert.ok(target.size>=20);assert.ok(owned>=2600);
 assert.ok(duplicateRemoved>=1400);
 console.log(JSON.stringify({sourceGuides:rows.length,ownedRegionRoutes:owned,provinces:province.size,serviceDestinations:target.size,duplicateNavigationLinksRemoved:duplicateRemoved}));
});
test('unknown, cross-service and unsafe destinations cannot add a link; all regular destinations remain',()=>{
 for(const row of [{kind:'taksong',related:'/business/export-port/'},{kind:'daeri',related:'https://example.invalid/'},{kind:'daeri',related:'__proto__'}]){
  const actual=relatedLinks(row,'daeri');
  assert.equal(actual.length,3);assert.ok(!actual.some(([url])=>url===row.related));
 }
 assert.equal(relatedLinks({kind:'other',related:'/fare/'},'__proto__').length,0);
 const server=fs.readFileSync(path.join(root,'server.js'),'utf8');
 assert.match(server,/require\('\.\/lib\/regional-related-navigation\.cjs'\)\.renderRelatedLinks\(info,kind,esc\)/);
 assert.match(server,/relatedNavigation\+/);
});
