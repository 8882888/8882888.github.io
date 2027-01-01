'use strict';
const assert=require('node:assert/strict');
const {changedPaths,priorityPaths,blogHashtagPaths,sitemapWindow,batchUrls,notificationRequest,manualEvidenceUrls}=require('../scripts/indexnow-notify');
assert(sitemapWindow.focusCount>=2900,'All curated locality SEO guides must be included in priority sitemap size guard');
assert.equal(sitemapWindow.maximumCount,sitemapWindow.focusCount+500,'IndexNow ceiling must scale with the guide count');
assert(sitemapWindow.minimumCount<=sitemapWindow.focusCount,'Curated priority entries must fit within the overall regional focus');
assert.equal(sitemapWindow.sparseVillageAllowance,140,'140 low-evidence villages are explicitly excluded from indexing targets');
assert.equal(sitemapWindow.minimumCount,sitemapWindow.requiredPaths.length,'Priority sitemap minimum is the unique known published entry URL count, not the 2,900 keyword focus count');
assert(sitemapWindow.minimumCount>=50,'All source-reviewed and service entry pages remain required for IndexNow readiness');
assert(2865>=sitemapWindow.minimumCount&&2865<=sitemapWindow.maximumCount,'a larger regional sitemap remains permitted');
assert.equal(priorityPaths.length,10);
assert.equal(new Set(priorityPaths).size,10);
assert.equal(blogHashtagPaths.length,30);
assert.equal(new Set(blogHashtagPaths).size,30);
assert.equal(changedPaths(['README.md']).length,0,'docs-only commits must not repeat 115 IndexNow URLs');
assert.deepEqual(changedPaths(['scripts/indexnow-notify.js','.github/workflows/indexnow-notify.yml']),[],'notifier-only changes have no published page changes');
const liveMap=new Map([
 ['daeri|강원특별자치도 원주시','/daeri/gangwon/wonju-si/'],
 ['taksong|강원특별자치도 원주시','/taksong/gangwon/wonju-si/'],
 ['daeri|경상남도 진주시','/daeri/gyeongnam/jinju-si/']
]);
const pfile='data/priority-regions.json';
const previous={pages:[
 {kind:'daeri',region:'강원특별자치도 원주시',topic:'원주 대리',detail:'수정 전'},
 {kind:'taksong',region:'강원특별자치도 원주시',topic:'원주 탁송',detail:'유지'},
 {kind:'daeri',region:'경상남도 진주시',topic:'진주 대리',detail:'기존'}
]};
const current={pages:[
 {...previous.pages[0],detail:'원주만 수정'},
 previous.pages[1],
 {...previous.pages[2],detail:'진주만 수정'}
]};
const options={previousDocuments:{[pfile]:previous},currentDocuments:{[pfile]:current},priorityHrefMap:liveMap};
assert.deepEqual(changedPaths([pfile],'',options),
 ['/daeri/gangwon/wonju-si/','/daeri/gyeongnam/jinju-si/'],
 'notify only two genuinely modified records, not the unrelated static region-journey list');
assert.notDeepEqual(changedPaths([pfile],'',options),priorityPaths,'old unrelated ten-URL fallback must never return');
assert.throws(()=>changedPaths([pfile],'',{...options,priorityHrefMap:null}),/Live published priority URL lookup is required/);
assert.deepEqual(changedPaths([pfile],'',{...options,currentDocuments:{[pfile]:previous}}),[],
 'reformatted but unchanged priority data must not resubmit URLs');

const journey='data/region-journey-links.json';
assert.deepEqual(changedPaths([journey],'',{
 previousDocuments:{[journey]:{pages:[{path:'/taksong/busan/',summary:'old'},{path:'/taksong/daegu/',summary:'same'}]}},
 currentDocuments:{[journey]:{pages:[{path:'/taksong/busan/',summary:'new'},{path:'/taksong/daegu/',summary:'same'}]}}
}),['/taksong/busan/'],'only updated journey guides may be submitted');

const sourceLinks='data/priority-blog-links.json';
assert.deepEqual(changedPaths([sourceLinks],'',{
 previousDocuments:{[sourceLinks]:{pages:[{kind:'daeri',region:'강원특별자치도 원주시',ids:['100']}]}},
 currentDocuments:{[sourceLinks]:{pages:[{kind:'daeri',region:'강원특별자치도 원주시',ids:['101']}]}},
 priorityHrefMap:liveMap
}),['/daeri/gangwon/wonju-si/'],'only changed region blog evidence pages may be notified');
const elevenBefore={pages:Array.from({length:11},(_,i)=>({kind:'daeri',region:'가상시'+i,detail:'old'}))};
const elevenAfter={pages:elevenBefore.pages.map(x=>({...x,detail:'new'}))};
const elevenMap=new Map(elevenAfter.pages.map((x,i)=>['daeri|'+x.region,'/daeri/region-'+i+'/']));
assert.throws(()=>changedPaths([pfile],'',{
 previousDocuments:{[pfile]:elevenBefore},currentDocuments:{[pfile]:elevenAfter},priorityHrefMap:elevenMap
}),/More than ten genuine changed URLs/,'never silently truncate a bulk source update');
assert.deepEqual(changedPaths(['server.js']),[],'infrastructure-only changes do not announce old unrelated URLs');
assert.deepEqual(changedPaths(['lib/regional-history-evidence.js']),[],'renderer-only change does not announce old URLs');
const saved='7a16f0c7b1ea3380';
assert.deepEqual(changedPaths(['reviews/verified/'+saved+'/index.html','data/published-ride-case-ids.json']),
 ['/reviews/verified/'+saved+'/'],'new confirmed case gets exactly one canonical notification');
assert.deepEqual(changedPaths(['data/published-ride-case-ids.json']),[],
 'manifest without a saved document must not trigger a false publication');
const twentyNineCaseFiles=Array.from({length:29},(_,i)=>'reviews/verified/'+String(i+1).padStart(16,'0')+'/index.html');
const twentyNineCasePaths=changedPaths(twentyNineCaseFiles);
assert.equal(twentyNineCasePaths.length,29,'all 29 updated published case pages remain selected');
const caseBatches=batchUrls(twentyNineCasePaths);
assert.deepEqual(caseBatches.map(batch=>batch.length),[10,10,9],'29 verified pages are split into three requests of at most ten');
assert.deepEqual(caseBatches.flat(),twentyNineCasePaths,'batching never truncates or reorders a changed canonical URL');
assert.throws(()=>batchUrls(twentyNineCasePaths,11),/between one and ten/,'each IndexNow POST is limited to ten URLs');
assert.throws(()=>changedPaths(Array.from({length:31},(_,i)=>'reviews/verified/'+String(i+1).padStart(16,'0')+'/index.html')),
 /More than thirty/,'larger publication sets must be deliberately split into separate revisions');

const blogFile='data/blog-hashtags-priority.json';
assert.deepEqual(changedPaths([blogFile,'server.js'],'',{
 previousDocuments:{[blogFile]:{articles:[{slug:'busan',tags:['#before']},{slug:'daegu',tags:['#keep']}]}},
 currentDocuments:{[blogFile]:{articles:[{slug:'busan',tags:['#after']},{slug:'daegu',tags:['#keep']}]}}
}),['/blog/daeri-regions/busan/'],'changed hashtag source only notifies its changed original article URL');
for(const url of blogHashtagPaths)assert.deepEqual(changedPaths([url.slice(1)+'index.html']),[url],'one updated article maps to one submitted URL');
assert.deepEqual(changedPaths(['index.html']),['/']);
const serviceOwners=require('../data/sitemap-url-owners.json');
for(const route of ['/service/corporate/','/service/taksong/']){
 assert.equal(serviceOwners[route],'/sitemap-priority.xml','exact changed core service must have the curated sitemap owner');
 assert.deepEqual(changedPaths([route.slice(1)+'index.html']),[route],'notify only the changed core service');
}
assert.deepEqual(changedPaths(['service/corporate/index.html','service/taksong/index.html','tests/corporate-local-discovery-20261130.test.cjs']),['/service/corporate/','/service/taksong/'],'two genuinely updated service documents, not their unchanged regional link targets');
assert.deepEqual(changedPaths(['service/corporate/README.md']),[],'service documentation alone does not announce a public change');
assert.equal(serviceOwners['/service/long-distance-taksong/'],'/sitemap-priority.xml');
assert.deepEqual(changedPaths(['service/long-distance-daeri/index.html','service/long-distance-taksong/index.html']),['/service/long-distance-daeri/','/service/long-distance-taksong/'],'notify only the two updated long-distance service documents');
const seoFile='data/seo-pages.json';
const oldSeo={pages:[{path:'/',title:'home'},{path:'/taksong/',title:'old taksong'},{path:'/daeri/',title:'daeri'},{path:'/region/',title:'region'}]};
const newSeo={pages:[{path:'/',title:'home'},{path:'/taksong/',title:'new taksong'},{path:'/daeri/',title:'daeri'},{path:'/region/',title:'region'}]};
const seoOptions={previousDocuments:{[seoFile]:oldSeo},currentDocuments:{[seoFile]:newSeo}};
assert.deepEqual(changedPaths([seoFile],'',seoOptions),['/taksong/'],'only the SEO landing page whose metadata changed may be submitted');
assert.deepEqual(changedPaths([seoFile],'',{previousDocuments:{[seoFile]:newSeo},currentDocuments:{[seoFile]:newSeo}}),[],'unchanged SEO pages must not be resubmitted');
assert.deepEqual(changedPaths(['blog/posts.json']),['/blog/','/blog/archive/']);
assert.deepEqual(changedPaths(['data/ride-history.json']),['/reviews/history/','/reviews/taksong/']);
assert.deepEqual(changedPaths(['server.js','index.html',seoFile],'',seoOptions),['/','/taksong/'],'an HTML change and one SEO rule change notify only their two canonical pages');
assert.deepEqual(changedPaths([], '/taksong/busan/,/taksong/daegu/'),['/taksong/busan/','/taksong/daegu/']);
assert.throws(()=>changedPaths([], 'https://other.example/taksong/busan/'),/Foreign host/);
assert.throws(()=>changedPaths([], '/taksong/busan/?campaign=1'),/Noncanonical manual URL/);
assert.throws(()=>changedPaths([],Array(11).fill('/taksong/busan/').join(',')),/Only ten/);

// Curated source guides update the HTML of their existing locality/service
// routes. Only already-reviewed priority sitemap pages qualify, never every
// synonym or source-only village keyword from the 2,900 editorial candidates.
const fs=require('node:fs'),path=require('node:path');
const editedCurated={
 'data/naver-regional-focus-sixth-100.json':['세종시탁송','세종법인대리운전'],
 'data/naver-regional-focus-next-50.json':['원주탁송','진주탁송'],
 'data/naver-regional-focus-third-50.json':['원주일일기사'],
 'data/naver-regional-focus-fourth-50.json':['나주탁송','김천탁송'],
 'data/naver-regional-focus-fifth-daeri-50.json':['나주법인카드대리운전'],
 'data/naver-regional-focus-fifteenth-daeri-100.json':['세종반곡동대리업체','세종집현동대리운전업체'],
 'data/naver-regional-focus-fifteenth-taksong-100.json':['세종반곡동장거리탁송','세종집현동차량탁송'],
 'data/naver-regional-focus-thirteenth-daeri-100.json':['나주빛가람동법인대리운전','진주하대동대리운전'],
 'data/naver-regional-focus-thirteenth-taksong-100.json':['나주빛가람동자동차탁송','진주하대동차량탁송']
};
const verifiedCuratedUrls=new Map([
 ['taksong|세종특별자치시','/taksong/sejong/'],
 ['daeri|세종특별자치시','/daeri/sejong/'],
 ['taksong|강원특별자치도 원주시','/taksong/gangwon/wonju-si/'],
 ['daeri|강원특별자치도 원주시','/daeri/gangwon/wonju-si/'],
 ['taksong|경상남도 진주시','/taksong/gyeongnam/jinju-si/'],
 ['taksong|전라남도 나주시','/taksong/jeonnam/naju-si/'],
 ['daeri|전라남도 나주시','/daeri/jeonnam/naju-si/'],
 ['taksong|경상북도 김천시','/taksong/gyeongbuk/gimcheon-si/']
]);
const curatedOld={},curatedNew={};
let nModifiedRows=0;
for(const [filename,keywords] of Object.entries(editedCurated)){
 const now=JSON.parse(fs.readFileSync(path.join(__dirname,'..',filename),'utf8'));
 const before={...now,priority:now.priority.map(row=>{
  if(!keywords.includes(row.keyword))return row;
  nModifiedRows++;
  return {...row,pickup:'Previous unedited source guide text'};
 })};
 curatedOld[filename]=before;curatedNew[filename]=now;
}
assert.equal(nModifiedRows,16,'Read 16 actually published source guide entries');
const curatedOptions={previousDocuments:curatedOld,currentDocuments:curatedNew,priorityHrefMap:verifiedCuratedUrls};
const publishedChangedUrls=changedPaths(Object.keys(editedCurated),'',curatedOptions);
assert.equal(publishedChangedUrls.length,8,'16 editorial records modify only eight previously reviewed canonical priority pages');
assert.deepEqual(publishedChangedUrls.slice().sort(),[...verifiedCuratedUrls.values()].sort(),
 'Do not submit unreviewed individual neighborhood/keyword permutations');
assert.deepEqual(changedPaths(Object.keys(editedCurated),'',{...curatedOptions,previousDocuments:curatedNew}),[],
 'A formatting-only curated source change cannot resubmit an unchanged page');
assert.throws(()=>changedPaths(Object.keys(editedCurated),'',{...curatedOptions,priorityHrefMap:null}),
 /Live published priority URL lookup is required/,
 'Never map an editorial data file to a guessed canonical URL');
assert.deepEqual(changedPaths(['data/naver-regional-focus-twenty-first-candidates.json']),[],
 'Draft candidate sources are not published IndexNow URL changes');
const twelveSource='data/naver-regional-focus-test-12.json';
const twelveOld={priority:Array.from({length:12},(_,i)=>({region:'가상지역'+i,kind:'taksong',pickup:'old'+i}))};
const twelveNew={priority:twelveOld.priority.map((x,i)=>({...x,pickup:'new'+i}))};
const twelveApproved=new Map(twelveNew.priority.map((x,i)=>[x.kind+'|'+x.region,'/taksong/approved-'+i+'/']));
assert.throws(()=>changedPaths([twelveSource],'',{
 previousDocuments:{[twelveSource]:twelveOld},currentDocuments:{[twelveSource]:twelveNew},
 priorityHrefMap:twelveApproved
}),/More than ten genuine changed URLs/,
 'Never silently truncate a genuine 11+ page change or send an unchecked batch');

console.log('PASS: verified saved-case IndexNow selection is one URL per changed document; code-only commits skip');

const notifyWorkflow=fs.readFileSync(path.join(__dirname,'../.github/workflows/indexnow-notify.yml'),'utf8');
assert.match(notifyWorkflow,/fetch-depth: 0/);
assert(notifyWorkflow.includes('INDEXNOW_DEPLOY_SHA: ${{ github.event.workflow_run.head_sha }}'));
assert.doesNotMatch(notifyWorkflow,/ref: ${{ github.event.workflow_run.head_sha/);

// One URL uses the documented Naver GET shape with default root key location.
const one=notificationRequest(['https://jeongukdaeri.kr/']);
assert.equal(one.options.method,'GET');
assert.equal(new URL(one.url).origin,'https://searchadvisor.naver.com');
assert.equal(new URL(one.url).searchParams.get('url'),'https://jeongukdaeri.kr/');
assert.match(new URL(one.url).searchParams.get('key'),/^[a-z0-9]{8,128}$/i);
assert.equal(new URL(one.url).searchParams.has('keyLocation'),false);
assert.equal(one.options.body,undefined);
const korean='https://jeongukdaeri.kr/'+encodeURIComponent('설악산탁송')+'/';
assert.equal(new URL(notificationRequest([korean]).url).searchParams.get('url'),korean);
const multi=notificationRequest(['https://jeongukdaeri.kr/','https://jeongukdaeri.kr/daeri/']);
assert.equal(multi.options.method,'POST');
const shared=notificationRequest(['https://jeongukdaeri.kr/','https://jeongukdaeri.kr/daeri/'],'global');
assert.equal(new URL(shared.url).origin,'https://api.indexnow.org');
assert.equal(shared.options.method,'POST');
assert.equal(shared.options.body,multi.options.body);
assert.throws(()=>notificationRequest(['https://jeongukdaeri.kr/'],'other'),/Invalid IndexNow endpoint/);
assert.equal(new URL(notificationRequest(['https://jeongukdaeri.kr/'],'global').url).origin,'https://api.indexnow.org');
assert.equal(JSON.parse(multi.options.body).host,'jeongukdaeri.kr');
assert.deepEqual(JSON.parse(multi.options.body).urlList,['https://jeongukdaeri.kr/','https://jeongukdaeri.kr/daeri/']);
for(const bad of ['http://jeongukdaeri.kr/','https://www.jeongukdaeri.kr/','https://other.example/','https://jeongukdaeri.kr/?q=1'])assert.throws(()=>notificationRequest([bad]),/Invalid official canonical URL/);

const ownerFile='data/sitemap-url-owners.json';
const oldOwners={'/daeri/seoul/':'/sitemap-priority.xml','/taksong/busan/':'/sitemap-taksong.xml','/daeri/daegu/':'/sitemap-priority.xml'};
const newOwners={'/daeri/seoul/':'/sitemap-priority.xml','/taksong/busan/':'/sitemap-priority.xml','/daeri/gwangju/seo-gu/chipyeong-dong/':'/sitemap-priority.xml','/taksong/jeonbuk/iksan-si/busong-dong/':'/sitemap-priority.xml','/daeri/ulsan/':'/sitemap-daeri.xml','/daeri/seoul/fare/':'/sitemap-priority.xml','/blog/example/':'/sitemap-priority.xml'};
const ownerOptions=(before,after)=>({previousDocuments:{[ownerFile]:before},currentDocuments:{[ownerFile]:after}});
assert.deepEqual(changedPaths([ownerFile],'',ownerOptions(oldOwners,newOwners)),['/daeri/gwangju/seo-gu/chipyeong-dong/','/taksong/jeonbuk/iksan-si/busong-dong/'],'only newly advertised priority locality pages, not transfers, deletions or other routes');
assert.deepEqual(changedPaths([ownerFile],'',ownerOptions(newOwners,newOwners)),[],'unchanged registry cannot re-notify');
const sixtySeven=Object.fromEntries(Array.from({length:67},(_,i)=>['/daeri/seoul/focus-'+i+'/', '/sitemap-priority.xml']));
assert.deepEqual(batchUrls(changedPaths([ownerFile],'',ownerOptions({},sixtySeven))).map(x=>x.length),[10,10,10,10,10,10,7]);
assert.throws(()=>changedPaths([ownerFile],'',ownerOptions({},Object.fromEntries(Array.from({length:101},(_,i)=>['/daeri/seoul/focus-'+i+'/', '/sitemap-priority.xml'])))),/More than 100/);
console.log('PASS: newly registered priority locality URLs are selected exactly once per deployment delta');

// Modified core service HTML pages must trigger exactly their own canonical URL.
const daily='/service/daily-driver/',long='/service/long-distance-daeri/',night='/special/24-hour-service/';
for(const route of [daily,long,night])assert.deepEqual(changedPaths([route.slice(1)+'index.html']),[route]);
assert.deepEqual(changedPaths([daily.slice(1)+'index.html','server.js','lib/nationwide-locality-explorer.js']),[daily]);
assert.deepEqual(changedPaths([long.slice(1)+'index.html',seoFile],'',{
 previousDocuments:{[seoFile]:{pages:[{path:long,title:'old'}]}},
 currentDocuments:{[seoFile]:{pages:[{path:long,title:'new'}]}}
}),[long],'static and metadata changes for the same canonical deduplicate');
assert.deepEqual(changedPaths([daily.slice(1)+'index.html',night.slice(1)+'index.html']),[daily,night]);
assert.deepEqual(changedPaths(['special/unreviewed-keyword/index.html']),[]);
const owners=JSON.parse(fs.readFileSync(path.join(__dirname,'..',ownerFile),'utf8'));
assert.equal(owners[daily],'/sitemap-priority.xml');assert.equal(owners[long],'/sitemap-priority.xml');assert.equal(owners[night],'/sitemap.xml');
assert(sitemapWindow.requiredPaths.includes(daily)&&sitemapWindow.requiredPaths.includes(long));
const notifier=fs.readFileSync(path.join(__dirname,'../scripts/indexnow-notify.js'),'utf8');
assert(notifier.includes("mainResponse=await get('/sitemap.xml')"));
assert(notifier.includes('normalizedUrls.includes(nightUrl)'));
assert(notifier.includes('return new Set([...normalizedUrls,...publishedUrls,nightUrl])'));
console.log('PASS: exact changed daytime, long-distance and overnight service HTML URLs; existing sitemap and live canonical checks retained');

// The visible 92nd-revision bookingBody is part of the changed source, not just legacy copy.
const bodyFile='data/naver-regional-focus-test-booking-body.json';
const bodyOld={priority:[{kind:'daeri',region:'강원특별자치도 원주시',bookingBody:{topic:'old',pickup:'old',handover:'same'}},{kind:'daeri',region:'미확인지역',bookingBody:{topic:'old'}}]};
const bodyNew={priority:bodyOld.priority.map(row=>({...row,bookingBody:{...row.bookingBody,topic:'new'}}))};
assert.deepEqual(changedPaths([bodyFile],'',{previousDocuments:{[bodyFile]:bodyOld},currentDocuments:{[bodyFile]:bodyNew},priorityHrefMap:liveMap}),['/daeri/gangwon/wonju-si/']);
assert.deepEqual(changedPaths([bodyFile],'',{previousDocuments:{[bodyFile]:bodyNew},currentDocuments:{[bodyFile]:bodyNew},priorityHrefMap:liveMap}),[]);
const citedPath='/daeri/seoul/yeongdeungpo-gu/dorim-dong/',citedUrl='https://jeongukdaeri.kr'+citedPath;
assert.equal(owners[citedPath],'/sitemap-locality-evidence.xml');
const citedXml='<urlset><url><loc>'+citedUrl+'</loc></url></urlset>';
assert.deepEqual(manualEvidenceUrls([citedPath,'/unreviewed/'],owners,citedXml),[citedUrl]);
assert.deepEqual(manualEvidenceUrls(['/unreviewed/'],owners,citedXml),[]);
assert.throws(()=>manualEvidenceUrls([citedPath],owners,'<urlset/>'),/missing from live sitemap/);
assert.throws(()=>manualEvidenceUrls([citedPath],owners,citedXml.replace('</urlset>','<url><loc>'+citedUrl+'</loc></url></urlset>')),/duplicate/);
assert.throws(()=>manualEvidenceUrls([citedPath],owners,citedXml.replace('jeongukdaeri.kr','other.example')),/Invalid or duplicate/);
assert.throws(()=>manualEvidenceUrls(Array(11).fill(citedPath),owners,citedXml),/Only ten/);
console.log('PASS: published bookingBody changes and explicit evidence sitemap URL selection; no automatic blanket submission');

const {reviewedLocalityTargets,extendReviewedLocalities,reviewedLocalityFeedUrls,assertReviewedLocalityBody}=require('../scripts/indexnow-notify');
const approvedLocalMap=extendReviewedLocalities(new Map(),owners);
assert.equal(approvedLocalMap.size,474);
assert.equal(new Set(reviewedLocalityTargets.map(x=>x[0])).size,474,'unique reviewed identities');
assert.equal(new Set(reviewedLocalityTargets.map(x=>x[1])).size,474,'unique reviewed canonical URLs');
const dec2File='data/naver-regional-focus-fourteenth-daeri-100.json';
const dec2Current=require('../'+dec2File);
const dec2ChangedIds=new Set([1474,1475,1483,1488,1489]);
const dec2Before={...dec2Current,priority:dec2Current.priority.map(row=>dec2ChangedIds.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)};
assert.deepEqual(changedPaths([dec2File],'',{previousDocuments:{[dec2File]:dec2Before},currentDocuments:{[dec2File]:dec2Current},priorityHrefMap:approvedLocalMap}).sort(),['/daeri/gyeongnam/gimhae-si/eobang-dong/','/daeri/jeonbuk/gunsan-si/mijang-dong/'],'only two mapped sitemap-owned URLs out of five changed rows');
for(const id of [1475,1489]){
 const target=reviewedLocalityTargets.find(x=>x[2]===dec2File&&x[3]===id);
 assert.ok(target);
 assert.equal(owners[target[1]],'/sitemap-daeri.xml');
 const row=dec2Current.priority.find(x=>x.id===id);
 assert.equal(row.pickup,row.bookingBody.pickup);
 assert.equal(row.handover,row.bookingBody.handover);
 assert.throws(()=>assertReviewedLocalityBody(target[1],row.pickup,f=>require('../'+f)),/not deployed/);
}

{
 const files=['data/naver-regional-focus-fourteenth-daeri-100.json','data/naver-regional-focus-fourteenth-taksong-100.json'];
 const ids=new Set([1493,1496,1333,1393,1396]);
 const currentDocuments=Object.fromEntries(files.map(file=>[file,require('../'+file)]));
 const previousDocuments=Object.fromEntries(files.map(file=>[file,{...currentDocuments[file],priority:currentDocuments[file].priority.map(row=>ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior'}}:row)}]));
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/jeju/jeju-si/orai-dong/','/taksong/incheon/seohae-gu/gajwa-dong/','/taksong/jeju/jeju-si/orai-dong/'],'three exact non-priority notification targets; other priority paths require separate live verification');
}
assert.throws(()=>extendReviewedLocalities(new Map(),{}),/owner changed/);
const localityOld={},localityNew={};
for(const [identity,route,file,id] of reviewedLocalityTargets){
 const doc=require('../'+file);
 localityNew[file]=doc;
 const selectedIds=reviewedLocalityTargets.filter(x=>x[2]===file).map(x=>x[3]);
 localityOld[file]={...doc,priority:doc.priority.map(x=>selectedIds.includes(x.id)||x.id===1317?{...x,bookingBody:{...x.bookingBody,pickup:'earlier source'}}:x)};
 const row=doc.priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
 assert.ok(row?.bookingBody);
 assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.bookingBody.pickup+row.bookingBody.handover,f=>require('../'+f)));
 assert.throws(()=>assertReviewedLocalityBody(route,'stale HTML',f=>require('../'+f)),/not deployed/);
}
const localityOptions={previousDocuments:localityOld,currentDocuments:localityNew,priorityHrefMap:approvedLocalMap};
const four=reviewedLocalityTargets.map(x=>x[1]);
assert.throws(()=>changedPaths(Object.keys(localityNew),'',localityOptions),/More than ten genuine changed URLs/);
for(let offset=0;offset<reviewedLocalityTargets.length;offset+=10){
 const group=reviewedLocalityTargets.slice(offset,offset+10);
 const earlier={...localityNew};
 for(const file of new Set(group.map(x=>x[2]))){
  const ids=new Set(group.filter(x=>x[2]===file).map(x=>x[3]));
  earlier[file]={...localityNew[file],priority:localityNew[file].priority.map(x=>ids.has(x.id)?{...x,bookingBody:{...x.bookingBody,pickup:'earlier source'}}:x)};
 }
 assert.deepEqual(changedPaths(Object.keys(localityNew),'',{...localityOptions,previousDocuments:earlier}).sort(),group.map(x=>x[1]).sort());
}
assert.deepEqual(changedPaths(Object.keys(localityNew),'',{...localityOptions,previousDocuments:localityNew}),[]);
for(const feed of ['/sitemap-daeri.xml','/sitemap-taksong.xml','/sitemap-localities-district.xml','/sitemap-localities-city.xml','/sitemap-localities-county.xml','/sitemap-chungnam-port-guides.xml','/sitemap-verified-regions.xml','/sitemap-locality-evidence.xml']){
 const expected=four.filter(route=>owners[route]===feed).map(route=>'https://jeongukdaeri.kr'+route);
 const xml='<urlset>'+expected.map(url=>'<url><loc>'+url+'</loc></url>').join('')+'</urlset>';
 assert.deepEqual(reviewedLocalityFeedUrls([...four,'/taksong/busan/haeundae-gu/seokdae-dong/'],owners,feed,xml),expected);
 assert.throws(()=>reviewedLocalityFeedUrls(four,owners,feed,'<urlset/>'),/missing from live sitemap/);
 assert.throws(()=>reviewedLocalityFeedUrls(four,owners,feed,xml.replace('</urlset>','<url><loc>'+expected[0]+'</loc></url></urlset>')),/duplicate/);
}
console.log('PASS: 474 individually reviewed non-priority locality mappings, bounded per revision, unchanged and off-sitemap candidates excluded, current booking body verified');

// Revision 110: exactly three changed booking bodies; unchanged siblings excluded.
const revision110File='data/naver-regional-focus-next-50.json';
const revision110Current=require('../'+revision110File);
const revision110Ids=new Set([52,54,84]);
const revision110Before={...revision110Current,priority:revision110Current.priority.map(row=>revision110Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)};
assert.deepEqual(changedPaths([revision110File],'',{previousDocuments:{[revision110File]:revision110Before},currentDocuments:{[revision110File]:revision110Current},priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/sasang-gu/','/taksong/busan/dong-gu/','/taksong/busan/nam-gu/']);
for(const row of revision110Current.priority.filter(r=>revision110Ids.has(r.id))){assert.equal(row.bookingBody.pickup,row.pickup);assert.equal(row.bookingBody.handover,row.handover);assert.ok(row.pickup.includes(row.region));}
console.log('PASS: revision 110 exact three sitemap-owned body changes');

// Revision 111: five source edits but only two registered canonical targets.
const revision111Files=['data/naver-regional-focus-seventh-100.json','data/naver-regional-focus-fourth-50.json'];
const revision111Ids=new Set([410,456,460,188,189]);
const revision111Current=Object.fromEntries(revision111Files.map(f=>[f,require('../'+f)]));
const revision111Before=Object.fromEntries(revision111Files.map(f=>[f,{...revision111Current[f],priority:revision111Current[f].priority.map(row=>revision111Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision111Files,'',{previousDocuments:revision111Before,currentDocuments:revision111Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/jung-gu/','/daeri/daegu/nam-gu/']);
for(const f of revision111Files)for(const row of revision111Current[f].priority.filter(r=>revision111Ids.has(r.id))){assert.equal(row.bookingBody.pickup,row.pickup);assert.equal(row.bookingBody.handover,row.handover);assert.ok(row.pickup.includes(row.region));}

// Revision 112: three explicit non-priority canonical mappings; priority discovery stays unchanged.
const revision112Files=['data/naver-regional-focus-fifteenth-daeri-100.json','data/naver-regional-focus-fifteenth-taksong-100.json','data/naver-regional-focus-next-50.json','data/naver-regional-focus-seventh-100.json'];
const revision112Ids=new Set([1614,1514,82,56,411]);
const revision112Current=Object.fromEntries(revision112Files.map(f=>[f,require('../'+f)]));
const revision112Before=Object.fromEntries(revision112Files.map(f=>[f,{...revision112Current[f],priority:revision112Current[f].priority.map(row=>revision112Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision112Files,'',{previousDocuments:revision112Before,currentDocuments:revision112Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/geumjeong-gu/seon-dong/','/taksong/busan/geumjeong-gu/seon-dong/','/taksong/daegu/jung-gu/']);

// Revision 113: only three explicitly mapped canonical changes.
const revision113Files=['data/naver-regional-focus-seventh-100.json','data/naver-regional-focus-nineteenth-daeri-100.json','data/naver-regional-focus-next-50.json'];
const revision113Ids=new Set([458,459,2411,412,57]);
const revision113Current=Object.fromEntries(revision113Files.map(f=>[f,require('../'+f)]));
const revision113Before=Object.fromEntries(revision113Files.map(f=>[f,{...revision113Current[f],priority:revision113Current[f].priority.map(row=>revision113Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision113Files,'',{previousDocuments:revision113Before,currentDocuments:revision113Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/gangseo-gu/myeongji-dong/','/taksong/daegu/dalseo-gu/sangin-dong/','/taksong/daegu/nam-gu/']);

// Revision 114: exact two explicit mappings, without advertising new URLs.
const revision114Files=['data/naver-regional-focus-nineteenth-daeri-100.json','data/naver-regional-focus-nineteenth-taksong-100.json','data/naver-regional-focus-next-50.json','data/naver-regional-focus-thirteenth-daeri-100.json'];
const revision114Ids=new Set([2414,2415,2311,58,1221]);
const revision114Current=Object.fromEntries(revision114Files.map(f=>[f,require('../'+f)]));
const revision114Before=Object.fromEntries(revision114Files.map(f=>[f,{...revision114Current[f],priority:revision114Current[f].priority.map(row=>revision114Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision114Files,'',{previousDocuments:revision114Before,currentDocuments:revision114Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/gangseo-gu/gurang-dong/','/taksong/daegu/seo-gu/']);

// Revision 115: two existing sitemap URLs; exclude unapproved and off-sitemap rows.
const revision115Files=['data/naver-regional-focus-nineteenth-taksong-100.json','data/naver-regional-focus-seventeenth-daeri-100.json','data/naver-regional-focus-seventh-100.json'];
const revision115Ids=new Set([2314,2315,2013,413,414]);
const revision115Current=Object.fromEntries(revision115Files.map(f=>[f,require('../'+f)]));
const revision115Before=Object.fromEntries(revision115Files.map(f=>[f,{...revision115Current[f],priority:revision115Current[f].priority.map(row=>revision115Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision115Files,'',{previousDocuments:revision115Before,currentDocuments:revision115Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/gangseo-gu/saenggok-dong/','/taksong/busan/gangseo-gu/gurang-dong/']);

// Revision 116: two existing sitemap URLs; exclude unapproved and off-sitemap rows.
const revision116Files=['data/naver-regional-focus-seventeenth-daeri-100.json','data/naver-regional-focus-seventeenth-taksong-100.json','data/naver-regional-focus-fourteenth-daeri-100.json','data/naver-regional-focus-fifteenth-daeri-100.json'];
const revision116Ids=new Set([2015,2018,1913,1423,1625]);
const revision116Current=Object.fromEntries(revision116Files.map(f=>[f,require('../'+f)]));
const revision116Before=Object.fromEntries(revision116Files.map(f=>[f,{...revision116Current[f],priority:revision116Current[f].priority.map(row=>revision116Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision116Files,'',{previousDocuments:revision116Before,currentDocuments:revision116Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/geumjeong-gu/dugu-dong/','/taksong/busan/gangseo-gu/saenggok-dong/']);

// Revision 117: only three existing sitemap-owned URLs are submitted.
const revision117Files=['data/naver-regional-focus-seventeenth-taksong-100.json','data/naver-regional-focus-sixteenth-daeri-100.json','data/naver-regional-focus-fifteenth-taksong-100.json','data/naver-regional-focus-next-50.json'];
const revision117Ids=new Set([1915,1918,1818,1525,59]);
const revision117Current=Object.fromEntries(revision117Files.map(f=>[f,require('../'+f)]));
const revision117Before=Object.fromEntries(revision117Files.map(f=>[f,{...revision117Current[f],priority:revision117Current[f].priority.map(row=>revision117Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision117Files,'',{previousDocuments:revision117Before,currentDocuments:revision117Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/gangseo-gu/jukrim-dong/','/taksong/busan/geumjeong-gu/dugu-dong/','/taksong/daegu/gunwi-gun/']);

// Revision 118: four explicit existing sitemap mappings; priority URLs use their existing separate mapping.
const revision118Files=['data/naver-regional-focus-sixteenth-taksong-100.json','data/naver-regional-focus-twentieth-daeri-100.json','data/naver-regional-focus-next-50.json','data/naver-regional-focus-seventh-100.json'];
const revision118Ids=new Set([1718,2612,2613,85,461]);
const revision118Current=Object.fromEntries(revision118Files.map(f=>[f,require('../'+f)]));
const revision118Before=Object.fromEntries(revision118Files.map(f=>[f,{...revision118Current[f],priority:revision118Current[f].priority.map(row=>revision118Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision118Files,'',{previousDocuments:revision118Before,currentDocuments:revision118Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/busan/gangseo-gu/nulcha-dong/','/daeri/busan/geumjeong-gu/geumseong-dong/','/daeri/daegu/dalseo-gu/','/taksong/busan/gangseo-gu/jukrim-dong/']);

// Revision 119: two explicit existing sitemap URLs; no off-sitemap submissions.
const revision119Files=['data/naver-regional-focus-twentieth-taksong-100.json','data/naver-regional-focus-seventh-100.json'];
const revision119Ids=new Set([2512,2513,462,463,464]);
const revision119Current=Object.fromEntries(revision119Files.map(f=>[f,require('../'+f)]));
const revision119Before=Object.fromEntries(revision119Files.map(f=>[f,{...revision119Current[f],priority:revision119Current[f].priority.map(row=>revision119Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision119Files,'',{previousDocuments:revision119Before,currentDocuments:revision119Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/dalseo-gu/sangin-dong/','/taksong/busan/gangseo-gu/nulcha-dong/']);

// Revision 120: only the existing explicitly verified sitemap-owned URL is notified.
const revision120Files=['data/naver-regional-focus-thirteenth-taksong-100.json','data/naver-regional-focus-twentieth-daeri-100.json','data/naver-regional-focus-eighteenth-daeri-100.json','data/naver-regional-focus-tenth-100.json'];
const revision120Ids=new Set([1121,2621,2208,739,789]);
const revision120Current=Object.fromEntries(revision120Files.map(f=>[f,require('../'+f)]));
const revision120Before=Object.fromEntries(revision120Files.map(f=>[f,{...revision120Current[f],priority:revision120Current[f].priority.map(row=>revision120Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision120Files,'',{previousDocuments:revision120Before,currentDocuments:revision120Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/dalseo-gu/jang-dong/']);

// Revision 121: three explicit existing sitemap mappings; priority paths handled separately.
const revision121Files=['data/naver-regional-focus-eighteenth-daeri-100.json','data/naver-regional-focus-eighteenth-taksong-100.json','data/naver-regional-focus-eighth-100.json'];
const revision121Ids=new Set([2209,2108,2109,501,502]);
const revision121Current=Object.fromEntries(revision121Files.map(f=>[f,require('../'+f)]));
const revision121Before=Object.fromEntries(revision121Files.map(f=>[f,{...revision121Current[f],priority:revision121Current[f].priority.map(row=>revision121Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
assert.deepEqual(changedPaths(revision121Files,'',{previousDocuments:revision121Before,currentDocuments:revision121Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/gunwi-gun/gunwi-eup/','/taksong/daegu/gunwi-gun/gunwi-eup/','/taksong/seoul/gangnam-gu/samseong-dong/']);

 // Revision 122: five edited sources have no independently approved sitemap mapping.
 const revision122Files=['data/naver-regional-focus-eighth-100.json','data/naver-regional-focus-fourteenth-taksong-100.json','data/naver-regional-focus-fourteenth-daeri-100.json','data/naver-regional-focus-nineteenth-daeri-100.json'];
 const revision122Ids=new Set([503,504,1322,1422,2419]);
 const revision122Current=Object.fromEntries(revision122Files.map(f=>[f,require('../'+f)]));
 const revision122Before=Object.fromEntries(revision122Files.map(f=>[f,{...revision122Current[f],priority:revision122Current[f].priority.map(row=>revision122Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision122Files,'',{previousDocuments:revision122Before,currentDocuments:revision122Current,priorityHrefMap:approvedLocalMap}).sort(),[]);

 // Revision 123: only the three existing reviewed Daegu service routes.
 const revision123Files=['data/naver-regional-focus-nineteenth-daeri-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision123Ids=new Set([2421,2422,2423,524,525]);
 const revision123Current=Object.fromEntries(revision123Files.map(f=>[f,require('../'+f)]));
 const revision123Before=Object.fromEntries(revision123Files.map(f=>[f,{...revision123Current[f],priority:revision123Current[f].priority.map(row=>revision123Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision123Files,'',{previousDocuments:revision123Before,currentDocuments:revision123Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/buk-gu/gwaneum-dong/','/daeri/daegu/seo-gu/sangri-dong/','/daeri/daegu/suseong-gu/seong-dong/']);

 // Revision 124: only two reviewed routes already owned by evidence sitemap.
 const revision124Files=['data/naver-regional-focus-nineteenth-daeri-100.json','data/naver-regional-focus-nineteenth-taksong-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision124Ids=new Set([2424,2319,2322,526,529]);
 const revision124Current=Object.fromEntries(revision124Files.map(f=>[f,require('../'+f)]));
 const revision124Before=Object.fromEntries(revision124Files.map(f=>[f,{...revision124Current[f],priority:revision124Current[f].priority.map(row=>revision124Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision124Files,'',{previousDocuments:revision124Before,currentDocuments:revision124Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/dalseong-gun/guji-eup/','/taksong/daegu/seo-gu/sangri-dong/']);

 // Revision 126: only three reviewed routes already owned by evidence sitemap.
 const revision126Files=['data/naver-regional-focus-nineteenth-taksong-100.json','data/naver-regional-focus-seventeenth-daeri-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision126Ids=new Set([2323,2324,2021,530,532]);
 const revision126Current=Object.fromEntries(revision126Files.map(f=>[f,require('../'+f)]));
 const revision126Before=Object.fromEntries(revision126Files.map(f=>[f,{...revision126Current[f],priority:revision126Current[f].priority.map(row=>revision126Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision126Files,'',{previousDocuments:revision126Before,currentDocuments:revision126Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/buk-gu/dongho-dong/','/taksong/daegu/dalseong-gun/guji-eup/','/taksong/daegu/suseong-gu/seong-dong/']);

 // Revision 127: three evidence sitemap routes and one already verified priority route.
 const revision127Files=['data/naver-regional-focus-seventeenth-daeri-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision127Ids=new Set([2023,2025,2026,533,534]);
 const revision127Current=Object.fromEntries(revision127Files.map(f=>[f,require('../'+f)]));
 const revision127Before=Object.fromEntries(revision127Files.map(f=>[f,{...revision127Current[f],priority:revision127Current[f].priority.map(row=>revision127Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision127Files,'',{previousDocuments:revision127Before,currentDocuments:revision127Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/jung-gu/jeon-dong/','/daeri/daegu/seo-gu/pyeongri-dong/','/daeri/daegu/suseong-gu/icheon-dong/','/taksong/gyeonggi/hwaseong-si/dongtan-gu/bansong-dong/']);

 // Revision 128: three existing reviewed Daegu taksong routes only.
 const revision128Files=['data/naver-regional-focus-seventeenth-taksong-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision128Ids=new Set([1923,1925,1926,535,544]);
 const revision128Current=Object.fromEntries(revision128Files.map(f=>[f,require('../'+f)]));
 const revision128Before=Object.fromEntries(revision128Files.map(f=>[f,{...revision128Current[f],priority:revision128Current[f].priority.map(row=>revision128Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision128Files,'',{previousDocuments:revision128Before,currentDocuments:revision128Current,priorityHrefMap:approvedLocalMap}).sort(),['/taksong/daegu/jung-gu/jeon-dong/','/taksong/daegu/seo-gu/pyeongri-dong/','/taksong/daegu/suseong-gu/icheon-dong/']);

 // Revision 129: four existing reviewed routes only.
 const revision129Files=['data/naver-regional-focus-sixteenth-daeri-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision129Ids=new Set([1820,1823,1824,546,550]);
 const revision129Current=Object.fromEntries(revision129Files.map(f=>[f,require('../'+f)]));
 const revision129Before=Object.fromEntries(revision129Files.map(f=>[f,{...revision129Current[f],priority:revision129Current[f].priority.map(row=>revision129Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision129Files,'',{previousDocuments:revision129Before,currentDocuments:revision129Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/dong-gu/do-dong/','/daeri/daegu/jung-gu/dowon-dong/','/daeri/daegu/nam-gu/icheon-dong/','/taksong/jeju/jeju-si/nohyeong-dong/']);

 // Revision 130: five existing reviewed Daegu and Seoul routes only.
 const revision130Files=['data/naver-regional-focus-sixteenth-daeri-100.json','data/naver-regional-focus-sixteenth-taksong-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision130Ids=new Set([1825,1720,1723,551,552]);
 const revision130Current=Object.fromEntries(revision130Files.map(f=>[f,require('../'+f)]));
 const revision130Before=Object.fromEntries(revision130Files.map(f=>[f,{...revision130Current[f],priority:revision130Current[f].priority.map(row=>revision130Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision130Files,'',{previousDocuments:revision130Before,currentDocuments:revision130Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/buk-gu/geomdan-dong/','/daeri/seoul/gangnam-gu/samseong-dong/','/daeri/seoul/seocho-gu/seocho-dong/','/taksong/daegu/dong-gu/do-dong/','/taksong/daegu/jung-gu/dowon-dong/']);

 // Revision 131: five existing reviewed Daegu and Seoul routes only.
 const revision131Files=['data/naver-regional-focus-sixteenth-taksong-100.json','data/naver-regional-focus-twentieth-daeri-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision131Ids=new Set([1724,1725,2622,553,554]);
 const revision131Current=Object.fromEntries(revision131Files.map(f=>[f,require('../'+f)]));
 const revision131Before=Object.fromEntries(revision131Files.map(f=>[f,{...revision131Current[f],priority:revision131Current[f].priority.map(row=>revision131Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision131Files,'',{previousDocuments:revision131Before,currentDocuments:revision131Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/buk-gu/guku-dong/','/daeri/seoul/seocho-gu/yangjae-dong/','/daeri/seoul/songpa-gu/munjeong-dong/','/taksong/daegu/buk-gu/geomdan-dong/','/taksong/daegu/nam-gu/icheon-dong/']);

 // Revision 132: four existing reviewed Daegu and Incheon routes only.
 const revision132Files=['data/naver-regional-focus-twentieth-daeri-100.json','data/naver-regional-focus-twentieth-taksong-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision132Ids=new Set([2623,2521,2522,575,576]);
 const revision132Current=Object.fromEntries(revision132Files.map(f=>[f,require('../'+f)]));
 const revision132Before=Object.fromEntries(revision132Files.map(f=>[f,{...revision132Current[f],priority:revision132Current[f].priority.map(row=>revision132Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision132Files,'',{previousDocuments:revision132Before,currentDocuments:revision132Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/suseong-gu/gacheon-dong/','/daeri/incheon/michuhol-gu/juan-dong/','/taksong/daegu/buk-gu/guku-dong/','/taksong/daegu/dalseo-gu/jang-dong/']);

 // Revision 133: five existing reviewed Daegu and Gyeonggi routes only.
 const revision133Files=['data/naver-regional-focus-twentieth-taksong-100.json','data/naver-regional-focus-fifteenth-daeri-100.json','data/naver-regional-focus-fifteenth-taksong-100.json','data/naver-regional-focus-eighth-100.json'];
 const revision133Ids=new Set([2523,1623,1523,580,584]);
 const revision133Current=Object.fromEntries(revision133Files.map(f=>[f,require('../'+f)]));
 const revision133Before=Object.fromEntries(revision133Files.map(f=>[f,{...revision133Current[f],priority:revision133Current[f].priority.map(row=>revision133Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision133Files,'',{previousDocuments:revision133Before,currentDocuments:revision133Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/daegu/jung-gu/su-dong/','/daeri/gyeonggi/anyang-si/dongan-gu/pyeongchon-dong/','/daeri/gyeonggi/goyang-si/ilsanseo-gu/daehwa-dong/','/taksong/daegu/jung-gu/su-dong/','/taksong/daegu/suseong-gu/gacheon-dong/']);

 // Revision 134: three existing reviewed daeri sitemap routes only.
 const revision134Files=['data/naver-regional-focus-eighth-100.json'];
 const revision134Ids=new Set([585,591,593,594,596]);
 const revision134Current=Object.fromEntries(revision134Files.map(f=>[f,require('../'+f)]));
 const revision134Before=Object.fromEntries(revision134Files.map(f=>[f,{...revision134Current[f],priority:revision134Current[f].priority.map(row=>revision134Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision134Files,'',{previousDocuments:revision134Before,currentDocuments:revision134Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/chungnam/cheonan-si/seobuk-gu/dujeong-dong/','/daeri/daejeon/seo-gu/gwanjeo-dong/','/daeri/gyeonggi/paju-si/yadang-dong/']);

 // Revision 135: only the existing reviewed Juyeop daeri sitemap route.
 const revision135Files=['data/naver-regional-focus-fourteenth-daeri-100.json'];
 const revision135Ids=new Set([1411,1413,1443,1444,1448]);
 const revision135Current=Object.fromEntries(revision135Files.map(f=>[f,require('../'+f)]));
 const revision135Before=Object.fromEntries(revision135Files.map(f=>[f,{...revision135Current[f],priority:revision135Current[f].priority.map(row=>revision135Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision135Files,'',{previousDocuments:revision135Before,currentDocuments:revision135Current,priorityHrefMap:approvedLocalMap}).sort(),['/daeri/gyeonggi/goyang-si/ilsanseo-gu/juyeop-dong/']);

 // Revision 136: source-only improvements must not notify unreviewed sitemap routes.
 const revision136Files=['data/naver-regional-focus-fourteenth-taksong-100.json'];
 const revision136Ids=new Set([1305,1307,1309,1313,1342]);
 const revision136Current=Object.fromEntries(revision136Files.map(f=>[f,require('../'+f)]));
 const revision136Before=Object.fromEntries(revision136Files.map(f=>[f,{...revision136Current[f],priority:revision136Current[f].priority.map(row=>revision136Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision136Files,'',{previousDocuments:revision136Before,currentDocuments:revision136Current,priorityHrefMap:approvedLocalMap}).sort(),[]);

 // Revision 137: only the existing reviewed Jichuk vehicle sitemap route.
 const revision137Files=['data/naver-regional-focus-fourteenth-taksong-100.json'];
 const revision137Ids=new Set([1343,1344,1345,1348,1360]);
 const revision137Current=Object.fromEntries(revision137Files.map(f=>[f,require('../'+f)]));
 const revision137Before=Object.fromEntries(revision137Files.map(f=>[f,{...revision137Current[f],priority:revision137Current[f].priority.map(row=>revision137Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision137Files,'',{previousDocuments:revision137Before,currentDocuments:revision137Current,priorityHrefMap:approvedLocalMap}).sort(),['/taksong/gyeonggi/goyang-si/deokyang-gu/jichuk-dong/']);

 // Revision 138: only three existing reviewed Gangnam vehicle sitemap routes.
 const revision138Files=['data/naver-regional-focus-fourteenth-taksong-100.json','data/naver-regional-focus-ninth-100.json'];
 const revision138Ids=new Set([1373,1383,601,602,603]);
 const revision138Current=Object.fromEntries(revision138Files.map(f=>[f,require('../'+f)]));
 const revision138Before=Object.fromEntries(revision138Files.map(f=>[f,{...revision138Current[f],priority:revision138Current[f].priority.map(row=>revision138Ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous copy'}}:row)}]));
 assert.deepEqual(changedPaths(revision138Files,'',{previousDocuments:revision138Before,currentDocuments:revision138Current,priorityHrefMap:approvedLocalMap}).sort(),['/taksong/seoul/gangnam-gu/cheongdam-dong/','/taksong/seoul/gangnam-gu/daechi-dong/','/taksong/seoul/gangnam-gu/sinsa-dong/']);

{
 const {locationReferenceTargets,assertLocationReferenceBody}=require('../scripts/indexnow-notify');
 const manifest=require('../data/indexnow-location-reference-batch-20261202-01.json');
 const places=require('../data/sitemap-owned-location-references.json');
 const owners=require('../data/sitemap-url-owners.json');
 const expected=[
  '/daeri/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/',
  '/daeri/gangwon/pyeongchang-gun/bongpyeong-myeon/',
  '/daeri/gyeonggi/hwaseong-si/dongtan-gu/bansong-dong/',
  '/daeri/incheon/yeonsu-gu/okryeon-dong/',
  '/daeri/jeonnam/suncheon-si/jorye-dong/',
  '/taksong/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/',
  '/taksong/chungbuk/jincheon-gun/deoksan-eup/',
  '/daeri/incheon/seohae-gu/yeonhui-dong/',
  '/daeri/gangwon/taebaek-si/',
  '/taksong/gangwon/gangreung-si/jumunjin-eup/'
 ];
 const regionPaths=new Map(manifest.identities.map((identity,i)=>[identity.split('|')[1],expected[i].split('/').slice(2,-1).join('/')]));
 const selected=locationReferenceTargets(manifest,{},places,places,regionPaths,owners);
 assert.deepEqual([...selected.keys()],expected);
 const file='data/indexnow-location-reference-batch-20261202-01.json';
 assert.deepEqual(changedPaths([file],'',{locationReferenceBatch:selected}),expected);
 assert.deepEqual(changedPaths(['scripts/indexnow-notify.js'],'',{locationReferenceBatch:selected}),[]);
 assert.throws(()=>changedPaths([file]),/Verified location reference batch/);
 assert.throws(()=>locationReferenceTargets(manifest,places,places,places,regionPaths,owners),/unchanged/);
 assert.throws(()=>locationReferenceTargets(manifest,{},places,{},regionPaths,owners),/no longer current/);
 assert.throws(()=>locationReferenceTargets(manifest,{},places,places,regionPaths,{}),/priority sitemap owner/);
 assert.throws(()=>locationReferenceTargets({...manifest,identities:[...manifest.identities,manifest.identities[0]]},{},places,places,regionPaths,owners),/Invalid location-reference batch/);
 const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 for(const [route,place] of selected){
  const html='<p class="booking-location-reference">위치 확인 자료 · <a href="'+escape(place.source)+'">'+escape(place.name)+'</a>'+
   (place.address?' · '+escape(place.address):'')+(place.date?' (자료 기준 '+escape(place.date)+')':'')+'</p>';
  assert.doesNotThrow(()=>assertLocationReferenceBody(route,html,place));
  assert.throws(()=>assertLocationReferenceBody(route,'<p>'+escape(place.name)+'</p>',place),/not deployed/);
 }
 console.log('PASS: bounded recovery of ten changed priority location links, without blanket or code-only submissions');
}

{
 const {locationReferenceTargets,assertLocationReferenceBody}=require('../scripts/indexnow-notify');
 const first=require('../data/indexnow-location-reference-batch-20261202-01.json');
 const second=require('../data/indexnow-location-reference-batch-20261202-02.json');
 const places=require('../data/sitemap-owned-location-references.json');
 const owners=require('../data/sitemap-url-owners.json');
 assert.equal(second.sourceRevision,first.sourceRevision);
 assert.equal(new Set([...first.identities,...second.identities]).size,20);
 const expected=[
  '/daeri/gwangju/seo-gu/chipyeong-dong/',
  '/taksong/gwangju/seo-gu/chipyeong-dong/',
  '/daeri/incheon/yeonsu-gu/songdo-dong/',
  '/taksong/incheon/yeonsu-gu/songdo-dong/',
  '/daeri/chungnam/cheonan-si/seobuk-gu/buldang-dong/',
  '/taksong/chungnam/cheonan-si/seobuk-gu/buldang-dong/',
  '/daeri/gangwon/yeongwol-gun/',
  '/taksong/gangwon/yeongwol-gun/',
  '/daeri/gangwon/gangreung-si/jumunjin-eup/',
  '/taksong/jeonnam/mokpo-si/sanjeong-dong/'
 ];
 const paths=new Map(second.identities.map((id,i)=>[id.split('|')[1],expected[i].split('/').slice(2,-1).join('/')]));
 const selected=locationReferenceTargets(second,{},places,places,paths,owners);
 assert.deepEqual([...selected.keys()],expected);
 assert.ok([...selected.values()].every(p=>/^\d{4}-\d{2}-\d{2}$/.test(p.date)));
 assert.deepEqual(changedPaths(['data/indexnow-location-reference-batch-20261202-02.json'],'',{locationReferenceBatch:selected}),expected);
 console.log('PASS: second ten priority location notifications are distinct from first batch and carry dated source references');
}

{
 const {locationReferenceTargets}=require('../scripts/indexnow-notify');
 const first=require('../data/indexnow-location-reference-batch-20261202-01.json');
 const second=require('../data/indexnow-location-reference-batch-20261202-02.json');
 const third=require('../data/indexnow-location-reference-batch-20261202-03.json');
 const places=require('../data/sitemap-owned-location-references.json');
 const owners=require('../data/sitemap-url-owners.json');
 assert.equal(third.sourceRevision,first.sourceRevision);
 assert.equal(new Set([...first.identities,...second.identities,...third.identities]).size,23);
 const expected=['/daeri/gangwon/jeongseon-gun/sabuk-eup/','/taksong/gangwon/jeongseon-gun/sabuk-eup/','/taksong/daejeon/yuseong-gu/bongmyeong-dong/'];
 const paths=new Map(third.identities.map((id,i)=>[id.split('|')[1],expected[i].split('/').slice(2,-1).join('/')]));
 const selected=locationReferenceTargets(third,{},places,places,paths,owners);
 assert.deepEqual([...selected.keys()],expected);
 assert.deepEqual(changedPaths(['data/indexnow-location-reference-batch-20261202-03.json','data/sitemap-owned-location-references.json'],'',{locationReferenceBatch:selected}),expected);
 for(const kind of ['daeri','taksong']){
  const identity=kind+'|인천광역시 영종구 운서동';
  assert.equal(places[identity].name,'운서역 공영주차장');
  assert.equal(places[identity].address,'인천광역시 영종구 운서동 2807-1');
  assert.equal(places[identity].source,'https://www.insiseol.or.kr/life/parking/facility/outside_yeongjong07.jsp');
  assert.equal(owners['/'+kind+'/incheon/yeongjong-gu/unseo-dong/'],'/sitemap-priority.xml');
  assert.ok(![...first.identities,...second.identities,...third.identities].includes(identity),'Notify only after the new source revision is deployed');
 }
 console.log('PASS: third three distinct priority targets; updated official Unseo references held for exact new revision');
}

{
 const {locationReferenceTargets,assertLocationReferenceBody}=require('../scripts/indexnow-notify');
 const first=require('../data/indexnow-location-reference-batch-20261202-01.json');
 const second=require('../data/indexnow-location-reference-batch-20261202-02.json');
 const third=require('../data/indexnow-location-reference-batch-20261202-03.json');
 const fourth=require('../data/indexnow-location-reference-batch-20261202-04.json');
 const places=require('../data/sitemap-owned-location-references.json');
 const owners=require('../data/sitemap-url-owners.json');
 assert.equal(new Set([...first.identities,...second.identities,...third.identities,...fourth.identities]).size,25);
 assert.notEqual(fourth.sourceRevision,first.sourceRevision);
 const previous={...places};
 for(const id of fourth.identities)previous[id]={name:'인천윤슬초등학교',address:'영종대로278번길 27',source:'https://ko.findby.co.kr/details/23242-281554247460-st-6a4c25f067acb17848b14e23'};
 const paths=new Map([['인천광역시 영종구 운서동','incheon/yeongjong-gu/unseo-dong']]);
 const expected=['/daeri/incheon/yeongjong-gu/unseo-dong/','/taksong/incheon/yeongjong-gu/unseo-dong/'];
 const selected=locationReferenceTargets(fourth,previous,places,places,paths,owners);
 assert.deepEqual([...selected.keys()],expected);
 assert.deepEqual(changedPaths(['data/indexnow-location-reference-batch-20261202-04.json'],'',{locationReferenceBatch:selected}),expected);
 for(const [route,place] of selected){
  assert.equal(place.name,'운서역 공영주차장');
  assert.doesNotThrow(()=>assertLocationReferenceBody(route,'<p class="booking-location-reference">위치 확인 자료 · <a href="'+place.source+'">'+place.name+'</a> · '+place.address+'</p>',place));
  assert.throws(()=>assertLocationReferenceBody(route,'<p class="booking-location-reference">인천윤슬초등학교</p>',place),/not deployed/);
 }
 assert.throws(()=>locationReferenceTargets(fourth,previous,places,previous,paths,owners),/no longer current/);
 console.log('PASS: fourth batch verifies two updated official Unseo sources; all 25 priority notification identities distinct');
}

{
 const files=['data/naver-regional-focus-twelfth-taksong-100.json','data/naver-regional-focus-thirteenth-daeri-100.json'];
 const selected=[996,1281];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(x=>selected.includes(x.id)?{...x,bookingBody:{...x.bookingBody,pickup:'prior guide'}}:x)}]));
 const expected=['/taksong/ulsan/buk-gu/jinjang-dong/','/daeri/gyeongnam/changwon-si/masanhappo-gu/wolyeong-dong/'];
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:approvedLocalMap}).sort(),expected.sort());
 for(const [i,file] of files.entries()){
  const row=currentDocuments[file].priority.find(x=>x.id===selected[i]);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.pickup.includes(i===0?'진장유통로 60':'경남대학로 7'));
  assert.ok(row.pickup.includes(row.region));
 }
 console.log('PASS: two exact source-backed Ulsan and Changwon booking guide changes selected without blanket submission');
}

{
 const files=['data/naver-regional-focus-twentieth-daeri-100.json','data/naver-regional-focus-twentieth-taksong-100.json'];
 const ids=[2695,2595];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(x=>ids.includes(x.id)?{...x,bookingBody:{...x.bookingBody,pickup:'prior guide'}}:x)}]));
 const expected=['/daeri/gyeongnam/geoje-si/yeoncho-myeon/','/taksong/gyeongnam/geoje-si/yeoncho-myeon/'];
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:approvedLocalMap}).sort(),expected.sort());
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [i,file] of files.entries()){
  const row=currentDocuments[file].priority.find(x=>x.id===ids[i]);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.pickup.includes(row.region));
  assert.ok(row.pickup.includes('죽토로 11'));
  assert.equal(places[row.kind+'|'+row.region].name,'연초면사무소');
  assert.equal(places[row.kind+'|'+row.region].source,'https://data.geoje.go.kr/index.geoje?apiIdx=D0000000150&menuCd=DOM_000000204001001000');
 }
 console.log('PASS: two distinct Yeoncho booking guides, official address evidence and exact canonical notification selection');
}

{
 const files=['data/naver-regional-focus-eighth-100.json','data/naver-regional-focus-ninth-100.json'];
 const ids=[545,583,595,671,692,696];
 const routes=['/taksong/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/','/daeri/gyeonggi/hwaseong-si/dongtan-gu/bansong-dong/','/daeri/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/','/daeri/incheon/yeonsu-gu/okryeon-dong/','/daeri/gangwon/pyeongchang-gun/bongpyeong-myeon/','/daeri/jeonnam/suncheon-si/jorye-dong/'];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(x=>ids.includes(x.id)?{...x,bookingBody:{...x.bookingBody,handover:'previous guide'}}:x)}]));
 const rows=ids.map(id=>Object.values(currentDocuments).flatMap(d=>d.priority).find(x=>x.id===id));
 const priorityHrefMap=extendReviewedLocalities(new Map(),owners);
 for(const [i,row] of rows.entries())assert.equal(priorityHrefMap.get(row.kind+'|'+row.region),routes[i]);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [i,row] of rows.entries()){
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.pickup.length>=80 && row.handover.length>=75);
  assert.ok(row.pickup.includes(row.region.split(' ').at(-1)));
  assert.equal(row.bookingLocationReference.source,places[row.kind+'|'+row.region].source);
  assert.equal(owners[routes[i]],'/sitemap-priority.xml');
 }
 assert.equal(new Set(rows.map(r=>r.pickup)).size,6);
 assert.equal(new Set(rows.map(r=>r.handover)).size,6);
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap}).sort(),routes.sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap}),[]);
 console.log('PASS: six distinct source-backed priority booking guides, unchanged source links and exact notification targets');
}

{
 const files=['data/naver-regional-focus-seventh-100.json','data/naver-regional-focus-thirteenth-taksong-100.json','data/naver-regional-focus-fourteenth-daeri-100.json','data/naver-regional-focus-fifth-daeri-50.json'];
 const ids=[415,418,434,1159,1434,280];
 const routes=['/taksong/incheon/yeonsu-gu/songdo-dong/','/taksong/incheon/yeongjong-gu/unseo-dong/','/taksong/gangwon/gangreung-si/jumunjin-eup/','/taksong/chungbuk/jincheon-gun/deoksan-eup/','/daeri/incheon/seohae-gu/yeonhui-dong/','/daeri/gangwon/taebaek-si/'];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(x=>ids.includes(x.id)?{...x,bookingBody:{...x.bookingBody,handover:'previous guide'}}:x)}]));
 const rows=ids.map(id=>Object.values(currentDocuments).flatMap(d=>d.priority).find(x=>x.id===id));
 const priorityHrefMap=extendReviewedLocalities(new Map(),owners);
 for(const [i,row] of rows.entries())assert.equal(priorityHrefMap.get(row.kind+'|'+row.region),routes[i]);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [i,row] of rows.entries()){
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.pickup.length>=80 && row.handover.length>=75);
  assert.ok(row.pickup.includes(row.region.split(' ').at(-1)));
  assert.ok(places[row.kind+'|'+row.region]?.source);
  if(row.bookingLocationReference)assert.equal(row.bookingLocationReference.source,places[row.kind+'|'+row.region].source);
  assert.equal(owners[routes[i]],'/sitemap-priority.xml');
 }
 assert.equal(new Set(rows.map(r=>r.pickup)).size,6);
 assert.equal(new Set(rows.map(r=>r.handover)).size,6);
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap}).sort(),routes.sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap}),[]);
 console.log('PASS: six additional priority originals with preserved location references and exact changed-only canonical notification targets');
}

{
 const {editorialRecoveryTargets}=require('../scripts/indexnow-notify');
 const manifest=require('../data/indexnow-editorial-recovery-20261202-01.json');
 const filename='data/indexnow-editorial-recovery-20261202-01.json';
 const keys=new Set(manifest.identities);
 const load=(file,side)=>{
  const doc=require('../'+file);
  if(side==='before')return {...doc,priority:doc.priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'prior booking body'}}:row)};
  return doc;
 };
 const recovered=editorialRecoveryTargets(manifest,load,owners);
 const expected=['/taksong/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/','/daeri/gyeonggi/hwaseong-si/dongtan-gu/bansong-dong/','/daeri/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/','/daeri/incheon/yeonsu-gu/okryeon-dong/','/daeri/gangwon/pyeongchang-gun/bongpyeong-myeon/','/daeri/jeonnam/suncheon-si/jorye-dong/'];
 assert.deepEqual([...recovered.keys()],expected);
 assert.deepEqual(changedPaths([filename],'',{editorialRecovery:recovered}),expected);
 assert.deepEqual(changedPaths(['scripts/indexnow-notify.js'],'',{editorialRecovery:recovered}),[]);
 assert.throws(()=>changedPaths([filename]),/Verified editorial recovery batch/);
 assert.throws(()=>editorialRecoveryTargets(manifest,(file)=>load(file,'after'),owners),/unchanged, missing or stale/);
 assert.throws(()=>editorialRecoveryTargets(manifest,(file,side)=>load(file,side==='current'?'before':side),owners),/unchanged, missing or stale/);
 assert.throws(()=>editorialRecoveryTargets(manifest,load,{}),/unique reviewed sitemap owner/);
 assert.throws(()=>editorialRecoveryTargets({...manifest,identities:[manifest.identities[0],manifest.identities[0]]},load,owners),/Invalid editorial recovery batch/);
 assert.throws(()=>editorialRecoveryTargets({...manifest,identities:['daeri|unknown']},load,owners),/not individually reviewed/);
 for(const [route,row] of recovered){
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.bookingBody.pickup+row.bookingBody.handover,f=>require('../'+f)));
  assert.throws(()=>assertReviewedLocalityBody(route,'previous guide',f=>require('../'+f)),/not deployed/);
 }
 console.log('PASS: recover six skipped editorial revisions only after exact historical change, current source, canonical owner and live booking body checks');
}

{
 const entries=[["taksong|광주광역시 서구 치평동","/taksong/gwangju/seo-gu/chipyeong-dong/","data/naver-regional-focus-seventh-100.json",419,"/sitemap-priority.xml"],["taksong|대전광역시 유성구 봉명동","/taksong/daejeon/yuseong-gu/bongmyeong-dong/","data/naver-regional-focus-seventh-100.json",421,"/sitemap-priority.xml"],["taksong|충청남도 천안시 서북구 불당동","/taksong/chungnam/cheonan-si/seobuk-gu/buldang-dong/","data/naver-regional-focus-seventh-100.json",439,"/sitemap-priority.xml"],["daeri|인천광역시 연수구 송도동","/daeri/incheon/yeonsu-gu/songdo-dong/","data/naver-regional-focus-seventh-100.json",465,"/sitemap-priority.xml"],["daeri|인천광역시 영종구 운서동","/daeri/incheon/yeongjong-gu/unseo-dong/","data/naver-regional-focus-seventh-100.json",468,"/sitemap-priority.xml"],["daeri|광주광역시 서구 치평동","/daeri/gwangju/seo-gu/chipyeong-dong/","data/naver-regional-focus-seventh-100.json",469,"/sitemap-priority.xml"],["daeri|강원특별자치도 강릉시 주문진읍","/daeri/gangwon/gangreung-si/jumunjin-eup/","data/naver-regional-focus-seventh-100.json",484,"/sitemap-priority.xml"],["daeri|충청남도 천안시 서북구 불당동","/daeri/chungnam/cheonan-si/seobuk-gu/buldang-dong/","data/naver-regional-focus-seventh-100.json",489,"/sitemap-priority.xml"],["daeri|강원특별자치도 영월군","/daeri/gangwon/yeongwol-gun/","data/naver-regional-focus-fifth-daeri-50.json",279,"/sitemap-priority.xml"],["taksong|강원특별자치도 영월군","/taksong/gangwon/yeongwol-gun/","data/naver-regional-focus-fourth-50.json",153,"/sitemap-priority.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.pickup.length>=80 && row.handover.length>=75);
  assert.ok(row.pickup.includes(row.region.split(' ').at(-1)));
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten distinct dated priority originals, exact ownership and changed-only notification selection');
}

{
 const {reviewedLocalityTargets}=require('../scripts/indexnow-notify');
 const ids=[1873,1773,975,280,434,419,418,415,1255,1258];
 const entries=reviewedLocalityTargets.filter(e=>ids.includes(e[3]));
 assert.equal(entries.length,10);
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,topic:'earlier guide'}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13 && row.pickup.length>=80 && row.handover.length>=75);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: remaining eight priority originals and two Chungbuk guides, topic specificity and exact canonical targeting');
}

{
 const entries=[["daeri|충청북도 제천시 청전동","/daeri/chungbuk/jecheon-si/cheongjeon-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1257,"/sitemap-daeri.xml"],["daeri|충청북도 진천군 덕산읍","/daeri/chungbuk/jincheon-gun/deoksan-eup/","data/naver-regional-focus-thirteenth-daeri-100.json",1259,"/sitemap-daeri.xml"],["daeri|충청남도 아산시 온천동","/daeri/chungnam/asan-si/oncheon-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1069,"/sitemap-daeri.xml"],["daeri|충청남도 아산시 신창면","/daeri/chungnam/asan-si/sinchang-myeon/","data/naver-regional-focus-twelfth-daeri-100.json",1068,"/sitemap-locality-evidence.xml"],["daeri|충청남도 공주시 신관동","/daeri/chungnam/gongju-si/singwan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1262,"/sitemap-daeri.xml"],["daeri|대전광역시 대덕구 송촌동","/daeri/daejeon/daedeok-gu/songchon-dong/","data/naver-regional-focus-tenth-100.json",784,"/sitemap-daeri.xml"],["daeri|대전광역시 동구 용전동","/daeri/daejeon/dong-gu/yongjeon-dong/","data/naver-regional-focus-ninth-100.json",688,"/sitemap-daeri.xml"],["daeri|대전광역시 중구 오류동","/daeri/daejeon/jung-gu/oryu-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1298,"/sitemap-locality-evidence.xml"],["daeri|강원특별자치도 강릉시 홍제동","/daeri/gangwon/gangreung-si/hongje-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1251,"/sitemap-daeri.xml"],["daeri|강원특별자치도 강릉시 포남동","/daeri/gangwon/gangreung-si/ponam-dong/","data/naver-regional-focus-tenth-100.json",788,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten additional Chungcheong, Daejeon and Gangwon locality originals with exact sitemap and live-body checks');
}

{
 const entries=[["daeri|강원특별자치도 강릉시 연곡면","/daeri/gangwon/gangreung-si/yeongok-myeon/","data/naver-regional-focus-twelfth-daeri-100.json",1058,"/sitemap-daeri.xml"],["daeri|광주광역시 북구 용봉동","/daeri/gwangju/buk-gu/yongbong-dong/","data/naver-regional-focus-eighth-100.json",589,"/sitemap-locality-evidence.xml"],["daeri|광주광역시 동구 산수동","/daeri/gwangju/dong-gu/sansu-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1295,"/sitemap-daeri.xml"],["daeri|광주광역시 광산구 신가동","/daeri/gwangju/gwangsan-gu/singa-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1098,"/sitemap-daeri.xml"],["daeri|광주광역시 광산구 우산동","/daeri/gwangju/gwangsan-gu/usan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1293,"/sitemap-daeri.xml"],["daeri|광주광역시 광산구 월곡동","/daeri/gwangju/gwangsan-gu/wolgok-dong/","data/naver-regional-focus-tenth-100.json",782,"/sitemap-daeri.xml"],["daeri|광주광역시 남구 봉선동","/daeri/gwangju/nam-gu/bongseon-dong/","data/naver-regional-focus-ninth-100.json",685,"/sitemap-daeri.xml"],["daeri|광주광역시 서구 쌍촌동","/daeri/gwangju/seo-gu/ssangchon-dong/","data/naver-regional-focus-ninth-100.json",686,"/sitemap-locality-evidence.xml"],["daeri|경상북도 경주시 동천동","/daeri/gyeongbuk/gyeongju-si/dongcheon-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1083,"/sitemap-daeri.xml"],["daeri|경상북도 경주시 용강동","/daeri/gyeongbuk/gyeongju-si/yonggang-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1276,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten Gwangju, Gangneung and Gyeongju locality originals with exact sitemap and live-body checks');
}

{
 const entries=[["daeri|경상북도 경산시 중산동","/daeri/gyeongbuk/gyeongsan-si/jungsan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1277,"/sitemap-daeri.xml"],["daeri|경기도 부천시 원미구 중동","/daeri/gyeonggi/bucheon-si/wonmi-gu/jung-dong/","data/naver-regional-focus-ninth-100.json",681,"/sitemap-locality-evidence.xml"],["daeri|경기도 김포시 풍무동","/daeri/gyeonggi/gimpo-si/pungmu-dong/","data/naver-regional-focus-tenth-100.json",773,"/sitemap-verified-regions.xml"],["daeri|경기도 고양시 일산동구 풍동","/daeri/gyeonggi/goyang-si/ilsandong-gu/pung-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1239,"/sitemap-daeri.xml"],["daeri|경기도 수원시 팔달구 인계동","/daeri/gyeonggi/suwon-si/paldal-gu/ingye-dong/","data/naver-regional-focus-eighth-100.json",577,"/sitemap-locality-evidence.xml"],["daeri|경기도 용인시 기흥구 중동","/daeri/gyeonggi/yongin-si/giheung-gu/jung-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1237,"/sitemap-locality-evidence.xml"],["daeri|경상남도 김해시 진영읍","/daeri/gyeongnam/gimhae-si/jinyeong-eup/","data/naver-regional-focus-twelfth-daeri-100.json",1087,"/sitemap-daeri.xml"],["daeri|경상남도 김해시 삼계동","/daeri/gyeongnam/gimhae-si/samgye-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1283,"/sitemap-daeri.xml"],["daeri|인천광역시 미추홀구 도화동","/daeri/incheon/michuhol-gu/dohwa-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1226,"/sitemap-locality-evidence.xml"],["daeri|인천광역시 미추홀구 용현동","/daeri/incheon/michuhol-gu/yonghyeon-dong/","data/naver-regional-focus-ninth-100.json",673,"/sitemap-verified-regions.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten Gyeonggi, Incheon and Gyeongsang locality originals with exact sitemap and live-body checks');
}

{
 const entries=[["daeri|제주특별자치도 제주시 노형동","/daeri/jeju/jeju-si/nohyeong-dong/","data/naver-regional-focus-eighth-100.json",600,"/sitemap-daeri.xml"],["daeri|제주특별자치도 제주시 삼도이동","/daeri/jeju/jeju-si/samdoi-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1090,"/sitemap-daeri.xml"],["daeri|제주특별자치도 서귀포시 동홍동","/daeri/jeju/seogwipo-si/donghong-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1288,"/sitemap-daeri.xml"],["daeri|제주특별자치도 서귀포시 성산읍","/daeri/jeju/seogwipo-si/seongsan-eup/","data/naver-regional-focus-twelfth-daeri-100.json",1093,"/sitemap-daeri.xml"],["daeri|전북특별자치도 군산시 조촌동","/daeri/jeonbuk/gunsan-si/jochon-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1267,"/sitemap-daeri.xml"],["daeri|전북특별자치도 군산시 수송동","/daeri/jeonbuk/gunsan-si/susong-dong/","data/naver-regional-focus-tenth-100.json",792,"/sitemap-daeri.xml"],["daeri|전북특별자치도 전주시 덕진구 금암동","/daeri/jeonbuk/jeonju-si/deokjin-gu/geumam-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1073,"/sitemap-verified-regions.xml"],["daeri|전라남도 광양시 광영동","/daeri/jeonnam/gwangyang-si/gwangyeong-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1273,"/sitemap-daeri.xml"],["daeri|전라남도 목포시 상동","/daeri/jeonnam/mokpo-si/sang-dong/","data/naver-regional-focus-eighth-100.json",597,"/sitemap-locality-evidence.xml"],["daeri|전라남도 목포시 산정동","/daeri/jeonnam/mokpo-si/sanjeong-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1075,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten Jeju and Jeolla locality originals with exact sitemap and live-body checks');
}

{
 const entries=[["daeri|전라남도 목포시 연산동","/daeri/jeonnam/mokpo-si/yeonsan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1269,"/sitemap-daeri.xml"],["daeri|서울특별시 강남구 대치동","/daeri/seoul/gangnam-gu/daechi-dong/","data/naver-regional-focus-ninth-100.json",653,"/sitemap-daeri.xml"],["daeri|울산광역시 북구 송정동","/daeri/ulsan/buk-gu/songjeong-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1291,"/sitemap-daeri.xml"],["daeri|울산광역시 남구 옥동","/daeri/ulsan/nam-gu/ok-dong/","data/naver-regional-focus-tenth-100.json",779,"/sitemap-daeri.xml"],["daeri|울산광역시 남구 선암동","/daeri/ulsan/nam-gu/seonam-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1290,"/sitemap-daeri.xml"],["taksong|충청남도 천안시 서북구 두정동","/taksong/chungnam/cheonan-si/seobuk-gu/dujeong-dong/","data/naver-regional-focus-eighth-100.json",543,"/sitemap-locality-evidence.xml"],["taksong|충청남도 공주시 신관동","/taksong/chungnam/gongju-si/singwan-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1162,"/sitemap-taksong.xml"],["taksong|대전광역시 대덕구 송촌동","/taksong/daejeon/daedeok-gu/songchon-dong/","data/naver-regional-focus-tenth-100.json",734,"/sitemap-taksong.xml"],["taksong|대전광역시 동구 용전동","/taksong/daejeon/dong-gu/yongjeon-dong/","data/naver-regional-focus-ninth-100.json",638,"/sitemap-taksong.xml"],["taksong|대전광역시 서구 관저동","/taksong/daejeon/seo-gu/gwanjeo-dong/","data/naver-regional-focus-eighth-100.json",541,"/sitemap-taksong.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten Ulsan, Seoul, Jeonnam and Chungcheong locality originals with exact sitemap and live-body checks');
}

{
 const entries=[["taksong|강원특별자치도 동해시 송정동","/taksong/gangwon/donghae-si/songjeong-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1361,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 강릉시 포남동","/taksong/gangwon/gangreung-si/ponam-dong/","data/naver-regional-focus-tenth-100.json",738,"/sitemap-taksong.xml"],["taksong|광주광역시 동구 산수동","/taksong/gwangju/dong-gu/sansu-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1195,"/sitemap-taksong.xml"],["taksong|광주광역시 광산구 월곡동","/taksong/gwangju/gwangsan-gu/wolgok-dong/","data/naver-regional-focus-tenth-100.json",732,"/sitemap-taksong.xml"],["taksong|광주광역시 남구 봉선동","/taksong/gwangju/nam-gu/bongseon-dong/","data/naver-regional-focus-ninth-100.json",635,"/sitemap-taksong.xml"],["taksong|광주광역시 서구 쌍촌동","/taksong/gwangju/seo-gu/ssangchon-dong/","data/naver-regional-focus-ninth-100.json",636,"/sitemap-locality-evidence.xml"],["taksong|경상북도 경주시 충효동","/taksong/gyeongbuk/gyeongju-si/chunghyo-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1384,"/sitemap-taksong.xml"],["taksong|경상북도 경주시 황성동","/taksong/gyeongbuk/gyeongju-si/hwangseong-dong/","data/naver-regional-focus-tenth-100.json",745,"/sitemap-taksong.xml"],["taksong|경상북도 경주시 용강동","/taksong/gyeongbuk/gyeongju-si/yonggang-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1176,"/sitemap-taksong.xml"],["taksong|경상북도 경산시 중산동","/taksong/gyeongbuk/gyeongsan-si/jungsan-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1177,"/sitemap-taksong.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten Gangwon, Gwangju and Gyeongbuk transfer locality originals with exact sitemap and live-body checks');
}

{
 const entries=[["taksong|경기도 수원시 영통구 하동","/taksong/gyeonggi/suwon-si/yeongtong-gu/ha-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1132,"/sitemap-locality-evidence.xml"],["taksong|경상남도 김해시 삼계동","/taksong/gyeongnam/gimhae-si/samgye-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1183,"/sitemap-taksong.xml"],["taksong|제주특별자치도 제주시 화북일동","/taksong/jeju/jeju-si/hwabukil-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1186,"/sitemap-taksong.xml"],["taksong|울산광역시 남구 선암동","/taksong/ulsan/nam-gu/seonam-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1190,"/sitemap-taksong.xml"],["daeri|제주특별자치도 제주시 화북일동","/daeri/jeju/jeju-si/hwabukil-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1286,"/sitemap-daeri.xml"],["taksong|경기도 고양시 덕양구 성사동","/taksong/gyeonggi/goyang-si/deokyang-gu/seongsa-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1346,"/sitemap-taksong.xml"],["taksong|전북특별자치도 군산시 미장동","/taksong/jeonbuk/gunsan-si/mijang-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1375,"/sitemap-taksong.xml"],["daeri|경기도 고양시 덕양구 성사동","/daeri/gyeonggi/goyang-si/deokyang-gu/seongsa-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1446,"/sitemap-daeri.xml"],["daeri|충청남도 아산시 모종동","/daeri/chungnam/asan-si/mojong-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1470,"/sitemap-daeri.xml"],["daeri|경상북도 경주시 충효동","/daeri/gyeongbuk/gyeongju-si/chunghyo-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1484,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten Gyeonggi, Gyeongnam, Ulsan, Jeju, Jeonbuk, Chungnam and Gyeongbuk locality originals with exact sitemap and live-body checks');
}

{
 const entries=[["taksong|경기도 안성시 공도읍","/taksong/gyeonggi/anseong-si/gongdo-eup/","data/naver-regional-focus-ninth-100.json",630,"/sitemap-locality-evidence.xml"],["taksong|경기도 부천시 원미구 중동","/taksong/gyeonggi/bucheon-si/wonmi-gu/jung-dong/","data/naver-regional-focus-ninth-100.json",631,"/sitemap-verified-regions.xml"],["taksong|경기도 수원시 영통구 망포동","/taksong/gyeonggi/suwon-si/yeongtong-gu/mangpo-dong/","data/naver-regional-focus-ninth-100.json",625,"/sitemap-locality-evidence.xml"],["taksong|경기도 용인시 기흥구 동백동","/taksong/gyeonggi/yongin-si/giheung-gu/dongbaek-dong/","data/naver-regional-focus-ninth-100.json",628,"/sitemap-locality-evidence.xml"],["taksong|인천광역시 연수구 옥련동","/taksong/incheon/yeonsu-gu/okryeon-dong/","data/naver-regional-focus-ninth-100.json",621,"/sitemap-verified-regions.xml"],["taksong|경기도 평택시 비전동","/taksong/gyeonggi/pyeongtaek-si/bijeon-dong/","data/naver-regional-focus-eighth-100.json",536,"/sitemap-locality-evidence.xml"],["taksong|경기도 성남시 분당구 판교동","/taksong/gyeonggi/seongnam-si/bundang-gu/pangyo-dong/","data/naver-regional-focus-eighth-100.json",531,"/sitemap-locality-evidence.xml"],["taksong|경기도 수원시 권선구 금곡동","/taksong/gyeonggi/suwon-si/gwonseon-gu/geumgok-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1133,"/sitemap-locality-evidence.xml"],["taksong|경상남도 함양군 마천면","/taksong/gyeongnam/hamyang-gun/macheon-myeon/","data/naver-regional-focus-tenth-100.json",749,"/sitemap-locality-evidence.xml"],["taksong|인천광역시 영종구 운남동","/taksong/incheon/yeongjong-gu/unnam-dong/","data/naver-regional-focus-tenth-100.json",718,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,handover:'earlier guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 const places=require('../data/sitemap-owned-location-references.json');
 for(const [identity,route,file,id,owner] of entries){
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  assert.ok(row.topic.length>=13&&row.pickup.length>=80&&row.handover.length>=75);
  assert.ok(places[identity]?.source);
  assert.equal(map.get(identity),route);
  assert.equal(owners[route],owner);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>require('../'+f)));
 }
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:currentDocuments,currentDocuments,priorityHrefMap:map}),[]);
 console.log('PASS: ten priority Gyeonggi, Incheon and Jirisan transfer originals with exact sitemap and live-body checks');
}

{
 const entries=[["taksong|경상북도 구미시","/taksong/gyeongbuk/gumi-si/","data/naver-regional-focus-next-50.json",74,"/sitemap-verified-regions.xml"],["taksong|경상북도 문경시","/taksong/gyeongbuk/mungyeong-si/","data/naver-regional-focus-fifth-taksong-50.json",242,"/sitemap-verified-regions.xml"],["taksong|경상북도 영천시","/taksong/gyeongbuk/yeongcheon-si/","data/naver-regional-focus-fourth-50.json",178,"/sitemap-localities-city.xml"],["taksong|경상북도 영덕군","/taksong/gyeongbuk/yeongdeok-gun/","data/naver-regional-focus-fifth-taksong-50.json",244,"/sitemap-verified-regions.xml"],["taksong|경상북도 영주시","/taksong/gyeongbuk/yeongju-si/","data/naver-regional-focus-fourth-50.json",177,"/sitemap-localities-city.xml"],["taksong|경기도 안산시","/taksong/gyeonggi/ansan-si/","data/naver-regional-focus-third-50.json",110,"/sitemap-verified-regions.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const docs=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const before=Object.fromEntries(files.map(f=>[f,{...docs[f],priority:docs[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,pickup:'prior guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 assert.deepEqual(changedPaths(files,'',{previousDocuments:before,currentDocuments:docs,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:docs,currentDocuments:docs,priorityHrefMap:map}),[]);
 const {editorialRecoveryTargets}=require('../scripts/indexnow-notify');
 const manifest={sourceRevision:'ad30d8513de0ccae635179ff124356acfd8abdc0',identities:entries.slice(3).map(e=>e[0])};
 const load=(file,side)=>side==='before'?before[file]:docs[file];
 assert.deepEqual([...editorialRecoveryTargets(manifest,load,owners).keys()],entries.slice(3).map(e=>e[1]));
 assert.throws(()=>editorialRecoveryTargets(manifest,f=>docs[f],owners),/unchanged, missing or stale/);
 assert.throws(()=>editorialRecoveryTargets(manifest,load,{...owners,[entries[4][1]]:'/sitemap-priority.xml'}),/unique reviewed sitemap owner/);
 console.log('PASS: six exact reviewed transfer routes and bounded city-sitemap recovery');
}

{
 const entries=[["taksong|강원특별자치도 화천군","/taksong/gangwon/hwacheon-gun/","data/naver-regional-focus-fifth-taksong-50.json",221,"/sitemap-localities-county.xml"],["taksong|경상북도 칠곡군","/taksong/gyeongbuk/chilgok-gun/","data/naver-regional-focus-fifth-taksong-50.json",241,"/sitemap-localities-county.xml"],["taksong|광주광역시 광산구 수완동","/taksong/gwangju/gwangsan-gu/suwan-dong/","data/naver-regional-focus-seventh-100.json",420,"/sitemap-taksong.xml"],["taksong|충청남도 논산시","/taksong/chungnam/nonsan-si/","data/naver-regional-focus-fourth-50.json",161,"/sitemap-chungnam-port-guides.xml"],["taksong|충청남도 홍성군","/taksong/chungnam/hongseong-gun/","data/naver-regional-focus-fourth-50.json",163,"/sitemap-chungnam-port-guides.xml"],["taksong|충청남도 예산군","/taksong/chungnam/yesan-gun/","data/naver-regional-focus-fourth-50.json",164,"/sitemap-chungnam-port-guides.xml"],["taksong|충청남도 금산군","/taksong/chungnam/geumsan-gun/","data/naver-regional-focus-fifth-taksong-50.json",228,"/sitemap-chungnam-port-guides.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const docs=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const keys=new Set(entries.map(e=>e[0]));
 const before=Object.fromEntries(files.map(f=>[f,{...docs[f],priority:docs[f].priority.map(row=>keys.has(row.kind+'|'+row.region)?{...row,bookingBody:{...row.bookingBody,pickup:'prior guide'}}:row)}]));
 const map=extendReviewedLocalities(new Map(),owners);
 assert.deepEqual(changedPaths(files,'',{previousDocuments:before,currentDocuments:docs,priorityHrefMap:map}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:docs,currentDocuments:docs,priorityHrefMap:map}),[]);
 const {editorialRecoveryTargets}=require('../scripts/indexnow-notify');
 for(const [revision,group] of [['6c25e6fbb269cb3aff465e51143094721dd8b4f2',entries.slice(0,3)],['cd38e892d7d24d8dae10e893119f6f9279ad0324',entries.slice(3)]]){
  const manifest={sourceRevision:revision,identities:group.map(e=>e[0])};
  const load=(file,side)=>side==='before'?before[file]:docs[file];
  assert.deepEqual([...editorialRecoveryTargets(manifest,load,owners).keys()],group.map(e=>e[1]));
  assert.throws(()=>editorialRecoveryTargets(manifest,f=>docs[f],owners),/unchanged, missing or stale/);
  assert.throws(()=>editorialRecoveryTargets(manifest,load,{...owners,[group[0][1]]:'/sitemap-priority.xml'}),/unique reviewed sitemap owner/);
 }
 console.log('PASS: seven exact county, Gwangju and Chungnam transfer URL mappings and bounded recovery');
}

{
 const changed=['route-taksong/courses/nakdonggang/index.html','special/cycling-trail-transport/index.html','special/national-cycling-tour/index.html'];
 const expected=['/route-taksong/courses/nakdonggang/','/special/cycling-trail-transport/','/special/national-cycling-tour/'];
 assert.deepEqual(changedPaths(changed).sort(),expected.sort());
 for(const route of expected)assert.equal(owners[route],'/sitemap-priority.xml');
 assert.deepEqual(changedPaths(['scripts/indexnow-notify.js']),[]);
 console.log('PASS: exact changed Nakdong cycling landing and two hub URLs only');
}

{
 const routes=['/service/long-distance-daeri/','/service/long-distance-taksong/','/special/24-hour-service/'];
 for(const route of routes){
  const html=fs.readFileSync(require('node:path').join(__dirname,'..',route.slice(1)+'index.html'),'utf8');
  const block=html.match(/<body><div id="service-direct-call-20261203"[\s\S]*?<\/div>/)?.[0];
  assert.ok(block&&block.includes('href="tel:18114294"')&&block.includes('누르면 전화 연결')&&block.includes('min-height:88px'),route);
  assert.doesNotMatch(block,/onclick=|target=|javascript:/i);
  assert.ok(owners[route],route+' existing sitemap owner');
 }
 const nightHtml=fs.readFileSync(require('node:path').join(__dirname,'../special/24-hour-service/index.html'),'utf8');
 const block=nightHtml.match(/<section id="night-driver-city-discovery-20261203"[\s\S]*?<\/section>/)?.[0];
 assert.ok(block);
 const cityLinks=[...block.matchAll(/href="(\/daeri\/[^"]+\/)"/g)].map(m=>m[1]);
 assert.equal(cityLinks.length,13);
 assert.equal(new Set(cityLinks).size,13);
 for(const route of cityLinks)assert.ok(owners[route],route+' existing sitemap owner');
 assert.deepEqual(changedPaths(routes.map(route=>route.slice(1)+'index.html')).sort(),routes.sort());
 console.log('PASS: first-screen native phone buttons and thirteen existing night-driver city discovery links');
}

{
 const entries=[["daeri|전라남도 곡성군 곡성읍","/daeri/jeonnam/gokseong-gun/gokseong-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2240,"/sitemap-daeri.xml"],["daeri|전라남도 고흥군 고흥읍","/daeri/jeonnam/goheung-gun/goheung-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2241,"/sitemap-daeri.xml"],["daeri|경상남도 하동군 하동읍","/daeri/gyeongnam/hadong-gun/hadong-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2245,"/sitemap-locality-evidence.xml"],["taksong|전라남도 곡성군 곡성읍","/taksong/jeonnam/gokseong-gun/gokseong-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2140,"/sitemap-taksong.xml"],["taksong|전라남도 고흥군 고흥읍","/taksong/jeonnam/goheung-gun/goheung-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2141,"/sitemap-taksong.xml"],["taksong|경상남도 하동군 하동읍","/taksong/gyeongnam/hadong-gun/hadong-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2145,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const docs=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const ids=new Set(entries.map(e=>e[3]));
 const before=Object.fromEntries(files.map(f=>[f,{...docs[f],priority:docs[f].priority.map(row=>ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,handover:'prior published answer'}}:row)}]));
 assert.deepEqual(changedPaths(files,'',{previousDocuments:before,currentDocuments:docs,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{previousDocuments:docs,currentDocuments:docs,priorityHrefMap:approvedLocalMap}),[]);
 console.log('PASS: six existing southern locality booking answers selected only after actual change');
}

{
 const entries=[["daeri|울산광역시 동구 방어동","/daeri/ulsan/dong-gu/bangeo-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1645,"/sitemap-daeri.xml"],["taksong|울산광역시 동구 방어동","/taksong/ulsan/dong-gu/bangeo-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1545,"/sitemap-taksong.xml"],["daeri|울산광역시 북구 염포동","/daeri/ulsan/buk-gu/yeompo-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2441,"/sitemap-daeri.xml"],["daeri|경상남도 김해시 내동","/daeri/gyeongnam/gimhae-si/nae-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1695,"/sitemap-daeri.xml"],["taksong|경상남도 김해시 내동","/taksong/gyeongnam/gimhae-si/nae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1595,"/sitemap-taksong.xml"]];
 const manifest=require('../data/indexnow-editorial-recovery-20261204-01.json');
 const archived=require('../data/locality-remediation-baseline-805-20261204.json');
 const files=[...new Set(entries.map(e=>e[2]))];
 const docs=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previous=Object.fromEntries(files.map(f=>[f,{...docs[f],priority:docs[f].priority.map(row=>archived.find(old=>old.id===row.id)||row)}]));
 const {editorialRecoveryTargets}=require('../scripts/indexnow-notify');
 const load=(file,side)=>side==='before'?previous[file]:docs[file];
 const recovered=editorialRecoveryTargets(manifest,load,owners);
 assert.deepEqual([...recovered.keys()].sort(),entries.map(e=>e[1]).sort());
 assert.throws(()=>editorialRecoveryTargets(manifest,file=>docs[file],owners),/unchanged, missing or stale/);
 assert.throws(()=>editorialRecoveryTargets({...manifest,identities:[...manifest.identities,'taksong|울산광역시 북구 염포동']},load,owners),/not individually reviewed/);
 assert.deepEqual(changedPaths(['data/indexnow-editorial-recovery-20261204-01.json'],'',{editorialRecovery:recovered}).sort(),entries.map(e=>e[1]).sort());
 console.log('PASS: recover five missed deployed Ulsan and Gimhae locality updates; off-sitemap Yeompo transport excluded');
}

{
 const before='old renderer',after='id="lodging-booking-20261204" id="golf-booking-20261204"';
 const files=['lib/keyword-engine.js','service/golf/index.html'];
 const activitySource={before,after};
 const expected=['/activities/stay/','/daeri/activities/stay/','/taksong/activities/stay/','/activities/golf/','/daeri/activities/golf/','/taksong/activities/golf/','/service/golf/'];
 assert.deepEqual(changedPaths(files,'',{activitySource}).sort(),expected.sort());
 assert.deepEqual(changedPaths(['lib/keyword-engine.js'],'',{activitySource:{before:after,after:after+' unrelated edit'}}),[]);
 assert.deepEqual(changedPaths(['service/golf/index.html']),['/service/golf/']);
 console.log('PASS: seven changed lodging and golf guides only; later unrelated renderer edits excluded');
}

// New December booking content gets seven existing canonical hubs, once, after deployment.
{
 const {seasonalBookingTargets,assertSeasonalBookingBody}=require('../scripts/indexnow-notify');
 const file='lib/year-end-long-distance-20261208.cjs';
 const old='function enhance(html,route){}';
 const now='function seasonalCallNote(now=new Date()){return "";}';
 const options={seasonalSource:{before:old,after:now}};
 const expected=['/','/daeri/','/service/long-distance-daeri/','/service/corporate/','/special/24-hour-service/','/daeri/seoul/gangnam-gu/','/service/long-distance-taksong/'];
 assert.deepEqual(seasonalBookingTargets([file],options),expected);
 assert.deepEqual(changedPaths([file,'server.js'], '',options),expected);
 assert.deepEqual(changedPaths([file], '',{seasonalSource:{before:now,after:now+' // later edit'}}),[]);
 assert.deepEqual(changedPaths(['server.js'], '',options),[]);
 const owner=require('../data/sitemap-url-owners.json');
 expected.forEach(route=>assert.equal(owner[route],route==='/special/24-hour-service/'?'/sitemap.xml':'/sitemap-priority.xml'));
 const html='<section id="year-end-long-distance-20261208"><p>12월 수요일 송년회·망년회 · 오늘 저녁·심야 대리운전 예약</p><a href="tel:18114294">전화</a></section>';
 const focus=html+'<div id="gangnam-national-distance-booking-20261209"><a href="/daeri/seoul/gangnam-gu/">강남</a><a href="/service/long-distance-daeri/">대리운전</a><a href="/service/long-distance-taksong/">탁송</a></div>';
 assert.doesNotThrow(()=>assertSeasonalBookingBody('/daeri/seoul/gangnam-gu/',focus));
 assert.doesNotThrow(()=>assertSeasonalBookingBody('/service/long-distance-daeri/',focus));
 assert.doesNotThrow(()=>assertSeasonalBookingBody('/service/long-distance-taksong/',focus.replace('12월 수요일 송년회·망년회 · 오늘 저녁·심야 대리운전 예약','전국 장거리탁송')));
 assert.throws(()=>assertSeasonalBookingBody('/daeri/seoul/gangnam-gu/',html),/not confirmed live/);
 assert.doesNotThrow(()=>assertSeasonalBookingBody('/',html));
 assert.doesNotThrow(()=>assertSeasonalBookingBody('/',html.replace('수요일 ','')));
 assert.throws(()=>assertSeasonalBookingBody('/daeri/',html.replace('오늘 저녁·심야','일반')),/not confirmed live/);
 assert.throws(()=>assertSeasonalBookingBody('/daeri/',html.replace('tel:18114294','/fare/')),/not confirmed live/);
}

// National driver changes select exactly the canonical whose search metadata changed.
{
 const {assertNationalDaeriBookingBody}=require('../scripts/indexnow-notify');
 const current=require('../data/seo-pages.json');
 const previous={...current,pages:current.pages.map(x=>x.path==='/daeri/'?{...x,title:x.title.replace('·24시','')}:x)};
 const file='data/seo-pages.json',lib='lib/service-keyword-entry.js';
 assert.deepEqual(changedPaths([file,lib],'',{previousDocuments:{[file]:previous},currentDocuments:{[file]:current}}),['/daeri/']);
 const entry=require('../lib/service-keyword-entry');
 const html=entry.intro('daeri');
 assert.doesNotThrow(()=>assertNationalDaeriBookingBody(html));
 assert.throws(()=>assertNationalDaeriBookingBody(entry.intro('taksong')),/not confirmed live/);
 assert.ok(html.indexOf('id="national-service-primary-call-20261209"')<html.indexOf('id="national-daeri-booking-intents-20261210"'));
}

// Ten missed, already deployed Gyeonggi regional changes: no off-sitemap URL or repeated unchanged source.
{
 const manifest=require('../data/indexnow-editorial-recovery-20261210-01.json');
 const {editorialRecoveryTargets,reviewedLocalityTargets,assertReviewedLocalityBody}=require('../scripts/indexnow-notify');
 const owners=require('../data/sitemap-url-owners.json');
 const entries=manifest.identities.map(id=>reviewedLocalityTargets.find(x=>x[0]===id));
 assert.equal(entries.length,10);assert(entries.every(Boolean));
 const docs=Object.fromEntries([...new Set(entries.map(e=>e[2]))].map(f=>[f,require('../'+f)]));
 const previous=Object.fromEntries(Object.entries(docs).map(([f,d])=>[f,{...d,priority:d.priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,topic:'previous guidance',bookingBody:undefined}:row)}]));
 const load=(f,side)=>side==='before'?previous[f]:docs[f];
 const recovered=editorialRecoveryTargets(manifest,load,owners);
 assert.deepEqual([...recovered.keys()],entries.map(e=>e[1]));
 assert.deepEqual(changedPaths(['data/indexnow-editorial-recovery-20261210-01.json'],'',{editorialRecovery:recovered}),entries.map(e=>e[1]));
 assert.throws(()=>editorialRecoveryTargets(manifest,f=>docs[f],owners),/unchanged, missing or stale/);
 assert.throws(()=>editorialRecoveryTargets(manifest,load,{...owners,[entries[0][1]]:'/sitemap-priority.xml'}),/unique reviewed sitemap owner/);
 for(const e of entries)assert.throws(()=>assertReviewedLocalityBody(e[1],'<html>unchanged body</html>',f=>docs[f]),/not deployed/);
}

{
 const {cardDaeriTargets,assertCardDaeriBody}=require('../scripts/indexnow-notify');
 const lib='lib/service-keyword-entry.js',corp='service/corporate/index.html';
 const files=[lib,corp];const read=f=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8');
 const opts={cardSources:{[lib]:{before:'old guide',after:read(lib)},[corp]:{before:'old guide',after:read(corp)}}};
 assert.deepEqual(cardDaeriTargets(files,opts),['/daeri/','/service/corporate/']);
 assert.deepEqual(changedPaths(files,'',opts),['/daeri/','/service/corporate/']);
 assert.deepEqual(cardDaeriTargets(files,{cardSources:{[lib]:{before:read(lib),after:read(lib)},[corp]:{before:read(corp),after:read(corp)}}}),[]);
 const html=require('../lib/service-keyword-entry').enhance('<html><head></head><body><header></header></body></html>','/daeri/');
 assert.doesNotThrow(()=>assertCardDaeriBody('/daeri/',html));assert.doesNotThrow(()=>assertCardDaeriBody('/service/corporate/',read(corp)));
 assert.throws(()=>assertCardDaeriBody('/daeri/','<html>stale</html>'),/not confirmed live/);
 const resolver=require('../lib/keyword-card-expansion');
 for(const q of ['카드대리운전','전국카드대리운전','카드결제대리운전','대리운전카드결제','신용카드대리운전','체크카드대리운전'])assert.equal(resolver.resolve(q).url,'/service/card-daeri/');
 for(const q of ['법인카드대리운전','법인카드결제대리운전','부산법인카드대리운전'])assert.equal(resolver.resolve(q).url,'/service/corporate/');
 const catalog=require('../data/seo-keywords.json');assert.equal(catalog.total,catalog.keywords.length);assert.equal(new Set(catalog.keywords.map(x=>x.keyword)).size,catalog.total);
 assert.ok(html.indexOf('national-service-primary-call-20261209')<html.indexOf('national-card-daeri-20261210'));
}

{
 const manifestFile='data/indexnow-editorial-recovery-20261210-01.json';
 const manifest=require('../'+manifestFile);
 const {reviewedLocalityTargets,cardDaeriTargets}=require('../scripts/indexnow-notify');
 const routes=manifest.identities.map(id=>reviewedLocalityTargets.find(x=>x[0]===id)[1]);
 const lib='lib/service-keyword-entry.js',corp='service/corporate/index.html';
 const opts={editorialRecovery:new Map(routes.map(route=>[route,{}])),cardSources:{[lib]:{before:'old',after:'national-card-daeri-20261210'},[corp]:{before:'old',after:'corporate-card-daeri-20261210'}}};
 const targets=changedPaths([manifestFile,lib,corp],'',opts);
 assert.deepEqual(targets,[...routes,'/daeri/','/service/corporate/']);
 assert.deepEqual(batchUrls(targets).map(batch=>batch.length),[10,2]);
 assert.throws(()=>changedPaths([manifestFile,lib,corp,'service/golf/index.html'],'',opts),/More than ten genuine changed URLs/);
}

{
 const {dec10CompletedTargets,assertDec10CompletedBody}=require('../scripts/indexnow-notify');
 const files=['data/owner-completed-rides-20261210.json','lib/owner-completed-reviews-20261129.cjs','server.js'];
 const expected=['/daeri/','/taksong/','/taksong/types/','/service/long-distance-taksong/'];
 assert.deepEqual(dec10CompletedTargets(files,{dec10NewFile:true}),expected);
 assert.deepEqual(changedPaths(files,'',{dec10NewFile:true}),expected);
 assert.deepEqual(dec10CompletedTargets(files,{dec10NewFile:false}),[]);
 assert.deepEqual(dec10CompletedTargets(files.slice(0,1),{dec10NewFile:true}),[]);
 const phone='<a href="tel:18114294">예약</a>';
 const sample=(id,body)=>'<section id="'+id+'">'+body+'</section>'+phone;
 assert.doesNotThrow(()=>assertDec10CompletedBody('/daeri/',sample('owner-completed-daeri-20261129','2026-12-10')));
 assert.doesNotThrow(()=>assertDec10CompletedBody('/taksong/',sample('owner-completed-taksong-20261129','2026-12-10 1톤탁송 후기')));
 for(const p of expected.slice(2))assert.doesNotThrow(()=>assertDec10CompletedBody(p,sample('service-completed-examples','1톤탁송 후기 466.1km 5톤탁송 후기 147.5km')));
 for(const p of expected)assert.throws(()=>assertDec10CompletedBody(p,'<html>stale</html>'),/not confirmed live/);
}

{
 const {reviewedLocalityTargets,extendReviewedLocalities,assertReviewedLocalityBody}=require('../scripts/indexnow-notify');
 const owners=require('../data/sitemap-url-owners.json');
 const targets=reviewedLocalityTargets.slice(-10);
 assert.equal(targets.length,10);
 assert.equal(targets.filter(e=>e[4]==='/sitemap-locality-evidence.xml').length,7);
 assert.equal(targets.filter(e=>e[4]==='/sitemap-taksong.xml').length,3);
 const currentDocuments=Object.fromEntries([...new Set(targets.map(e=>e[2]))].map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(Object.entries(currentDocuments).map(([f,d])=>[f,{...d,priority:d.priority.map(x=>targets.some(e=>e[2]===f&&e[3]===x.id)?{...x,bookingBody:{...x.bookingBody,pickup:'previous reviewed guide'}}:x)}]));
 const opts={currentDocuments,previousDocuments,priorityHrefMap:extendReviewedLocalities(new Map(),owners)};
 assert.deepEqual(changedPaths(Object.keys(currentDocuments),'',opts).sort(),targets.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(Object.keys(currentDocuments),'',{...opts,previousDocuments:currentDocuments}),[]);
 for(const [identity,route,file,id,owner] of targets){
  assert.equal(owners[route],owner);
  const row=currentDocuments[file].priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.equal(row.pickup,row.bookingBody.pickup);assert.equal(row.handover,row.bookingBody.handover);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,f=>currentDocuments[f]));
  assert.throws(()=>assertReviewedLocalityBody(route,'stale HTML',f=>currentDocuments[f]),/not deployed/);
 }
}

// Dec 10: only six changed owned Gyeonggi driver canonicals, no repeat requests.
{
 const entries=[["daeri|경기도 양평군 서종면","/daeri/gyeonggi/yangpyeong-gun/seojong-myeon/","data/naver-regional-focus-fifteenth-daeri-100.json",1663,"/sitemap-locality-evidence.xml"],["daeri|경기도 양평군 강하면","/daeri/gyeonggi/yangpyeong-gun/gangha-myeon/","data/naver-regional-focus-eighteenth-daeri-100.json",2220,"/sitemap-locality-evidence.xml"],["daeri|경기도 여주시 강천면","/daeri/gyeonggi/yeoju-si/gangcheon-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2461,"/sitemap-locality-evidence.xml"],["daeri|경기도 여주시 교동","/daeri/gyeonggi/yeoju-si/gyo-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2654,"/sitemap-locality-evidence.xml"],["daeri|경기도 연천군 중면","/daeri/gyeonggi/yeoncheon-gun/jung-myeon/","data/naver-regional-focus-seventeenth-daeri-100.json",2058,"/sitemap-locality-evidence.xml"],["daeri|경기도 연천군 연천읍","/daeri/gyeonggi/yeoncheon-gun/yeoncheon-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2226,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: six changed owned Gyeongnam driver canonicals only.
{
 const entries=[["daeri|경상남도 창원시 의창구 북면","/daeri/gyeongnam/changwon-si/uichang-gu/buk-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2490,"/sitemap-locality-evidence.xml"],["daeri|경상남도 김해시 한림면","/daeri/gyeongnam/gimhae-si/hanrim-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2694,"/sitemap-locality-evidence.xml"],["daeri|경상남도 김해시 이동","/daeri/gyeongnam/gimhae-si/i-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1894,"/sitemap-daeri.xml"],["daeri|경상남도 밀양시 상동면","/daeri/gyeongnam/milyang-si/sangdong-myeon/","data/naver-regional-focus-seventeenth-daeri-100.json",2092,"/sitemap-locality-evidence.xml"],["daeri|경상남도 통영시 중앙동","/daeri/gyeongnam/tongyeong-si/jungang-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1892,"/sitemap-locality-evidence.xml"],["daeri|경상남도 양산시 동면","/daeri/gyeongnam/yangsan-si/dong-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2489,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: ten changed owned Incheon driver canonicals only.
{
 const entries=[["daeri|인천광역시 부평구 일신동","/daeri/incheon/bupyeong-gu/ilsin-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1831,"/sitemap-locality-evidence.xml"],["daeri|인천광역시 검단구 불로동","/daeri/incheon/geomdan-gu/bulro-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2028,"/sitemap-daeri.xml"],["daeri|인천광역시 검단구 오류동","/daeri/incheon/geomdan-gu/oryu-dong/","data/naver-regional-focus-eighteenth-daeri-100.json",2211,"/sitemap-daeri.xml"],["daeri|인천광역시 계양구 박촌동","/daeri/incheon/gyeyang-gu/bakchon-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2425,"/sitemap-daeri.xml"],["daeri|인천광역시 남동구 도림동","/daeri/incheon/namdong-gu/dorim-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2427,"/sitemap-locality-evidence.xml"],["daeri|인천광역시 제물포구 경동","/daeri/incheon/jemulpo-gu/gyeong-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2428,"/sitemap-locality-evidence.xml"],["daeri|인천광역시 미추홀구 문학동","/daeri/incheon/michuhol-gu/munhak-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2429,"/sitemap-locality-evidence.xml"],["daeri|인천광역시 제물포구 송림동","/daeri/incheon/jemulpo-gu/songrim-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2626,"/sitemap-locality-evidence.xml"],["daeri|인천광역시 계양구 갈현동","/daeri/incheon/gyeyang-gu/galhyeon-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2627,"/sitemap-daeri.xml"],["daeri|인천광역시 남동구 수산동","/daeri/incheon/namdong-gu/susan-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2628,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: ten changed owned Jeju and Jeonbuk driver canonicals only.
{
 const entries=[["daeri|제주특별자치도 제주시 오등동","/daeri/jeju/jeju-si/odeung-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1900,"/sitemap-locality-evidence.xml"],["daeri|제주특별자치도 제주시 영평동","/daeri/jeju/jeju-si/yeongpyeong-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2100,"/sitemap-locality-evidence.xml"],["daeri|제주특별자치도 제주시 용강동","/daeri/jeju/jeju-si/yonggang-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1699,"/sitemap-daeri.xml"],["daeri|제주특별자치도 서귀포시 안덕면","/daeri/jeju/seogwipo-si/andeok-myeon/","data/naver-regional-focus-sixteenth-daeri-100.json",1899,"/sitemap-daeri.xml"],["daeri|제주특별자치도 서귀포시 남원읍","/daeri/jeju/seogwipo-si/namwon-eup/","data/naver-regional-focus-sixteenth-daeri-100.json",1898,"/sitemap-daeri.xml"],["daeri|전북특별자치도 김제시 검산동","/daeri/jeonbuk/gimje-si/geomsan-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1883,"/sitemap-daeri.xml"],["daeri|전북특별자치도 고창군 고창읍","/daeri/jeonbuk/gochang-gun/gochang-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2237,"/sitemap-daeri.xml"],["daeri|전북특별자치도 고창군 무장면","/daeri/jeonbuk/gochang-gun/mujang-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2683,"/sitemap-daeri.xml"],["daeri|전북특별자치도 임실군 임실읍","/daeri/jeonbuk/imsil-gun/imsil-eup/","data/naver-regional-focus-nineteenth-daeri-100.json",2480,"/sitemap-locality-evidence.xml"],["daeri|전북특별자치도 진안군 주천면","/daeri/jeonbuk/jinan-gun/jucheon-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2482,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10 recovery: five deployed PR #1002 edits skipped by earlier notifier.
{
 const manifest=require('../data/indexnow-editorial-recovery-20261210-02.json');
 const entries=[["daeri|경기도 성남시 분당구 금곡동","/daeri/gyeonggi/seongnam-si/bundang-gu/geumgok-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2049,"/sitemap-locality-evidence.xml"],["daeri|경기도 오산시 탑동","/daeri/gyeonggi/osan-si/tap-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2059,"/sitemap-locality-evidence.xml"],["daeri|경기도 양주시 백석읍","/daeri/gyeonggi/yangju-si/baekseok-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2225,"/sitemap-locality-evidence.xml"],["daeri|경기도 양주시 은현면","/daeri/gyeonggi/yangju-si/eunhyeon-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2460,"/sitemap-locality-evidence.xml"],["daeri|경기도 시흥시 계수동","/daeri/gyeonggi/siheung-si/gyesu-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2659,"/sitemap-locality-evidence.xml"]];
 const {editorialRecoveryTargets}=require('../scripts/indexnow-notify');
 const files=[...new Set(entries.map(e=>e[2]))];
 const docs=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const before=Object.fromEntries(files.map(f=>[f,{...docs[f],priority:docs[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous guidance'}}:row)}]));
 const load=(f,side)=>side==='before'?before[f]:docs[f];
 const recovered=editorialRecoveryTargets(manifest,load,owners);
 assert.deepEqual([...recovered.keys()],entries.map(e=>e[1]));
 assert.deepEqual(changedPaths(['data/indexnow-editorial-recovery-20261210-02.json'],'',{editorialRecovery:recovered}),entries.map(e=>e[1]));
 assert.throws(()=>editorialRecoveryTargets(manifest,f=>docs[f],owners),/unchanged, missing or stale/);
}

// Dec 10: ten changed owned southern and Seoul driver canonicals only.
{
 const entries=[["daeri|전북특별자치도 남원시 도통동","/daeri/jeonbuk/namwon-si/dotong-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1884,"/sitemap-daeri.xml"],["daeri|전북특별자치도 남원시 산내면","/daeri/jeonbuk/namwon-si/sannae-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2682,"/sitemap-daeri.xml"],["daeri|전북특별자치도 남원시 운봉읍","/daeri/jeonbuk/namwon-si/unbong-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2238,"/sitemap-daeri.xml"],["daeri|전라남도 담양군 담양읍","/daeri/jeonnam/damyang-gun/damyang-eup/","data/naver-regional-focus-seventeenth-daeri-100.json",2087,"/sitemap-daeri.xml"],["daeri|전라남도 목포시 양동","/daeri/jeonnam/mokpo-si/yang-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1887,"/sitemap-locality-evidence.xml"],["daeri|서울특별시 동작구 신대방동","/daeri/seoul/dongjak-gu/sindaebang-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1808,"/sitemap-locality-evidence.xml"],["daeri|서울특별시 은평구 역촌동","/daeri/seoul/eunpyeong-gu/yeokchon-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1807,"/sitemap-locality-evidence.xml"],["daeri|서울특별시 강북구 수유동","/daeri/seoul/gangbuk-gu/suyu-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1804,"/sitemap-daeri.xml"],["daeri|서울특별시 강동구 상일동","/daeri/seoul/gangdong-gu/sangil-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2605,"/sitemap-daeri.xml"],["daeri|서울특별시 구로구 궁동","/daeri/seoul/guro-gu/gung-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2007,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: six changed owned capital-area transport canonicals only.
{
 const entries=[["taksong|서울특별시 양천구 신정동","/taksong/seoul/yangcheon-gu/sinjeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1507,"/sitemap-locality-evidence.xml"],["taksong|서울특별시 강북구 미아동","/taksong/seoul/gangbuk-gu/mia-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1508,"/sitemap-taksong.xml"],["taksong|인천광역시 부평구 부개동","/taksong/incheon/bupyeong-gu/bugae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1530,"/sitemap-verified-regions.xml"],["taksong|서울특별시 용산구 이촌동","/taksong/seoul/yongsan-gu/ichon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1709,"/sitemap-locality-evidence.xml"],["taksong|인천광역시 검단구 마전동","/taksong/incheon/geomdan-gu/majeon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1728,"/sitemap-taksong.xml"],["taksong|인천광역시 남동구 운연동","/taksong/incheon/namdong-gu/unyeon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1730,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Require exact transport identity, owner and BOTH live booking paragraphs.
{
 const {assertReviewedLocalityBody,reviewedLocalityFeedUrls}=require('../scripts/indexnow-notify');
 const ids=new Set([1507,1508,1530,1709,1728,1730]);
 const entries=reviewedLocalityTargets.filter(([identity,,file,id])=>identity.startsWith('taksong|')&&ids.has(id)&&/-(fifteenth|sixteenth)-taksong-100\.json$/.test(file));
 assert.equal(entries.length,6);
 const load=file=>require('../'+file);
 const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 for(const [identity,route,file,id,owner] of entries){
  const row=load(file).priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  assert.ok(row?.bookingBody?.pickup&&row.bookingBody.handover);
  assert.equal(owners[route],owner);
  assert.equal(row.pickup,row.bookingBody.pickup);
  assert.equal(row.handover,row.bookingBody.handover);
  const url='https://jeongukdaeri.kr'+route;
  assert.deepEqual(reviewedLocalityFeedUrls([route],owners,owner,'<urlset><url><loc>'+url+'</loc></url></urlset>'),[url]);
  assert.throws(()=>reviewedLocalityFeedUrls([route],owners,owner,'<urlset></urlset>'),/missing from live sitemap/);
  const pickup=escape(row.bookingBody.pickup),handover=escape(row.bookingBody.handover);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,'<p>'+pickup+'</p><p>'+handover+'</p>',load));
  assert.throws(()=>assertReviewedLocalityBody(route,'<p>'+pickup+'</p>',load),/body not deployed/);
  assert.throws(()=>assertReviewedLocalityBody(route,'<p>'+handover+'</p>',load),/body not deployed/);
 }
}

// Dec 10: eight changed owned capital-area distance transport canonicals only.
{
 const entries=[["taksong|경기도 양평군 서종면","/taksong/gyeonggi/yangpyeong-gun/seojong-myeon/","data/naver-regional-focus-fifteenth-taksong-100.json",1563,"/sitemap-locality-evidence.xml"],["taksong|서울특별시 광진구 능동","/taksong/seoul/gwangjin-gu/neung-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1510,"/sitemap-locality-evidence.xml"],["taksong|경기도 시흥시 화정동","/taksong/gyeonggi/siheung-si/hwajeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1560,"/sitemap-locality-evidence.xml"],["taksong|경기도 과천시 관문동","/taksong/gyeonggi/gwacheon-si/gwanmun-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1570,"/sitemap-locality-evidence.xml"],["taksong|경기도 안산시 단원구 화정동","/taksong/gyeonggi/ansan-si/danwon-gu/hwajeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1561,"/sitemap-locality-evidence.xml"],["taksong|서울특별시 서대문구 홍제동","/taksong/seoul/seodaemun-gu/hongje-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1706,"/sitemap-locality-evidence.xml"],["taksong|서울특별시 동작구 신대방동","/taksong/seoul/dongjak-gu/sindaebang-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1708,"/sitemap-locality-evidence.xml"],["taksong|서울특별시 중구 초동","/taksong/seoul/jung-gu/cho-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1710,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: six changed owned Ulsan driver canonicals only.
{
 const entries=[["daeri|울산광역시 북구 명촌동","/daeri/ulsan/buk-gu/myeongchon-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2043,"/sitemap-daeri.xml"],["daeri|울산광역시 북구 연암동","/daeri/ulsan/buk-gu/yeonam-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1843,"/sitemap-daeri.xml"],["daeri|울산광역시 중구 성안동","/daeri/ulsan/jung-gu/seongan-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2042,"/sitemap-locality-evidence.xml"],["daeri|울산광역시 울주군 온양읍","/daeri/ulsan/ulju-gun/onyang-eup/","data/naver-regional-focus-sixteenth-daeri-100.json",1842,"/sitemap-locality-evidence.xml"],["daeri|울산광역시 울주군 삼남읍","/daeri/ulsan/ulju-gun/samnam-eup/","data/naver-regional-focus-seventeenth-daeri-100.json",2041,"/sitemap-locality-evidence.xml"],["daeri|울산광역시 울주군 서생면","/daeri/ulsan/ulju-gun/seosaeng-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2640,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Chungbuk transport canonicals only.
{
 const entries=[["taksong|충청북도 보은군 보은읍","/taksong/chungbuk/boeun-gun/boeun-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2373,"/sitemap-taksong.xml"],["taksong|충청북도 청주시 흥덕구 강내면","/taksong/chungbuk/cheongju-si/heungdeok-gu/gangnae-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2372,"/sitemap-locality-evidence.xml"],["taksong|충청북도 청주시 흥덕구 송정동","/taksong/chungbuk/cheongju-si/heungdeok-gu/songjeong-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1777,"/sitemap-locality-evidence.xml"],["taksong|충청북도 충주시 직동","/taksong/chungbuk/chungju-si/jik-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2572,"/sitemap-locality-evidence.xml"],["taksong|충청북도 충주시 목행동","/taksong/chungbuk/chungju-si/mokhaeng-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1778,"/sitemap-locality-evidence.xml"],["taksong|충청북도 충주시 문화동","/taksong/chungbuk/chungju-si/munhwa-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1977,"/sitemap-locality-evidence.xml"],["taksong|충청북도 음성군 음성읍","/taksong/chungbuk/eumseong-gun/eumseong-eup/","data/naver-regional-focus-fifteenth-taksong-100.json",1580,"/sitemap-taksong.xml"],["taksong|충청북도 음성군 감곡면","/taksong/chungbuk/eumseong-gun/gamgok-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2375,"/sitemap-taksong.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Chungcheong service transport canonicals only.
{
 const entries=[["taksong|충청북도 음성군 금왕읍","/taksong/chungbuk/eumseong-gun/geumwang-eup/","data/naver-regional-focus-seventeenth-taksong-100.json",1976,"/sitemap-taksong.xml"],["taksong|충청북도 제천시 교동","/taksong/chungbuk/jecheon-si/gyo-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1978,"/sitemap-locality-evidence.xml"],["taksong|충청북도 진천군 광혜원면","/taksong/chungbuk/jincheon-gun/gwanghyewon-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2374,"/sitemap-locality-evidence.xml"],["taksong|충청북도 영동군 영동읍","/taksong/chungbuk/yeongdong-gun/yeongdong-eup/","data/naver-regional-focus-twentieth-taksong-100.json",2574,"/sitemap-taksong.xml"],["taksong|충청남도 아산시 인주면","/taksong/chungnam/asan-si/inju-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1781,"/sitemap-locality-evidence.xml"],["taksong|충청남도 아산시 남동","/taksong/chungnam/asan-si/nam-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2578,"/sitemap-locality-evidence.xml"],["taksong|충청남도 보령시 대천동","/taksong/chungnam/boryeong-si/daecheon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1780,"/sitemap-taksong.xml"],["taksong|충청남도 천안시 서북구 성거읍","/taksong/chungnam/cheonan-si/seobuk-gu/seonggeo-eup/","data/naver-regional-focus-seventeenth-taksong-100.json",1979,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Chungnam and Daejeon transport canonicals only.
{
 const entries=[["taksong|충청남도 금산군 금산읍","/taksong/chungnam/geumsan-gun/geumsan-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2379,"/sitemap-taksong.xml"],["taksong|충청남도 공주시 교동","/taksong/chungnam/gongju-si/gyo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2577,"/sitemap-taksong.xml"],["taksong|충청남도 공주시 유구읍","/taksong/chungnam/gongju-si/yugu-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2378,"/sitemap-taksong.xml"],["taksong|충청남도 계룡시 금암동","/taksong/chungnam/gyeryong-si/geumam-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2579,"/sitemap-taksong.xml"],["taksong|충청남도 논산시 내동","/taksong/chungnam/nonsan-si/nae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1582,"/sitemap-taksong.xml"],["taksong|충청남도 서산시 장동","/taksong/chungnam/seosan-si/jang-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1583,"/sitemap-locality-evidence.xml"],["taksong|충청남도 예산군 예산읍","/taksong/chungnam/yesan-gun/yesan-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2377,"/sitemap-locality-evidence.xml"],["taksong|대전광역시 대덕구 법동","/taksong/daejeon/daedeok-gu/beop-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2115,"/sitemap-taksong.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Daejeon transport canonicals only.
{
 const entries=[["taksong|대전광역시 대덕구 대화동","/taksong/daejeon/daedeok-gu/daehwa-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1541,"/sitemap-taksong.xml"],["taksong|대전광역시 대덕구 오정동","/taksong/daejeon/daedeok-gu/ojeong-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1940,"/sitemap-taksong.xml"],["taksong|대전광역시 대덕구 신탄진동","/taksong/daejeon/daedeok-gu/sintanjin-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1740,"/sitemap-taksong.xml"],["taksong|대전광역시 동구 대동","/taksong/daejeon/dong-gu/dae-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2116,"/sitemap-taksong.xml"],["taksong|대전광역시 동구 가오동","/taksong/daejeon/dong-gu/gao-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2337,"/sitemap-taksong.xml"],["taksong|대전광역시 동구 가양동","/taksong/daejeon/dong-gu/gayang-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1939,"/sitemap-taksong.xml"],["taksong|대전광역시 중구 금동","/taksong/daejeon/jung-gu/geum-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2338,"/sitemap-locality-evidence.xml"],["taksong|대전광역시 중구 중촌동","/taksong/daejeon/jung-gu/jungchon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1739,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Daejeon and Gangwon transport canonicals only.
{
 const entries=[["taksong|대전광역시 중구 문화동","/taksong/daejeon/jung-gu/munhwa-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2538,"/sitemap-locality-evidence.xml"],["taksong|대전광역시 서구 도안동","/taksong/daejeon/seo-gu/doan-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1938,"/sitemap-taksong.xml"],["taksong|대전광역시 유성구 노은동","/taksong/daejeon/yuseong-gu/noeun-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1540,"/sitemap-locality-evidence.xml"],["taksong|대전광역시 유성구 상대동","/taksong/daejeon/yuseong-gu/sangdae-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1738,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 철원군 서면","/taksong/gangwon/cheolwon-gun/seo-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1771,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 춘천시 서면","/taksong/gangwon/chuncheon-si/seo-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1972,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 동해시 이도동","/taksong/gangwon/donghae-si/ido-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1970,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 동해시 내동","/taksong/gangwon/donghae-si/nae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1577,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: four changed owned Seoul and Yeongam designated-driver canonicals only.
{
 const entries=[["daeri|서울특별시 중구 다동","/daeri/seoul/jung-gu/da-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1609,"/sitemap-locality-evidence.xml"],["daeri|전라남도 영암군 삼호읍","/daeri/jeonnam/yeongam-gun/samho-eup/","data/naver-regional-focus-fifteenth-daeri-100.json",1689,"/sitemap-locality-evidence.xml"],["daeri|서울특별시 중구 정동","/daeri/seoul/jung-gu/jeong-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2005,"/sitemap-locality-evidence.xml"],["daeri|서울특별시 마포구 중동","/daeri/seoul/mapo-gu/jung-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2010,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Gangwon transport canonicals only.
{
 const entries=[["taksong|강원특별자치도 강릉시 강문동","/taksong/gangwon/gangreung-si/gangmun-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1968,"/sitemap-taksong.xml"],["taksong|강원특별자치도 강릉시 학동","/taksong/gangwon/gangreung-si/hak-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1774,"/sitemap-taksong.xml"],["taksong|강원특별자치도 강릉시 저동","/taksong/gangwon/gangreung-si/jeo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2569,"/sitemap-taksong.xml"],["taksong|강원특별자치도 고성군 간성읍","/taksong/gangwon/goseong-gun/ganseong-eup/","data/naver-regional-focus-fifteenth-taksong-100.json",1573,"/sitemap-taksong.xml"],["taksong|강원특별자치도 고성군 거진읍","/taksong/gangwon/goseong-gun/geojin-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2368,"/sitemap-taksong.xml"],["taksong|강원특별자치도 횡성군 횡성읍","/taksong/gangwon/hoengseong-gun/hoengseong-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2364,"/sitemap-verified-regions.xml"],["taksong|강원특별자치도 정선군 정선읍","/taksong/gangwon/jeongseon-gun/jeongseon-eup/","data/naver-regional-focus-twentieth-taksong-100.json",2564,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 평창군 진부면","/taksong/gangwon/pyeongchang-gun/jinbu-myeon/","data/naver-regional-focus-eighteenth-taksong-100.json",2131,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Gangwon and Gwangju transport canonicals only.
{
 const entries=[["taksong|강원특별자치도 삼척시 정상동","/taksong/gangwon/samcheok-si/jeongsang-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1969,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 삼척시 원덕읍","/taksong/gangwon/samcheok-si/wondeok-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2367,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 양구군 동면","/taksong/gangwon/yanggu-gun/dong-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1973,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 양구군 양구읍","/taksong/gangwon/yanggu-gun/yanggu-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2369,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 양양군 서면","/taksong/gangwon/yangyang-gun/seo-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1971,"/sitemap-locality-evidence.xml"],["taksong|강원특별자치도 영월군 상동읍","/taksong/gangwon/yeongwol-gun/sangdong-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2370,"/sitemap-locality-evidence.xml"],["taksong|광주광역시 북구 북동","/taksong/gwangju/buk-gu/buk-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2334,"/sitemap-locality-evidence.xml"],["taksong|광주광역시 북구 두암동","/taksong/gwangju/buk-gu/duam-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2113,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Gwangju transport canonicals only.
{
 const entries=[["taksong|광주광역시 북구 오치동","/taksong/gwangju/buk-gu/ochi-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2532,"/sitemap-locality-evidence.xml"],["taksong|광주광역시 동구 금동","/taksong/gwangju/dong-gu/geum-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2333,"/sitemap-locality-evidence.xml"],["taksong|광주광역시 동구 궁동","/taksong/gwangju/dong-gu/gung-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1538,"/sitemap-taksong.xml"],["taksong|광주광역시 동구 장동","/taksong/gwangju/dong-gu/jang-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1736,"/sitemap-taksong.xml"],["taksong|광주광역시 광산구 장덕동","/taksong/gwangju/gwangsan-gu/jangdeok-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2331,"/sitemap-taksong.xml"],["taksong|광주광역시 남구 구동","/taksong/gwangju/nam-gu/gu-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1936,"/sitemap-taksong.xml"],["taksong|광주광역시 남구 진월동","/taksong/gwangju/nam-gu/jinwol-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1537,"/sitemap-taksong.xml"],["taksong|광주광역시 남구 주월동","/taksong/gwangju/nam-gu/juwol-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2332,"/sitemap-taksong.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: two changed owned Gunwi designated-driver canonicals only.
{
 const entries=[["daeri|대구광역시 군위군 소보면","/daeri/daegu/gunwi-gun/sobo-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2841,"/sitemap-daeri.xml"],["daeri|대구광역시 군위군 효령면","/daeri/daegu/gunwi-gun/hyoryeong-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2842,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Gwangju, Gyeongju and Anseong transport canonicals only.
{
 const entries=[["taksong|광주광역시 남구 사동","/taksong/gwangju/nam-gu/sa-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1735,"/sitemap-taksong.xml"],["taksong|광주광역시 남구 서동","/taksong/gwangju/nam-gu/seo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2534,"/sitemap-taksong.xml"],["taksong|경상북도 경주시 교동","/taksong/gyeongbuk/gyeongju-si/gyo-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1592,"/sitemap-taksong.xml"],["taksong|경상북도 경주시 내남면","/taksong/gyeongbuk/gyeongju-si/naenam-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1988,"/sitemap-locality-evidence.xml"],["taksong|경상북도 경주시 탑동","/taksong/gyeongbuk/gyeongju-si/tap-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1790,"/sitemap-taksong.xml"],["taksong|경기도 안성시 고삼면","/taksong/gyeonggi/anseong-si/gosam-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2359,"/sitemap-locality-evidence.xml"],["taksong|경기도 안성시 계동","/taksong/gyeonggi/anseong-si/gye-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1764,"/sitemap-locality-evidence.xml"],["taksong|경기도 안성시 숭인동","/taksong/gyeonggi/anseong-si/sungin-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1967,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Gyeonggi transport canonicals only.
{
 const entries=[["taksong|경기도 가평군 상면","/taksong/gyeonggi/gapyeong-gun/sang-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1956,"/sitemap-taksong.xml"],["taksong|경기도 김포시 감정동","/taksong/gyeonggi/gimpo-si/gamjeong-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2558,"/sitemap-locality-evidence.xml"],["taksong|경기도 구리시 갈매동","/taksong/gyeonggi/guri-si/galmae-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1963,"/sitemap-locality-evidence.xml"],["taksong|경기도 광주시 직동","/taksong/gyeonggi/gwangju-si/jik-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1762,"/sitemap-locality-evidence.xml"],["taksong|경기도 광주시 목동","/taksong/gyeonggi/gwangju-si/mok-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2553,"/sitemap-locality-evidence.xml"],["taksong|경기도 광주시 남종면","/taksong/gyeonggi/gwangju-si/namjong-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2357,"/sitemap-locality-evidence.xml"],["taksong|경기도 광명시 광명동","/taksong/gyeonggi/gwangmyeong-si/gwangmyeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1571,"/sitemap-locality-evidence.xml"],["taksong|경기도 하남시 감일동","/taksong/gyeonggi/hanam-si/gamil-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2123,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Hwaseong, Hanam and Icheon transport canonicals only.
{
 const entries=[["taksong|경기도 하남시 미사동","/taksong/gyeonggi/hanam-si/misa-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2549,"/sitemap-locality-evidence.xml"],["taksong|경기도 화성시 병점구 송산동","/taksong/gyeonggi/hwaseong-si/byeongjeom-gu/songsan-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1559,"/sitemap-locality-evidence.xml"],["taksong|경기도 화성시 동탄구 금곡동","/taksong/gyeonggi/hwaseong-si/dongtan-gu/geumgok-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1950,"/sitemap-locality-evidence.xml"],["taksong|경기도 화성시 동탄구 석우동","/taksong/gyeonggi/hwaseong-si/dongtan-gu/seoku-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1758,"/sitemap-locality-evidence.xml"],["taksong|경기도 화성시 효행구 배양동","/taksong/gyeonggi/hwaseong-si/hyohaeng-gu/baeyang-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1756,"/sitemap-locality-evidence.xml"],["taksong|경기도 화성시 효행구 매송면","/taksong/gyeonggi/hwaseong-si/hyohaeng-gu/maesong-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2362,"/sitemap-locality-evidence.xml"],["taksong|경기도 화성시 만세구 향남읍","/taksong/gyeonggi/hwaseong-si/manse-gu/hyangnam-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2348,"/sitemap-verified-regions.xml"],["taksong|경기도 이천시 율면","/taksong/gyeonggi/icheon-si/yul-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2356,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned north and south Gyeonggi transport canonicals only.
{
 const entries=[["taksong|경기도 남양주시 화도읍","/taksong/gyeonggi/namyangju-si/hwado-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2121,"/sitemap-locality-evidence.xml"],["taksong|경기도 오산시 서동","/taksong/gyeonggi/osan-si/seo-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1766,"/sitemap-locality-evidence.xml"],["taksong|경기도 오산시 탑동","/taksong/gyeonggi/osan-si/tap-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1959,"/sitemap-locality-evidence.xml"],["taksong|경기도 파주시 탄현면","/taksong/gyeonggi/paju-si/tanhyeon-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1749,"/sitemap-locality-evidence.xml"],["taksong|경기도 포천시 소흘읍","/taksong/gyeonggi/pocheon-si/soheul-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2127,"/sitemap-locality-evidence.xml"],["taksong|경기도 성남시 분당구 구미동","/taksong/gyeonggi/seongnam-si/bundang-gu/gumi-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1752,"/sitemap-locality-evidence.xml"],["taksong|경기도 성남시 수정구 시흥동","/taksong/gyeonggi/seongnam-si/sujeong-gu/siheung-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2122,"/sitemap-locality-evidence.xml"],["taksong|경기도 시흥시 계수동","/taksong/gyeonggi/siheung-si/gyesu-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2559,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned corporate and night designated-driver canonicals only.
{
 const entries=[["daeri|대구광역시 달서구 파호동","/daeri/daegu/dalseo-gu/paho-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2843,"/sitemap-daeri.xml"],["daeri|대구광역시 달서구 호림동","/daeri/daegu/dalseo-gu/horim-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2844,"/sitemap-daeri.xml"],["daeri|인천광역시 강화군 불은면","/daeri/incheon/ganghwa-gun/bureun-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2846,"/sitemap-daeri.xml"],["daeri|인천광역시 검단구 시천동","/daeri/incheon/geomdan-gu/sicheon-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2848,"/sitemap-daeri.xml"],["daeri|인천광역시 계양구 서운동","/daeri/incheon/gyeyang-gu/seoun-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2850,"/sitemap-daeri.xml"],["daeri|울산광역시 북구 호계동","/daeri/ulsan/buk-gu/hogye-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2852,"/sitemap-daeri.xml"],["daeri|울산광역시 북구 가대동","/daeri/ulsan/buk-gu/gadae-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2853,"/sitemap-daeri.xml"],["daeri|대전광역시 대덕구 연축동","/daeri/daejeon/daedeok-gu/yeonchuk-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2858,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight additional changed owned designated-driver canonicals only.
{
 const entries=[["daeri|강원특별자치도 강릉시 남문동","/daeri/gangwon/gangreung-si/nammun-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2863,"/sitemap-daeri.xml"],["daeri|광주광역시 광산구 신촌동","/daeri/gwangju/gwangsan-gu/sinchon-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2862,"/sitemap-daeri.xml"],["daeri|광주광역시 광산구 도산동","/daeri/gwangju/gwangsan-gu/dosan-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2860,"/sitemap-daeri.xml"],["daeri|경상남도 거제시 장승포동","/daeri/gyeongnam/geoje-si/jangseungpo-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2872,"/sitemap-daeri.xml"],["daeri|경상남도 거제시 두모동","/daeri/gyeongnam/geoje-si/dumo-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2873,"/sitemap-daeri.xml"],["daeri|경상북도 경산시 삼남동","/daeri/gyeongbuk/gyeongsan-si/samnam-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2880,"/sitemap-daeri.xml"],["daeri|경상북도 경산시 신교동","/daeri/gyeongbuk/gyeongsan-si/singyo-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2883,"/sitemap-daeri.xml"],["daeri|전북특별자치도 군산시 해망동","/daeri/jeonbuk/gunsan-si/haemang-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2893,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Gyeonggi and Changwon transport canonicals only.
{
 const entries=[["taksong|경기도 양주시 백석읍","/taksong/gyeonggi/yangju-si/baekseok-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2125,"/sitemap-locality-evidence.xml"],["taksong|경기도 양주시 은현면","/taksong/gyeonggi/yangju-si/eunhyeon-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2360,"/sitemap-verified-regions.xml"],["taksong|경기도 양평군 강하면","/taksong/gyeonggi/yangpyeong-gun/gangha-myeon/","data/naver-regional-focus-eighteenth-taksong-100.json",2120,"/sitemap-locality-evidence.xml"],["taksong|경기도 여주시 교동","/taksong/gyeonggi/yeoju-si/gyo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2554,"/sitemap-locality-evidence.xml"],["taksong|경기도 연천군 중면","/taksong/gyeonggi/yeoncheon-gun/jung-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1958,"/sitemap-locality-evidence.xml"],["taksong|경기도 연천군 연천읍","/taksong/gyeonggi/yeoncheon-gun/yeoncheon-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2126,"/sitemap-locality-evidence.xml"],["taksong|경기도 용인시 처인구 남사읍","/taksong/gyeonggi/yongin-si/cheoin-gu/namsa-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2128,"/sitemap-locality-evidence.xml"],["taksong|경상남도 창원시 의창구 북면","/taksong/gyeongnam/changwon-si/uichang-gu/buk-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2390,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned airport, auction and corporate canonicals only.
{
 const entries=[["taksong|경상남도 밀양시 상동면","/taksong/gyeongnam/milyang-si/sangdong-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1992,"/sitemap-locality-evidence.xml"],["taksong|경상남도 양산시 동면","/taksong/gyeongnam/yangsan-si/dong-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2389,"/sitemap-locality-evidence.xml"],["taksong|인천광역시 검단구 불로동","/taksong/incheon/geomdan-gu/bulro-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1928,"/sitemap-taksong.xml"],["taksong|인천광역시 계양구 평동","/taksong/incheon/gyeyang-gu/pyeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1528,"/sitemap-taksong.xml"],["taksong|인천광역시 제물포구 경동","/taksong/incheon/jemulpo-gu/gyeong-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2328,"/sitemap-locality-evidence.xml"],["taksong|인천광역시 영종구 무의동","/taksong/incheon/yeongjong-gu/muui-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1932,"/sitemap-locality-evidence.xml"],["daeri|경상북도 경산시 서상동","/daeri/gyeongbuk/gyeongsan-si/seosang-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2882,"/sitemap-daeri.xml"],["daeri|충청북도 괴산군 감물면","/daeri/chungbuk/goesan-gun/gammul-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2898,"/sitemap-daeri.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Incheon and Jeju transport canonicals only.
{
 const entries=[["taksong|인천광역시 부평구 일신동","/taksong/incheon/bupyeong-gu/ilsin-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1731,"/sitemap-locality-evidence.xml"],["taksong|인천광역시 미추홀구 문학동","/taksong/incheon/michuhol-gu/munhak-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2329,"/sitemap-locality-evidence.xml"],["taksong|인천광역시 남동구 수산동","/taksong/incheon/namdong-gu/susan-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2528,"/sitemap-locality-evidence.xml"],["taksong|제주특별자치도 제주시 봉개동","/taksong/jeju/jeju-si/bonggae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1598,"/sitemap-taksong.xml"],["taksong|제주특별자치도 제주시 오등동","/taksong/jeju/jeju-si/odeung-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1800,"/sitemap-locality-evidence.xml"],["taksong|제주특별자치도 제주시 영평동","/taksong/jeju/jeju-si/yeongpyeong-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",2000,"/sitemap-locality-evidence.xml"],["taksong|제주특별자치도 서귀포시 안덕면","/taksong/jeju/seogwipo-si/andeok-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1799,"/sitemap-taksong.xml"],["taksong|제주특별자치도 서귀포시 표선면","/taksong/jeju/seogwipo-si/pyoseon-myeon/","data/naver-regional-focus-fifteenth-taksong-100.json",1597,"/sitemap-taksong.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

// Dec 10: eight changed owned Jeonbuk and Mokpo transport canonicals only.
{
 const entries=[["taksong|전북특별자치도 김제시 검산동","/taksong/jeonbuk/gimje-si/geomsan-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1783,"/sitemap-taksong.xml"],["taksong|전북특별자치도 고창군 고창읍","/taksong/jeonbuk/gochang-gun/gochang-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2137,"/sitemap-taksong.xml"],["taksong|전북특별자치도 고창군 무장면","/taksong/jeonbuk/gochang-gun/mujang-myeon/","data/naver-regional-focus-twentieth-taksong-100.json",2583,"/sitemap-taksong.xml"],["taksong|전북특별자치도 임실군 임실읍","/taksong/jeonbuk/imsil-gun/imsil-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2380,"/sitemap-locality-evidence.xml"],["taksong|전북특별자치도 진안군 주천면","/taksong/jeonbuk/jinan-gun/jucheon-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2382,"/sitemap-locality-evidence.xml"],["taksong|전북특별자치도 남원시 산내면","/taksong/jeonbuk/namwon-si/sannae-myeon/","data/naver-regional-focus-twentieth-taksong-100.json",2582,"/sitemap-taksong.xml"],["taksong|전북특별자치도 남원시 운봉읍","/taksong/jeonbuk/namwon-si/unbong-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2138,"/sitemap-taksong.xml"],["taksong|전라남도 목포시 달동","/taksong/jeonnam/mokpo-si/dal-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2587,"/sitemap-locality-evidence.xml"]];
 const files=[...new Set(entries.map(e=>e[2]))];
 const currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(files.map(f=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>entries.some(e=>e[2]===f&&e[3]===row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'prior booking guidance'}}:row)}]));
 for(const e of entries){assert.equal(owners[e[1]],e[4]);assert.ok(reviewedLocalityTargets.some(x=>JSON.stringify(x)===JSON.stringify(e)));}
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(e=>e[1]).sort());
 assert.deepEqual(changedPaths(files,'',{currentDocuments,previousDocuments:currentDocuments,priorityHrefMap:approvedLocalMap}),[]);
}

{
 const {enhance,routes,marker}=require('../lib/gangneung-booking-intents-20261210.cjs');
 const owners=require('../data/sitemap-url-owners.json'),file='data/seo-pages.json',current=require('../'+file);
 assert.deepEqual(changedPaths(['lib/gangneung-booking-intents-20261210.cjs','server.js']).sort(),[...routes].sort());
 const html='<html><head><title>existing</title></head><body><main><a href="tel:18114294">전화</a></main></body></html>';
 for(const route of routes){
  const out=enhance(html,route),rule=current.pages.find(x=>x.path===route);
  assert.equal(owners[route],'/sitemap-priority.xml');
  assert.ok(rule&&[...rule.description].length<=80);
  assert.ok(out.includes('id="'+marker+'"')&&out.includes('href="tel:18114294"')&&out.includes('/fare/?service='+route.split('/')[1]));
  assert.ok(out.includes('href="'+routes.find(x=>x!==route)+'"'));
  assert.equal(enhance(out,route),out);
 }
 assert.ok(enhance(html,routes[0]).includes('법인카드·개인카드'));
 assert.ok(enhance(html,routes[1]).includes('강릉역 KTX'));
 assert.equal(enhance(html,'/daeri/'),html);
}


const {manualReviewedRecoveryUrls}=require('../scripts/indexnow-notify');
const deferredRoutes=['/service/taksong-purpose/','/daeri/gangwon/hoengseong-gun/hoengseong-eup/'];
for(const [route,feed] of [[deferredRoutes[0],'/sitemap-taksong.xml'],[deferredRoutes[1],'/sitemap-verified-regions.xml']]){
 const canonical='https://jeongukdaeri.kr'+route;
 const xml='<urlset><url><loc>'+canonical+'</loc></url><url><loc>https://jeongukdaeri.kr/unreviewed/</loc></url></urlset>';
 assert.equal(owners[route],feed);
 assert.deepEqual(manualReviewedRecoveryUrls([...deferredRoutes,'/unreviewed/'],{...owners,'/unreviewed/':feed},feed,xml),[canonical]);
 assert.deepEqual(manualReviewedRecoveryUrls(['/unreviewed/'],{'/unreviewed/':feed},feed,xml),[]);
 assert.throws(()=>manualReviewedRecoveryUrls([route],{...owners,[route]:'/sitemap-priority.xml'},feed,xml),/owner changed/);
 assert.throws(()=>manualReviewedRecoveryUrls([route],owners,feed,'<urlset/>'),/missing from live sitemap/);
 assert.throws(()=>manualReviewedRecoveryUrls([route],owners,feed,xml.replace('</urlset>','<url><loc>'+canonical+'</loc></url></urlset>')),/duplicate/);
 assert.throws(()=>manualReviewedRecoveryUrls([route],owners,feed,xml.replace('jeongukdaeri.kr','other.example')),/Invalid or duplicate/);
 assert.throws(()=>manualReviewedRecoveryUrls(Array(11).fill(route),owners,feed,xml),/Only ten/);
}
console.log('PASS: two exact manual recovery owners, no blanket permission and strict live sitemap verification');

{
 const {matchesPublishedCanonical,manualReviewedRecoveryUrls}=require('../scripts/indexnow-notify');
 const owners=require('../data/sitemap-url-owners.json');
 const routes=["/route-taksong/","/지리산탁송/","/route-taksong/courses/eastcoast/","/route-taksong/courses/seomjin/","/route-taksong/courses/geumgang/","/route-taksong/courses/yeongsan/","/route-taksong/courses/ocheon/","/business/rental-car/","/business/used-car/","/business/auction/","/business/export-port/","/blog/guides/service-center-car-transfer/","/service/taksong-purpose/"];
 for(const route of routes){
  assert.equal(owners[route],route==='/service/taksong-purpose/'?'/sitemap-taksong.xml':'/sitemap-priority.xml');
  assert.deepEqual(changedPaths([route.slice(1)+'index.html']),[route]);
 }
 assert.deepEqual(changedPaths(['service/taksong-purpose/index.html','service/taksong/index.html','blog/guides/service-center-car-transfer/index.html']).sort(),['/service/taksong-purpose/','/service/taksong/','/blog/guides/service-center-car-transfer/'].sort());
 assert.deepEqual(changedPaths(['business/unreviewed/index.html','route-taksong/courses/unknown/index.html']),[]);
 assert.throws(()=>changedPaths(routes.map(p=>p.slice(1)+'index.html')),/More than ten genuine changed URLs/);
 const unicode='https://jeongukdaeri.kr/지리산탁송/',encoded=new URL(unicode).href;
 assert.ok(matchesPublishedCanonical('<link rel="canonical" href="'+unicode+'">',encoded));
 assert.ok(matchesPublishedCanonical('<link rel="canonical" href="'+encoded+'">',unicode));
 assert.ok(!matchesPublishedCanonical('<link rel="canonical" href="'+unicode+'?q=1">',encoded));
 assert.ok(!matchesPublishedCanonical('<link rel="canonical" href="/지리산탁송/">',encoded));
 assert.ok(!matchesPublishedCanonical('<link rel="canonical" href="'+unicode+'"><link rel="canonical" href="'+encoded+'">',encoded));
 const purpose='/service/taksong-purpose/',feed='/sitemap-taksong.xml',url='https://jeongukdaeri.kr'+purpose;
 assert.deepEqual(manualReviewedRecoveryUrls([purpose],owners,feed,'<urlset><url><loc>'+url+'</loc></url></urlset>'),[url]);
}

{
 const entries=[
 ['data/naver-regional-focus-fourteenth-daeri-100.json',1479,'/daeri/jeonnam/suncheon-si/gagok-dong/'],
 ['data/naver-regional-focus-thirteenth-daeri-100.json',1271,'/daeri/jeonnam/suncheon-si/deokwol-dong/'],
 ['data/naver-regional-focus-twelfth-daeri-100.json',1078,'/daeri/jeonnam/suncheon-si/yongdang-dong/']
 ];
 const files=entries.map(x=>x[0]),currentDocuments=Object.fromEntries(files.map(f=>[f,require('../'+f)]));
 const previousDocuments=Object.fromEntries(entries.map(([f,id])=>[f,{...currentDocuments[f],priority:currentDocuments[f].priority.map(row=>row.id===id?{...row,bookingBody:{...row.bookingBody,handover:'previous'}}:row)}]));
 assert.deepEqual(changedPaths(files,'',{previousDocuments,currentDocuments,priorityHrefMap:approvedLocalMap}).sort(),entries.map(x=>x[2]).sort());
 for(const [f,id,route] of entries){
  assert.equal(owners[route],'/sitemap-locality-evidence.xml');
  const row=currentDocuments[f].priority.find(x=>x.id===id);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,g=>currentDocuments[g]));
 }
}

{
 const file="data/naver-regional-focus-twenty-first-daeri-100.json";
 const entries=[[2887,"/daeri/jeonnam/gangjin-gun/gundong-myeon/","전라남도 강진군 군동면","금곡사","https://www.heritage.go.kr/heri/cul/culSelectDetail.do?assetnamel=&ccbaAsno=08290000&ccbaCpno=1123608290000&ccbaCtcd=36&ccbaKdcd=12&ccbaLcto=42&culPageNo=1&header=region&pageNo=1_1_2_0&returnUrl=%2Fheri%2Fcul%2FculSelectRegionList.do&s_ctcd=36&s_kdcd="],[2889,"/daeri/jeonnam/gangjin-gun/daegu-myeon/","전라남도 강진군 대구면","고려청자박물관","https://access.visitkorea.or.kr/ms/detail.do?cotId=c5f8f7e1-c36b-409a-9b60-b8615572a445"]];
 const current=require('../'+file), refs=require('../'+"data/locality-address-references-20261127.json");
 const ids=new Set(entries.map(x=>x[0]));
 const previous={...current,priority:current.priority.map(row=>ids.has(row.id)?{...row,bookingBody:{...row.bookingBody,pickup:'previous'}}:row)};
 assert.deepEqual(changedPaths([file],'',{previousDocuments:{[file]:previous},currentDocuments:{[file]:current},priorityHrefMap:approvedLocalMap}).sort(),entries.map(x=>x[1]).sort());
 for(const [id,route,region,name,source] of entries){
  const row=current.priority.find(x=>x.id===id);
  assert.equal(row.region,region);assert.equal(owners[route],'/sitemap-daeri.xml');
  assert.deepEqual(refs[region],{name,type:'시설',source});
  assert.ok(row.pickup.includes(name)&&row.pickup.includes(region));
  assert.equal(row.bookingBody.topic,region+' 대리운전 | '+row.topic);
  assert.equal(row.bookingBody.pickup,row.pickup);assert.equal(row.bookingBody.handover,row.handover);
  assert.doesNotThrow(()=>assertReviewedLocalityBody(route,row.pickup+row.handover,g=>current));
 }
}
