'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const {loadPublishedCases,identifier}=require('../lib/published-case-feed');
const {createRegionalEvidenceJourneys,plans}=require('../lib/regional-evidence-journeys.cjs');
const owners=read('data/sitemap-url-owners.json'),reviewedRides=read('data/public-reviewed-rides-202610.json'),publishedCases=loadPublishedCases(root);
const regionByFullName=new Map();
const servicePaths=new Map();
const legal=new Set(Array.from({length:17},(_,i)=>read('data/legal-regions/'+String(i+1).padStart(2,'0')+'.json').full_names).flat());
for(const p of plans)for(const [full,url] of [[p.fromRegion,p.fromPath],[p.toRegion,p.toPath]]){
 assert.ok(legal.has(full),full);regionByFullName.set(full,{full_name:full,name:full.split(' ').at(-1)});servicePaths.set(p.service+'|'+full,url);
}
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const publicationQueue=read('data/verified-ride-publication-queue.json');
const options={reviewedRides,publicationQueue,publishedCases,regionByFullName,owners,esc,autoLimit:0,servicePath:(r,kind)=>servicePaths.get(kind+'|'+r.full_name)};
test('Seventy-six distinct regional pages connect to thirty-eight existing published approved records, with accurate origin and destination roles',()=>{
 const journeys=createRegionalEvidenceJourneys(options);
 assert.equal(plans.length,38);
 assert.equal(journeys.size,76);
 const notes=new Set();
 assert.equal(new Set(plans.flatMap(p=>[p.service+'|'+p.fromRegion,p.service+'|'+p.toRegion])).size,76);
 assert.equal(new Set(plans.map(identifier)).size,38);
 for(const p of plans){
  const id=identifier(p);
  assert.ok(publishedCases.some(x=>x.id===id),id);
  for(const [full,role,other] of [[p.fromRegion,'출발',p.toPath],[p.toRegion,'도착',p.fromPath]]){
   const r=regionByFullName.get(full),html=journeys.render(r,p.service);
   assert.ok(html.includes('이 지역 '+role+' 기록'),full);
   assert.ok(html.includes('/reviews/verified/'+id+'/'));
   assert.ok(html.includes('href="'+other+'"'));
   assert.ok(html.includes(p.date)&&html.includes(p.fare));
   const q=html.match(/href="(\/fare\/\?[^"]+)"/)?.[1];
   const url=new URL(q.replaceAll('&amp;','&'),'https://jeongukdaeri.kr');
   assert.equal(url.searchParams.get('from'),p.departure);assert.equal(url.searchParams.get('to'),p.destination);
   const opposite=p.service==='daeri'?'taksong':'daeri';
   const otherService=journeys.render(r,opposite);
   const otherPlan=plans.find(x=>x.service===opposite&&[x.fromRegion,x.toRegion].includes(full));
   if(otherPlan){
    assert.ok(otherService.includes('/reviews/verified/'+identifier(otherPlan)+'/'),full+' independent opposite service');
    assert.ok(!otherService.includes('/reviews/verified/'+id+'/'),full+' no cross-service attribution');
   }else assert.equal(otherService,'',full);
   assert.equal(url.searchParams.get('service'),p.service);
   notes.add(html.match(/<\/time>[\s\S]*?<\/p><p>(.*?)<\/p>/)?.[1]);
  }
 }
 assert.equal(notes.size,76);
 assert.equal(journeys.render({full_name:'경기도 용인시 기흥구'},'taksong'),'');
 const incomplete=createRegionalEvidenceJourneys({...options,publishedCases:[]});
 assert.equal(incomplete.size,0);
});

test('Missing sitemap ownership, mismatched published facts and unverified sources suppress only the affected pair',()=>{
 const p=plans.at(-1),id=identifier(p),recordPath='/reviews/verified/'+id+'/';
 const r=regionByFullName.get(p.fromRegion);
 const withoutOwner={...owners};delete withoutOwner[recordPath];
 const missing=createRegionalEvidenceJourneys({...options,owners:withoutOwner});
 assert.equal(missing.size,74);assert.equal(missing.render(r,p.service),'');
 const changed=createRegionalEvidenceJourneys({...options,publishedCases:publishedCases.map(x=>x.id===id?{...x,fare:'1원'}:x)});
 assert.equal(changed.size,74);assert.equal(changed.render(r,p.service),'');
 const unverified=createRegionalEvidenceJourneys({...options,reviewedRides:reviewedRides.map(x=>identifier(x)===id?{...x,verified:false}:x),publicationQueue:publicationQueue.map(x=>identifier(x)===id?{...x,verified:false}:x)});
 assert.equal(unverified.size,74);assert.equal(unverified.render(r,p.service),'');
 const bugang=plans.find(x=>x.fromRegion.includes('부강면'));
 assert.ok(!createRegionalEvidenceJourneys(options).render(regionByFullName.get(bugang.fromRegion),bugang.service).includes('(직할)'));
});

test('Published reviews link back to both verified service regions without broadening source facts',()=>{
 const journeys=createRegionalEvidenceJourneys(options);
 assert.equal(journeys.reviewCount,38);
 for(const p of plans){
  const route='/reviews/verified/'+identifier(p)+'/',html=journeys.renderReviewLinks(route);
  assert.ok(html.includes('id="verified-review-region-links-20261126"'));
  assert.ok(html.includes('href="'+p.fromPath+'"')&&html.includes('href="'+p.toPath+'"'));
  assert.ok(html.includes(p.departure+' 출발 기록')&&html.includes(p.destination+' 도착 기록'));
  assert.ok(!html.includes('(직할)'));
  const missing={...owners};delete missing[p.toPath];
  assert.equal(createRegionalEvidenceJourneys({...options,owners:missing}).renderReviewLinks(route),'');
 }
 assert.equal(journeys.renderReviewLinks('/reviews/verified/not-published/'),'');
 assert.equal(createRegionalEvidenceJourneys({...options,publishedCases:[]}).reviewCount,0);
});

test('Twenty-three mapped queue records are displayed only with a verified original and published canonical',()=>{
 const fromQueue=plans.filter(p=>publicationQueue.some(r=>identifier(r)===identifier(p))&&!reviewedRides.some(r=>identifier(r)===identifier(p)));
 assert.equal(fromQueue.length,23);
 const withoutQueue=createRegionalEvidenceJourneys({...options,publicationQueue:[]});
 assert.equal(withoutQueue.size,30);
 for(const p of fromQueue){
  const id=identifier(p),route='/reviews/verified/'+id+'/';
  assert.equal(withoutQueue.renderReviewLinks(route),'');
  const invalid=createRegionalEvidenceJourneys({...options,publicationQueue:publicationQueue.map(r=>identifier(r)===id?{...r,verified:false}:r)});
  assert.equal(invalid.renderReviewLinks(route),'');
  assert.equal(invalid.size,74);
  const html=createRegionalEvidenceJourneys(options).render(regionByFullName.get(p.fromRegion),p.service);
  if(publishedCases.find(r=>r.id===id)?.tollIncluded)assert.ok(html.includes('통행료 포함'),id);
 }
});

test('Five new public records use exact owned localities or a named parent, without unsupported new ride facts',()=>{
 const pairs=[["950a26e35e8260b6","경기도 광주시 초월읍","경기도 광주시 곤지암읍"],["c9ee297b053a9d70","서울특별시 영등포구","인천광역시 미추홀구"],["f327906c0442fa2b","경기도 김포시","서울특별시 강동구 길동"],["46c6e421152e5c9e","경기도 안성시","경기도 여주시 교동"],["eeef086e59b4ad4a","경기도 하남시","인천광역시 연수구 옥련동"]];const journeys=createRegionalEvidenceJourneys(options);
 for(const [id,from,to] of pairs){const p=plans.find(x=>identifier(x)===id);assert.ok(p,id);assert.equal(p.fromRegion,from);assert.equal(p.toRegion,to);assert.ok(p.departure===from||p.departure.startsWith(from+' '));assert.ok(p.destination===to||p.destination.startsWith(to+' '));assert.ok(journeys.renderReviewLinks('/reviews/verified/'+id+'/').includes(p.fromPath));}
});

test('Five further published cases retain exact endpoints and owned existing service destinations',async()=>{
 const {regionsFromLegal}=await import('../scripts/dynamic-url-inventory.mjs');
 const legalPaths=new Map(regionsFromLegal(root).map(r=>[r.full_name,r.path]));
 const pairs=[["810847c79f8dcdc3","인천광역시 강화군","서울특별시 서대문구"],["a51fb3ca5137f348","경기도 시흥시 월곶동","경기도 광주시"],["d14496a1b5660342","경기도 김포시 대곶면","인천광역시 강화군 길상면"],["9f6a6fabb533589c","대구광역시 동구","서울특별시 서초구 서초동"],["af480b1c8e27ebfa","강원특별자치도 양구군 양구읍","경기도 화성시 만세구 남양읍"]];const journeys=createRegionalEvidenceJourneys(options);
 for(const [id,from,to] of pairs){const p=plans.find(x=>identifier(x)===id);assert.ok(p,id);assert.equal(p.fromRegion,from);assert.equal(p.toRegion,to);assert.ok(p.departure===from||p.departure.startsWith(from+' '));assert.ok(p.destination===to||p.destination.startsWith(to+' '));assert.equal(p.fromPath,'/'+p.service+'/'+legalPaths.get(from)+'/');assert.equal(p.toPath,'/'+p.service+'/'+legalPaths.get(to)+'/');assert.ok(journeys.renderReviewLinks('/reviews/verified/'+id+'/').includes(p.fromPath));}
});

test('Five December 26–30 records retain owned canonical endpoints and direction',async()=>{
 const {regionsFromLegal}=await import('../scripts/dynamic-url-inventory.mjs');
 const legalPaths=new Map(regionsFromLegal(root).map(r=>[r.full_name,r.path]));
 const expected=[["e71c3067823ab7ef","경기도 평택시","서울특별시 종로구","/taksong/gyeonggi/pyeongtaek-si/","/taksong/seoul/jongro-gu/"],["5ffa07c3eee58d6d","경기도 김포시 구래동","경기도 김포시 양촌읍","/daeri/gyeonggi/gimpo-si/gurae-dong/","/daeri/gyeonggi/gimpo-si/yangchon-eup/"],["65dc22063e5ec59b","광주광역시 광산구","광주광역시 서구","/daeri/gwangju/gwangsan-gu/","/daeri/gwangju/seo-gu/"],["828ca4c674e7b99f","충청북도 청주시 흥덕구","충청북도 음성군","/taksong/chungbuk/cheongju-si/heungdeok-gu/","/taksong/chungbuk/eumseong-gun/"],["438fe6f52405bca7","서울특별시 서초구","부산광역시 해운대구","/taksong/seoul/seocho-gu/","/taksong/busan/haeundae-gu/"]];
 const journeys=createRegionalEvidenceJourneys(options);
 for(const [id,from,to,fromPath,toPath] of expected){const p=plans.find(x=>identifier(x)===id);assert.ok(p,id);assert.equal(p.fromRegion,from);assert.equal(p.toRegion,to);assert.equal(fromPath,'/'+p.service+'/'+legalPaths.get(from)+'/');assert.equal(toPath,'/'+p.service+'/'+legalPaths.get(to)+'/');assert.ok(owners[fromPath]&&owners[toPath]);assert.ok(journeys.renderReviewLinks('/reviews/verified/'+id+'/').includes(fromPath));}
});

test('Automatic evidence journeys use exact owned endpoints and never override reviewed manual pairs',()=>{
 const id='a7eb65499541ebd6',route='/reviews/verified/'+id+'/';
 const src=publicationQueue.find(r=>identifier(r)===id);
 assert.ok(src&&src.verified&&src.status==='completed');
 const from=src.departure,to=src.destination,fromPath='/taksong/gyeonggi/suwon-si/gwonseon-gu/pyeong-dong/',toPath='/taksong/incheon/geomdan-gu/majeon-dong/';
 assert.ok(owners[fromPath]&&owners[toPath]&&owners[route]);
 const regions=new Map(regionByFullName);
 for(const full of [from,to]){assert.ok(legal.has(full));regions.set(full,{full_name:full,name:full.split(' ').at(-1)});}
 const paths=new Map(servicePaths);paths.set('taksong|'+from,fromPath);paths.set('taksong|'+to,toPath);
 const opts={...options,autoLimit:1,regionByFullName:regions,servicePath:(r,kind)=>paths.get(kind+'|'+r.full_name)};
 const result=createRegionalEvidenceJourneys(opts);
 assert.equal(result.autoCount,1);assert.equal(result.size,78);assert.equal(result.reviewCount,39);
 assert.ok(result.render(regions.get(from),'taksong').includes(route));
 assert.ok(result.render(regions.get(to),'taksong').includes('이 지역 도착 기록'));
 assert.ok(result.renderReviewLinks(route).includes(toPath));
 assert.equal(result.render(regions.get(from),'daeri'),'');
 const missing={...owners};delete missing[toPath];
 assert.equal(createRegionalEvidenceJourneys({...opts,owners:missing}).autoCount,0);
 assert.equal(createRegionalEvidenceJourneys({...opts,publicationQueue:publicationQueue.map(r=>identifier(r)===id?{...r,verified:false}:r)}).autoCount,0);
 const partial=new Map(regions);partial.delete(to);
 assert.equal(createRegionalEvidenceJourneys({...opts,regionByFullName:partial}).autoCount,0);
 assert.equal(createRegionalEvidenceJourneys({...opts,autoLimit:0}).autoCount,0);
});


test('Search-visible Sabuk service is connected to the published Sabuk-to-Hoengseong record without implying a casino pickup',()=>{
 const p=plans.find(x=>identifier(x)==='aaa44e03c3a1a40d');
 assert.ok(p);assert.equal(p.fromPath,'/daeri/gangwon/jeongseon-gun/sabuk-eup/');assert.equal(p.toPath,'/daeri/gangwon/hoengseong-gun/hoengseong-eup/');
 const journeys=createRegionalEvidenceJourneys(options),html=journeys.render(regionByFullName.get(p.fromRegion),'daeri');
 assert.ok(html.includes('2026-11-14')&&html.includes('120,000원')&&html.includes('강원랜드 시설 출발 또는 새벽 운행으로 확인된 것은 아닙니다'));
 assert.ok(journeys.renderReviewLinks('/reviews/verified/aaa44e03c3a1a40d/').includes(p.fromPath));
});
