import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,collectSitemapPages,provinceHubPaths,legacyPageReferences,traceMigration,hosts,expectedMigrationTarget,assessMigrationChain,migrationFindingGroup} from '../scripts/audit-domain-migration-20261126.mjs';
const url='https://8882888.github.io/daeri/';
const target='https://jeongukdaeri.kr/daeri/';
test('old site duplicate 200 is an unresolved migration defect even if canonical is correct',()=>{
 assert.equal(classify({kind:'legacy',url,status:200,canonical:target}),'DUPLICATE_200_CANONICAL_ONLY');
 assert.equal(classify({kind:'legacy',url,status:200,canonical:url}),'DUPLICATE_200_WRONG_OR_MISSING_CANONICAL');
});
test('migration requires matching permanent path redirect, not temporary or homepage collapse',()=>{
 assert.equal(classify({kind:'legacy',url,status:301,location:target}),'PERMANENT_REDIRECT');
 assert.equal(classify({kind:'legacy',url,status:302,location:target}),'TEMPORARY_REDIRECT_REVIEW');
 assert.equal(classify({kind:'legacy',url,status:301,location:'https://jeongukdaeri.kr/'}),'WRONG_REDIRECT_REVIEW');
 assert.equal(classify({kind:'legacy',url,status:404}),'RETIRED_NO_CONTENT');
});
test('official canonical must remain indexable and self-referencing',()=>{
 const base={kind:'official',url:target,status:200,canonical:target,contentType:'text/html'};
 assert.equal(classify(base),'OFFICIAL_SELF_CANONICAL');
 assert.equal(classify({...base,robots:'noindex,follow'}),'OFFICIAL_INDEX_SIGNAL_REVIEW');
 assert.equal(classify({...base,blockedHeader:true}),'OFFICIAL_INDEX_SIGNAL_REVIEW');
 assert.equal(classify({...base,canonical:url}),'OFFICIAL_INDEX_SIGNAL_REVIEW');
});

test('traverses sitemap index children once without following external hosts',async()=>{
 const origin='https://jeongukdaeri.kr';
 const seen=[];
 const result=await collectSitemapPages(origin,async url=>{
  seen.push(url);
  if(url.endsWith('/sitemap.xml'))return '<sitemapindex><sitemap><loc>'+origin+'/a.xml</loc></sitemap><sitemap><loc>'+origin+'/a.xml</loc></sitemap><sitemap><loc>https://example.com/b.xml</loc></sitemap></sitemapindex>';
  return '<urlset><url><loc>'+origin+'/daeri/</loc></url><url><loc>'+origin+'/orders/private</loc></url></urlset>';
 });
 assert.equal(result.mapsVisited,2);
 assert.deepEqual(result.pages,['/daeri/']);
 assert.equal(result.issues.length,1);
 assert.deepEqual(seen,[origin+'/sitemap.xml',origin+'/a.xml']);
});

test('all 17 provinces have exactly one canonical hub per service',()=>{
 assert.equal(provinceHubPaths.length,34);
 assert.equal(new Set(provinceHubPaths).size,34);
 for(const service of ['daeri','taksong'])assert.equal(provinceHubPaths.filter(p=>p.startsWith('/'+service+'/')).length,17);
});
test('old host references in rendered HTML exclude source repositories and inert text',()=>{
 const html='<a href="https://8882888.github.io/region/">old</a><a href=//8882888.github.io/daeri/>old</a><link rel="canonical" href="https://8882888.github.io/region/"><a href="https://github.com/8882888/8882888.github.io">source</a><a data-href="https://8882888.github.io/false/" href="/daeri/">official</a><!-- <a href="https://8882888.github.io/comment/"> --><script>const s=\'<a href="https://8882888.github.io/script/">\';</script>';
 assert.deepEqual(legacyPageReferences(html),['https://8882888.github.io/daeri/','https://8882888.github.io/region/']);
});

test('old custom host and direct hosting references are detected alongside legacy Pages',()=>{
 assert.ok(hosts.some(h=>h.base==='https://smartdaeritaksong.kr'));
 assert.deepEqual(legacyPageReferences('<a href="https://smartdaeritaksong.kr/daeri/">old</a><link rel="canonical" href="https://www.smartdaeritaksong.kr/daeri/">'),['https://smartdaeritaksong.kr/daeri/','https://www.smartdaeritaksong.kr/daeri/']);
});
test('trace preserves each status and distinguishes loop, external destination and retirement',async()=>{
 const start='https://smartdaeritaksong.kr/daeri/';
 const target='https://jeongukdaeri.kr/daeri/';
 const result=await traceMigration(start,async url=>url===start?{url,status:301,location:target}:{url,status:200,canonical:target});
 assert.equal(result.result,'FINAL_200');assert.deepEqual(result.chain.map(x=>x.status),[301,200]);assert.equal(result.chain.at(-1).canonical,target);
 assert.equal((await traceMigration(start,async url=>({url,status:301,location:start}))).result,'REDIRECT_LOOP');
 assert.equal((await traceMigration(start,async url=>({url,status:301,location:'https://example.com/'}))).result,'UNEXPECTED_REDIRECT_DESTINATION');
 assert.equal((await traceMigration(start,async url=>({url,status:404}))).result,'FINAL_RETIRED_NO_CONTENT');
});

test('final canonical validation accepts the intentional driver alias and rejects temporary or incorrect transfers',()=>{
 const start='https://jeongukdaeri.kr/service/daeri/';
 const target='https://jeongukdaeri.kr/daeri/';
 assert.equal(expectedMigrationTarget(start),target);
 const trace={start,result:'FINAL_200',chain:[{url:start,status:301},{url:target,status:200,result:'OFFICIAL_SELF_CANONICAL'}]};
 assert.equal(assessMigrationChain(trace),'VERIFIED_PERMANENT_CANONICAL_TRANSFER');
 assert.equal(assessMigrationChain({...trace,chain:[{url:start,status:302},trace.chain[1]]}),'CHAIN_REQUIRES_REVIEW');
 assert.equal(assessMigrationChain({...trace,chain:[trace.chain[0],{...trace.chain[1],url:'https://jeongukdaeri.kr/'}]}),'CHAIN_REQUIRES_REVIEW');
 assert.equal(assessMigrationChain({start:'http://8882888.github.io/daeri/',result:'FINAL_RETIRED_NO_CONTENT',chain:[{status:301},{url:'https://8882888.github.io/daeri/',status:404}]}),'RETIRED_WITHOUT_TRANSFER');
 assert.equal(assessMigrationChain({start:'http://smartdaeritaksong.kr/daeri/',result:'FINAL_200',chain:[{status:301},{url:'https://smartdaeritaksong.kr/daeri/',status:200}]}),'SEPARATE_OLD_HOST_STILL_PUBLIC');
 assert.equal(classify({kind:'old-custom',url:'https://smartdaeritaksong.kr/daeri/',status:200,canonical:'https://smartdaeritaksong.kr/daeri/'}),'SEPARATE_OLD_HOST_200_REVIEW');
});

 test('migration finding groups preserve independent hosts, retired URLs and actual technical defects',()=>{
 assert.equal(migrationFindingGroup({kind:'official',status:301,result:'OFFICIAL_HTTP_ERROR'},'VERIFIED_PERMANENT_CANONICAL_TRANSFER'),'verified-transfer');
 assert.equal(migrationFindingGroup({kind:'legacy',status:404,result:'RETIRED_NO_CONTENT'}),'retired-without-transfer');
 assert.equal(migrationFindingGroup({kind:'legacy-http',status:301},'RETIRED_WITHOUT_TRANSFER'),'retired-without-transfer');
 assert.equal(migrationFindingGroup({kind:'old-custom',status:200,result:'ALIAS_SITEMAP_SERVED'}),'independent-host');
 assert.equal(migrationFindingGroup({kind:'old-custom-www',status:301},'SEPARATE_OLD_HOST_STILL_PUBLIC'),'independent-host');
 assert.equal(migrationFindingGroup({kind:'official',status:500,result:'OFFICIAL_HTTP_ERROR'}),'technical-review');
 assert.equal(migrationFindingGroup({kind:'cloudtype-direct',status:200,result:'DUPLICATE_200_CANONICAL_ONLY'}),'technical-review');
 assert.equal(migrationFindingGroup({kind:'old-custom',status:503,result:'ALIAS_HTTP_REVIEW'}),'technical-review');
 });
