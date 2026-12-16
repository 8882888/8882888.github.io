'use strict';
// Bind the national search content and indexing policy to the deployed runtime.
// Expose only an aggregate digest, never record values or credentials.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function seoRelease(root){
 const fixed=['server.js','index.html','service/long-distance-daeri/index.html','data/seo-pages.json','service/long-distance-taksong/index.html','service/corporate/index.html','service/card-daeri/index.html','service/taksong/index.html','service/taksong-purpose/index.html','lib/service-center-taksong.cjs','data/service-center-keywords-20261117.json','lib/homepage-v2.cjs','lib/visual-policy.js','assets/home-locality.js','assets/homepage-service-layout.css','assets/kakao-consult-icon.svg','lib/national-hub-v2.cjs','lib/service-keyword-entry.js','lib/crawler-observability.js','lib/year-end-long-distance-20261208.cjs','lib/gangneung-booking-intents-20261210.cjs','special/24-hour-service/index.html','lib/priority-discovery-v2.cjs','lib/priority-booking-nav-20261215.cjs','lib/regional-answer-v2.cjs','lib/locality-evidence-guide-20261127.cjs','lib/owner-completed-reviews-20261129.cjs','lib/gangwon-zone-seo-20261129.cjs','lib/nationwide-rural-discovery-20261129.cjs','lib/gangwon-food-port-daeri-20261129.cjs','lib/gangwon-local-directory-20261129.cjs','lib/gangwon-priority-search-20261129.cjs','lib/ganghwa-local-intent-20261129.cjs','lib/outdoor-course-booking-20261216.cjs','lib/national-24h-booking-20261216.cjs','special/cycling-trail-transport/index.html','route-taksong/index.html','route-taksong/courses/yeongsan/index.html','route-taksong/courses/seomjin/index.html','route-taksong/courses/eastcoast/index.html','route-taksong/courses/nakdonggang/index.html','route-taksong/courses/geumgang/index.html','route-taksong/courses/ocheon/index.html','설악산탁송/index.html','지리산탁송/index.html','lib/nationwide-locality-explorer.js','lib/keyword-engine.js','lib/keyword-card-expansion.js','service/golf/index.html','lib/seo-head-guard.cjs','lib/regional-evidence-journeys.cjs','data/sitemap-url-owners.json','data/priority-regions.json','data/naver-priority-meta-80-20261116.json','data/verified-ride-publication-queue.json','data/owner-completed-rides-20261129.json','data/gangwon-tourism-daeri-18-20261122.json'];
 const legal=fs.readdirSync(path.join(root,'data/legal-regions')).filter(n=>/^\d{2}\.json$/.test(n)).map(n=>'data/legal-regions/'+n);
 if(legal.length!==17)throw Error('SEO release requires all 17 province registries');
 const guides=fs.readdirSync(path.join(root,'data')).filter(n=>/^naver-regional-focus-.*\.json$/.test(n)&&!n.includes('candidates')).map(n=>'data/'+n);
 if(!guides.length)throw Error('SEO release requires curated guide source files');
 // The runtime reads each privacy-clean owner batch independently of server.js.
 // Include every date-stamped batch and the publication registry in the release
 // digest, so a stale completed-review data deployment cannot pass a code-only check.
 const ownerBatches=fs.readdirSync(path.join(root,'data')).filter(n=>/^owner-completed-rides-\d{8}\.json$/.test(n)).map(n=>'data/'+n);
 for(const date of ['20261129','20261204','20261205','20261206','20261208','20261209','20261210']){
  if(!ownerBatches.includes('data/owner-completed-rides-'+date+'.json'))throw Error('Missing required public completed batch '+date);
 }
 const files=[...new Set([...fixed,...legal,...guides,...ownerBatches,'lib/national-seo-release-proof.cjs','data/public-reviewed-rides-202610.json','data/published-ride-case-ids.json'])].sort();
 const hash=crypto.createHash('sha256');
 for(const f of files){const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');hash.update(f+'\0'+digest+'\n');}
 return {revision:'sha256-'+hash.digest('hex'),files:files.length,provinces:legal.length,guideFiles:guides.length};
}
function matches(expected,actual){return !!actual&&actual.revision===expected.revision&&actual.files===expected.files&&actual.provinces===17&&actual.guideFiles===expected.guideFiles;}
module.exports={seoRelease,matches};
