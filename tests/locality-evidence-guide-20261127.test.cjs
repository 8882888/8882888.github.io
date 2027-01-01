'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {create,reviewTargets,intentGuide}=require('../lib/locality-evidence-guide-20261127.cjs');
const root=path.join(__dirname,'..'),dir=path.join(root,'data');
const currentRows=fs.readdirSync(dir).filter(f=>/^naver-regional-focus-.*\.json$/.test(f)&&!f.includes('candidates')).flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f))).priority);
// Replay historical batch assertions against their original inputs. Verify the live inputs separately below.
const snapshots=new Map(require('../data/locality-remediation-baseline-dec09.json').map(r=>[r.kind+'|'+r.region,r]));
const rows=currentRows.map(r=>({...r,...snapshots.get(r.kind+'|'+r.region)}));
const names=fs.readdirSync(path.join(dir,'legal-regions')).filter(f=>/^\d{2}\.json$/.test(f)).flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,'legal-regions',f))).full_names);
const regions=[...new Set(names)].map((full_name,i)=>({full_name,slug:'test-'+i}));
const source=fs.readFileSync(path.join(root,'server.js'),'utf8');
const g=create({rows,regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/',esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')});
const dec05Archive=[...require('../data/locality-remediation-baseline-dec05-verified-a.json'),...require('../data/locality-remediation-baseline-dec05-verified-b.json')];
const rowKey=row=>row.kind+'|'+row.region;
const dec05ByKey=new Map(dec05Archive.map(row=>[rowKey(row),row]));
const dec08Archive=require('../data/locality-remediation-baseline-dec08-947.json');
const dec08ByKey=new Map(dec08Archive.map(row=>[rowKey(row),row]));
test('complete exact existing backlog, not an arbitrary top-N or blanket index expansion',()=>{
 assert.equal(rows.length,2900);
 const historical=[...require('../data/locality-remediation-baseline-104-113-a.json'),...require('../data/locality-remediation-baseline-104-113-b.json'),...require('../data/locality-remediation-baseline-114.json'),...require('../data/locality-remediation-baseline-115.json'),...require('../data/locality-remediation-baseline-116.json'),...require('../data/locality-remediation-baseline-117.json'),...require('../data/locality-remediation-baseline-118.json'),...require('../data/locality-remediation-baseline-119.json'),...require('../data/locality-remediation-baseline-120.json'),...require('../data/locality-remediation-baseline-121.json'),...require('../data/locality-remediation-baseline-122.json'),...require('../data/locality-remediation-baseline-123.json'),...require('../data/locality-remediation-baseline-124.json'),...require('../data/locality-remediation-baseline-126.json'),...require('../data/locality-remediation-baseline-127.json'),...require('../data/locality-remediation-baseline-128.json'),...require('../data/locality-remediation-baseline-129.json'),...require('../data/locality-remediation-baseline-130.json'),...require('../data/locality-remediation-baseline-131.json'),...require('../data/locality-remediation-baseline-132.json'),...require('../data/locality-remediation-baseline-133.json'),...require('../data/locality-remediation-baseline-134.json'),...require('../data/locality-remediation-baseline-135.json'),...require('../data/locality-remediation-baseline-136.json'),...require('../data/locality-remediation-baseline-137.json'),...require('../data/locality-remediation-baseline-138.json'),...require('../data/locality-remediation-baseline-139.json'),...require('../data/locality-remediation-baseline-140.json'),...require('../data/locality-remediation-baseline-141.json'),...require('../data/locality-remediation-baseline-142.json'),...require('../data/locality-remediation-baseline-143.json'),...require('../data/locality-remediation-baseline-144.json'),...require('../data/locality-remediation-baseline-145.json'),...require('../data/locality-remediation-baseline-146.json'),...require('../data/locality-remediation-baseline-147.json'),...require('../data/locality-remediation-baseline-148.json'),...require('../data/locality-remediation-baseline-152.json'),...require('../data/locality-remediation-baseline-153.json'),...require('../data/locality-remediation-baseline-154.json'),...require('../data/locality-remediation-baseline-155.json'),...require('../data/locality-remediation-baseline-156.json'),...require('../data/locality-remediation-baseline-157.json'),...require('../data/locality-remediation-baseline-158.json'),...require('../data/locality-remediation-baseline-159.json'),...require('../data/locality-remediation-baseline-160.json'),...require('../data/locality-remediation-baseline-161.json'),...require('../data/locality-remediation-baseline-162.json'),...require('../data/locality-remediation-baseline-163.json'),...require('../data/locality-remediation-baseline-164.json'),...require('../data/locality-remediation-baseline-166.json'),...require('../data/locality-remediation-baseline-recovered.json'),...require('../data/locality-remediation-baseline-805-20261204.json').filter(row=>row.id!==2341)];
 const archived=new Map(historical.map(row=>[row.kind+'|'+row.region,row]));
 assert.equal(archived.size,historical.length,'historical source keys must be unique');
 assert.equal(dec05Archive.length,116);
 assert.equal(dec05ByKey.size,116);
 const currentByKey=new Map(rows.map(row=>[rowKey(row),row]));
 for(const previous of dec05Archive){
  const current=currentByKey.get(rowKey(previous));
  assert(current&&current.id===previous.id&&current.keyword===previous.keyword&&current.related===previous.related,rowKey(previous)+' retain historical identity');
  assert.notDeepEqual([current.topic,current.pickup,current.handover],[previous.topic,previous.pickup,previous.handover],rowKey(previous)+' source change required');
 }
 assert.equal(dec08Archive.length,10);
 assert.equal(dec08ByKey.size,10);
 for(const previous of dec08Archive){
  const k=rowKey(previous),current=currentByKey.get(k);
  assert(current&&current.keyword===previous.keyword&&current.related===previous.related,k+' retain historical identity');
  assert.notDeepEqual([current.topic,current.pickup,current.handover],[previous.topic,previous.pickup,previous.handover],k+' actual source rewrite required');
  assert(!g.targets.has(k),k+' rewritten source must pass existing rules');
 }
 const oldRows=rows.map(row=>archived.get(rowKey(row))||dec05ByKey.get(rowKey(row))||dec08ByKey.get(rowKey(row))||row);
 const oldTargets=reviewTargets(oldRows);
 assert.equal(oldTargets.size,1626,'preserved original source backlog');
 // The Dec 4 southeast customer-guide edits also preserved prior text that
 // already passed reviewTargets. Keep those exact snapshots, but never count
 // them as removals from the original 1,626-item remediation backlog.
 const previouslyPassingIds=new Set([2735,2736,2737,2738,2739,2740,2751,2752,2753,2754,2755,2756,2771,2772,2773,2774,2775,2776,2777,2778,2779,2835,2836,2837,2838,2839,2840,2851,2852,2853,2854,2855,2856,2871,2872,2873,2874,2875,2876,2877,2878,2879]);
 const optionalSnapshots=historical.filter(row=>previouslyPassingIds.has(row.id));
 assert.equal(optionalSnapshots.length,42,'retain all 42 separately archived southeast improvements');
 const optionalKeys=new Set(optionalSnapshots.map(row=>row.kind+'|'+row.region));
 for(const row of optionalSnapshots){
  const k=row.kind+'|'+row.region;
  assert(!oldTargets.has(k),k+' separately archived prior guide must already pass');
  const current=rows.find(x=>x.kind+'|'+x.region===k);
  assert(current&&current.id===row.id&&current.keyword===row.keyword&&current.related===row.related,k+' preserve guide identity');
  assert.notDeepEqual([current.topic,current.pickup,current.handover],[row.topic,row.pickup,row.handover],k+' actual editorial change required');
  assert(!g.targets.has(k),k+' revised optional guide must pass');
 }
 const remediatedKeys=new Set([...archived.keys()].filter(k=>!optionalKeys.has(k)));
 for(const k of remediatedKeys){assert(oldTargets.has(k),k+' prior source needed review');assert(!g.targets.has(k),k+' rewritten source must pass');}
 for(const k of g.targets.keys())assert(oldTargets.has(k),k+' no new source quality regression');
 for(const [k,issues] of oldTargets){
  if(g.targets.has(k)||remediatedKeys.has(k))continue;
  if(dec05ByKey.has(k)||dec08ByKey.has(k)){remediatedKeys.add(k);continue;}
  // An unchanged member of a duplicate pair can pass only when an archived
  // counterpart has actually changed the matching field.
  const row=currentByKey.get(k);
  assert(issues.every(issue=>{
   const field=issue==='repeated_pickup_text'?'pickup':issue==='repeated_handover_text'?'handover':null;
   if(!field)return false;
   const clean=v=>String(v||'').replace(/\s+/g,' ').trim();
   return oldRows.some(prior=>rowKey(prior)!==k&&(archived.has(rowKey(prior))||dec05ByKey.has(rowKey(prior))||dec08ByKey.has(rowKey(prior)))&&clean(prior[field])===clean(row[field])&&clean(currentByKey.get(rowKey(prior))[field])!==clean(prior[field]));
  }),k+' resolved source must have a historical edit or exact duplicate counterpart');
  remediatedKeys.add(k);
 }
 assert.deepEqual([...g.targets.keys()].sort(),[...oldTargets.keys()].filter(k=>!remediatedKeys.has(k)).sort(),'only verified rewritten or resolved duplicate backlog keys may leave original backlog');
 console.log('Historical classification:',JSON.stringify({originalBacklog:oldTargets.size,remediated:remediatedKeys.size,additionalAlreadyPassing:optionalKeys.size,remaining:g.targets.size}));
 const originalRows=require('../data/locality-remediation-originals-20261128.json');
 assert.equal(originalRows.length,237);
 for(const row of originalRows){const k=row.kind+'|'+row.region;assert(!g.targets.has(k));assert(g.evidenceKeys.has(k));assert(!g.suppressed.has(k));assert(rows.find(x=>x.kind+'|'+x.region===k)?.localEvidenceReviewed);}
 assert.ok(g.duplicates.size<=636,'twelve additional source-reviewed rows must leave the duplicate cohort');
 assert.equal(g.evidenceKeys.size,858);
 const parking=require('../data/locality-source-evidence-20261127.json');
 for(const row of originalRows){const region=regions.find(x=>x.full_name===row.region);const rendered=g.render(region,row.kind);const place=parking[row.region].parking[0];assert(rendered.includes(place.name)&&rendered.includes(place.date)&&rendered.includes('전국주차장정보표준데이터 보존본'),row.region+' '+row.kind+' source and date must remain visible');}
 assert.equal(g.suppressed.size,621);
 assert.deepEqual([...g.targets.keys()].sort(),[...reviewTargets(rows).keys()].sort());
 assert.deepEqual([...g.plans.keys()].sort(),[...new Set([...g.targets.keys(),...g.evidenceKeys])].sort());
 const allProvinces=new Set(rows.map(x=>x.region.split(' ')[0]));
 const selectedProvinces=new Set(rows.filter(x=>g.targets.has(x.kind+'|'+x.region)).map(x=>x.region.split(' ')[0]));
 const renderedProvinces=new Set([...g.plans.values()].map(x=>x.region.full_name.split(' ')[0]));
 const evidenceProvinces=new Set(rows.filter(x=>g.evidenceKeys.has(x.kind+'|'+x.region)).map(x=>x.region.split(' ')[0]));
 assert.deepEqual([...renderedProvinces].sort(),[...new Set([...selectedProvinces,...evidenceProvinces])].sort(),'rendered guidance covers current backlog and retained historical evidence');
 assert.deepEqual([...allProvinces].filter(x=>!selectedProvinces.has(x)).sort(),['대구광역시','부산광역시','세종특별자치시'].sort(),'Daegu, Busan and Sejong pass current source-quality rules; retain their historical evidence');
 assert.equal(selectedProvinces.size,14);
 for(const province of ['대구광역시','부산광역시']){
  assert(evidenceProvinces.has(province),province+' historical evidence is retained after source backlog completion');
  assert(renderedProvinces.has(province),province+' historical evidence remains rendered after backlog completion');
 }
 // Sejong has no entries in the 858-key historical evidence cohort; it must not acquire invented evidence.
 assert(!evidenceProvinces.has('세종특별자치시'),'Sejong has no archived evidence keys in this cohort');
 assert(!renderedProvinces.has('세종특별자치시'),'Do not fabricate an evidence panel for a completed province without archived keys');
 for(const province of allProvinces){
  const source=rows.filter(x=>x.region.split(' ')[0]===province);
  const selected=source.filter(x=>g.plans.has(x.kind+'|'+x.region));
  assert.equal([...g.plans.values()].filter(x=>x.region.full_name.split(' ')[0]===province).length,selected.length,province);
  console.log('Locality coverage:',province,selected.length,'of',source.length);
 }
 console.log('Source provinces without flagged rows:',[...allProvinces].filter(x=>!selectedProvinces.has(x)).join(', ')||'none');
 for(const row of rows){
  const p=g.plans.get(row.kind+'|'+row.region);
  const r=regions.find(x=>x.full_name===row.region);
  assert(r);
  const html=g.render(r,row.kind);
  if(!p){assert.equal(html,'');continue;}
  assert(html.includes(row.region));
  assert(html.includes('from='+encodeURIComponent(row.region)));
  assert(html.includes('to='+encodeURIComponent(row.region)));
  assert(html.includes('region='+encodeURIComponent(r.slug)));
  if(p.parent)assert(html.includes(p.parent.full_name));
  assert(!/완료 운행후기|상주 기사|배차 보장/.test(html));
 }
});
test('service intent is conditional and does not assert facilities',()=>{
 assert.equal(intentGuide({kind:'taksong',keyword:'렌트카탁송',topic:'반납',related:''})[0],'렌터카 반납·회수');
 assert.equal(intentGuide({kind:'daeri',keyword:'골프장대리운전',topic:'',related:''})[0],'골프장 이동');
 assert.match(source,/localityEvidenceGuide\.render\(r,kind,\{includePickupAnswer:/);
 assert.match(source,/locality-evidence-guide-20261127\.cjs/);
});

test('diagnose locality-name-only duplication without granting editorial or indexability approval',()=>{
 const selected=rows.filter(row=>g.targets.has(row.kind+'|'+row.region));
 const normalize=(text,row)=>{
  let value=String(text||'').normalize('NFKC').toLowerCase();
  const parts=row.region.split(/\s+/);
  const aliases=[row.region,parts.join(''),...parts];
  for(const alias of [...new Set(aliases)].sort((a,b)=>b.length-a.length)){
   if(alias)value=value.split(alias.toLowerCase()).join('지역');
  }
  return value.replace(/[^\p{L}\p{N}]/gu,'');
 };
 assert.equal(normalize('서울특별시 강남구 차량 인계',{region:'서울특별시 강남구'}),normalize('부산광역시 해운대구 차량 인계',{region:'부산광역시 해운대구'}));
 assert.notEqual(normalize('강남구 정비 접수',{region:'서울특별시 강남구'}),normalize('해운대구 차량 반납',{region:'부산광역시 해운대구'}));
 const groups=new Map();
 for(const row of selected){
  const original=['topic','pickup','handover'].map(f=>normalize(row[f],row)).join('|');
  const key=row.kind+'|'+original;
  const group=groups.get(key)||[];
  group.push(row);groups.set(key,group);
 }
 const repeated=[...groups.values()].filter(group=>group.length>1).sort((a,b)=>b.length-a.length);
 const affected=repeated.reduce((n,group)=>n+group.length,0);
 assert.equal([...groups.values()].reduce((n,group)=>n+group.length,0),g.targets.size);
 console.log('Normalized original-copy audit:',JSON.stringify({pages:selected.length,distinctGroups:groups.size,duplicateGroups:repeated.length,affectedPages:affected,largestGroup:repeated[0]?.length||0}));
 const byProvince={},byService={};
 for(const group of repeated)for(const row of group){const province=row.region.split(' ')[0];byProvince[province]=(byProvince[province]||0)+1;byService[row.kind]=(byService[row.kind]||0)+1;}
 assert.equal(Object.values(byProvince).reduce((a,b)=>a+b,0),affected);
 assert.equal(Object.values(byService).reduce((a,b)=>a+b,0),affected);
 console.log('Duplicate affected by province:',JSON.stringify(byProvince));
 console.log('Duplicate affected by service:',JSON.stringify(byService));
 for(const [i,group] of repeated.entries())console.log('Editorial remediation queue:',JSON.stringify({group:i+1,size:group.length,items:group.map(r=>({kind:r.kind,region:r.region,keyword:r.keyword}))}));
 // The added booking text is shared service guidance, not local evidence.
 const intents=new Map();
 for(const row of selected){const key=row.kind+'|'+JSON.stringify(intentGuide(row));intents.set(key,(intents.get(key)||0)+1);}
 console.log('Shared booking guidance groups (not proof of unique content):',JSON.stringify([...intents.entries()].sort((a,b)=>b[1]-a[1])));
 // Exact normalized matches are a lower bound, not a full near-duplicate or live HTML audit.
});

test('first twenty duplicate pages contain distinct source-backed local booking advice',()=>{
 const targets=[['서울특별시 은평구 불광동','불광역','pts.map.naver.com'],['부산광역시 남구 용당동','신선대부두','busanpa.com'],['강원특별자치도 양양군 현남면','인구항','tour.yangyang.go.kr'],['전북특별자치도 무주군 무주읍','반딧불장터','tour.muju.go.kr'],['경상남도 김해시 내동','연지공원','access.visitkorea.or.kr'],['대구광역시 서구 내당동','내당역','data.go.kr'],['광주광역시 북구 양산동','양산저수지','gwangju.go.kr'],['울산광역시 동구 방어동','방어진항','donggu.ulsan.kr'],['경기도 이천시 부발읍','부발역','pts.map.naver.com'],['경기도 군포시 당동','군포역','bustrain.kr']];
 const advice=new Set();
 for(const [name,landmark,domain] of targets){
  const region=regions.find(r=>r.full_name===name);assert(region);
  for(const kind of ['daeri','taksong']){
   if(['부산광역시 남구 용당동','경기도 이천시 부발읍','울산광역시 동구 방어동','경상남도 김해시 내동'].includes(name)){
    assert(!g.targets.has(kind+'|'+name));
    assert(g.evidenceKeys.has(kind+'|'+name));
   }else if(name==='대구광역시 서구 내당동'){
    const archived=[...require('../data/locality-remediation-baseline-116.json'),...require('../data/locality-remediation-baseline-117.json'),...require('../data/locality-remediation-baseline-118.json'),...require('../data/locality-remediation-baseline-119.json'),...require('../data/locality-remediation-baseline-120.json'),...require('../data/locality-remediation-baseline-121.json'),...require('../data/locality-remediation-baseline-122.json'),...require('../data/locality-remediation-baseline-123.json'),...require('../data/locality-remediation-baseline-124.json'),...require('../data/locality-remediation-baseline-126.json'),...require('../data/locality-remediation-baseline-127.json'),...require('../data/locality-remediation-baseline-128.json'),...require('../data/locality-remediation-baseline-129.json'),...require('../data/locality-remediation-baseline-130.json'),...require('../data/locality-remediation-baseline-131.json'),...require('../data/locality-remediation-baseline-132.json'),...require('../data/locality-remediation-baseline-133.json'),...require('../data/locality-remediation-baseline-134.json'),...require('../data/locality-remediation-baseline-135.json'),...require('../data/locality-remediation-baseline-136.json'),...require('../data/locality-remediation-baseline-137.json'),...require('../data/locality-remediation-baseline-138.json'),...require('../data/locality-remediation-baseline-139.json'),...require('../data/locality-remediation-baseline-140.json'),...require('../data/locality-remediation-baseline-141.json'),...require('../data/locality-remediation-baseline-142.json'),...require('../data/locality-remediation-baseline-143.json'),...require('../data/locality-remediation-baseline-144.json'),...require('../data/locality-remediation-baseline-145.json'),...require('../data/locality-remediation-baseline-146.json'),...require('../data/locality-remediation-baseline-147.json'),...require('../data/locality-remediation-baseline-148.json'),...require('../data/locality-remediation-baseline-152.json'),...require('../data/locality-remediation-baseline-153.json'),...require('../data/locality-remediation-baseline-154.json'),...require('../data/locality-remediation-baseline-155.json'),...require('../data/locality-remediation-baseline-156.json'),...require('../data/locality-remediation-baseline-157.json'),...require('../data/locality-remediation-baseline-158.json'),...require('../data/locality-remediation-baseline-159.json'),...require('../data/locality-remediation-baseline-160.json'),...require('../data/locality-remediation-baseline-161.json'),...require('../data/locality-remediation-baseline-162.json'),...require('../data/locality-remediation-baseline-163.json'),...require('../data/locality-remediation-baseline-164.json'),...require('../data/locality-remediation-baseline-166.json'),...require('../data/locality-remediation-baseline-recovered.json')].find(row=>row.region===name&&row.kind===kind);
    assert(archived,'exact prior source retained');
    assert(!g.targets.has(kind+'|'+name),'rewritten source passes current editorial rules');
    assert(g.evidenceKeys.has(kind+'|'+name),'historical source evidence retained');
   }else if(dec05ByKey.has(kind+'|'+name)&&!g.targets.has(kind+'|'+name)){
    const current=rows.find(row=>rowKey(row)===kind+'|'+name);
    assert(current&&current.bookingBody&&current.bookingBody.pickup===current.pickup&&current.bookingBody.handover===current.handover);
    assert(g.evidenceKeys.has(kind+'|'+name),'historical source evidence retained after rewrite');
   }else assert(g.targets.has(kind+'|'+name));
   const html=g.render(region,kind);
   const match=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/);
   assert(match,name+' '+kind);assert(match[1].includes(landmark),name+' '+kind);
   assert(html.includes(domain));advice.add(match[1]);
  }
 }
 assert.equal(advice.size,20);
 console.log('Source-backed first two batches: 20 distinct regional service paragraphs; original duplicate baseline remains unchanged.');
});

test('bulk remediation covers every one of the 858 duplicate pages with real archive matching and no invented evidence',()=>{
 const {matchingHistoryRegion,publicPlace}=require('../lib/regional-history-evidence');
 const vm=require('node:vm');
 const archive=JSON.parse(fs.readFileSync(path.join(dir,'ride-history.json'),'utf8'));
 const canonical=JSON.parse(fs.readFileSync(path.join(dir,'seo-history-duplicates.json'),'utf8')).canonicalById;
 const start=source.indexOf('function completedRidePublicPlace(raw)');
 const end=source.indexOf('const historicalRideById=',start);
 assert(start>=0&&end>start);
 const rides=vm.runInNewContext(source.slice(start,end)+';historicalRides',{rides:archive,publicPlace});
 assert.equal(rides.length,2591);
 const realRegions=regions.map(r=>{
  const parts=r.full_name.split(' '),name=parts.at(-1);
  return {...r,name,level:parts.length===1?'시도':/리$/.test(name)?'리':/읍$/.test(name)?'읍':/면$/.test(name)?'면':/구$/.test(name)?'구':/군$/.test(name)?'군':/시$/.test(name)?'시':'동'};
 });
 const eligible=rides.filter(x=>(!canonical[x.id]||canonical[x.id]===x.id)&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개');
 const counts={processed:0,archiveMatched:0,curatedParagraph:0,both:0,neither:0,archiveLinks:0};
 const publishedPosts=JSON.parse(fs.readFileSync(path.join(root,'blog/posts.json'),'utf8'));
 let originalMatched=0,additionalOriginalCoverage=0,reviewedMatched=0,reviewedAdditional=0;
 const lookup=(r,kind)=>eligible.filter(x=>x.service===kind&&matchingHistoryRegion(x,r,realRegions)).filter((x,i,a)=>a.findIndex(y=>y.date===x.date&&y.departure===x.departure&&y.destination===x.destination&&y.fare===x.fare)===i).slice(0,20);
 const batch=create({rows,regions:realRegions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/',esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'),historyFor:lookup,publishedPosts});
 assert.equal(batch.targets.size,g.targets.size);assert.equal(batch.evidenceKeys.size,858);
 for(const row of rows){
  const r=realRegions.find(x=>x.full_name===row.region);
  const html=batch.render(r,row.kind),selected=batch.evidenceKeys.has(row.kind+'|'+row.region);
  assert.equal(html.includes('class="locality-batch-evidence"'),selected);
  if(!selected)continue;
  counts.processed++;
  const nav=html.match(/<nav[^>]*class="locality-batch-navigation">([\s\S]*?)<\/nav>/);
  assert(nav,row.region+' missing service navigation');
  assert(nav[1].includes('href="/'+row.kind+'/"'));
  assert(nav[1].includes('상위 지역 안내는 해당 세부 지역의 운행 실적이나 고유자료를 뜻하지 않습니다.'));
  const hrefs=[...nav[1].matchAll(/href="([^"]+)"/g)].map(x=>x[1]);
  assert.equal(new Set(hrefs).size,hrefs.length);
  for(const href of hrefs.slice(1)){
   const ancestor=realRegions.find(x=>href==='/'+row.kind+'/'+x.slug+'/');
   assert(ancestor&&row.region.startsWith(ancestor.full_name+' '),row.region+' invalid ancestor '+href);
   assert(rows.some(x=>x.kind===row.kind&&x.region===ancestor.full_name));
  }
  const records=lookup(r,row.kind).slice(0,3);
  const curated=html.includes('지역별 차량 위치와 이용 조건');
  if(records.length)counts.archiveMatched++;
  if(curated)counts.curatedParagraph++;
  if(records.length&&curated)counts.both++;
  if(!records.length&&!curated)counts.neither++;
  const originals=html.includes('class="locality-original-articles"');
  if(originals){originalMatched++;if(!records.length&&!curated)additionalOriginalCoverage++;}
  const reviewed=html.includes('class="locality-reviewed-originals"');
  if(reviewed){reviewedMatched++;if(!originals&&!records.length&&!curated)reviewedAdditional++;}
  counts.archiveLinks+=records.length;
  for(const record of records)assert(html.includes('/reviews/history/'+record.id+'/'));
  if(!records.length){assert(html.includes('이 안내에 표시할 공개 완료 운행기록은 현재 확인되지 않습니다.'));assert(html.includes('다른 지역의 운행을 이 지역의 실적으로 표시하지 않습니다.'));}
  assert.equal((html.match(/href="\/reviews\/history\/excel-\d+\/"/g)||[]).length,records.length);
 }
 assert.equal(counts.processed,858);
 console.log('BULK_858_NAVIGATION_AUDIT',JSON.stringify({processed:counts.processed,serviceHubLinked:counts.processed,invalidAncestorLinks:0}));
 assert.equal(counts.curatedParagraph,34+16+12+12+8+12+12+8+12+10+12+10+6+10,'original curated paragraphs plus individually verified batches 39 through 48, 72, 73 and 76');
 assert.equal(counts.neither,counts.processed-counts.archiveMatched-counts.curatedParagraph+counts.both);
 assert.match(source,/historyFor:\(r,kind\)=>cachedRegionalRideLookups\(r,kind\)\.regionalBatchMatches/);
 console.log('BULK_858_EVIDENCE_AUDIT',JSON.stringify(counts));
 console.log('PUBLISHED_ORIGINAL_COVERAGE',JSON.stringify({posts:publishedPosts.length,originalMatched,additionalOriginalCoverage,combined:counts.processed-counts.neither+additionalOriginalCoverage,remaining:counts.neither-additionalOriginalCoverage}));
 console.log('REVIEWED_ORIGINAL_COVERAGE',JSON.stringify({reviewedMatched,reviewedAdditional,combined:counts.processed-counts.neither+additionalOriginalCoverage+reviewedAdditional,remaining:counts.neither-additionalOriginalCoverage-reviewedAdditional}));
 assert.match(source,/publishedPosts:publishedBlogPosts/);
});


test('qualified abbreviated blog titles resolve conservatively and never cross service types',()=>{
 const region='서울특별시 강남구 역삼동';
 const row={kind:'taksong',region,keyword:'역삼동탁송',topic:'차량 이동 안내',pickup:'인수',handover:'인계',related:'/service/taksong/'};
 const other={...row,region:'서울특별시 강남구 논현동',keyword:'논현동탁송'};
 const rs=[region,other.region,'인천광역시 남동구 논현동'].map((full_name,i)=>({full_name,slug:'alias-'+i}));
 const posts=[
 {title:'서울 강남 역삼 자동차탁송 안내',url:'https://blog.naver.com/wjdtnr4757/123'},
 {title:'서울 강남 역삼 대리운전 안내',url:'https://blog.naver.com/wjdtnr4757/124'},
 {title:'역삼동 탁송 안내',url:'https://blog.naver.com/wjdtnr4757/125'},
 {title:'출발지 서울 강남 역삼 자동차탁송 안내',url:'https://blog.naver.com/wjdtnr4757/127'},
 {title:'강남 역삼동탁송 안내',url:'https://blog.naver.com/wjdtnr4757/126'},
 {title:'서울 강남 역삼 자동차탁송 안내',url:'https://example.com/123'}
 ];
 const result=create({rows:[row,other],regions:rs,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/',esc:String,publishedPosts:posts});
 assert.equal(result.duplicates.size,2);
 const html=result.render(rs[0],'taksong');
 for(let i=0;i<20;i++)assert.equal(result.render(rs[0],'taksong'),html,'repeated requests preserve identical reference output');
 assert(html.includes('wjdtnr4757/123'));
 assert(html.includes('wjdtnr4757/126'));
 assert(html.includes('wjdtnr4757/127'));
 assert(!html.includes('wjdtnr4757/124'));
 assert(!html.includes('wjdtnr4757/125'));
 assert(!html.includes('example.com/123'));
 assert(!result.render(rs[1],'taksong').includes('wjdtnr4757/123'));
});

 test('reviewed originals are scoped to exact region and service and verified catalog URLs',()=>{
 const region='부산광역시 기장군',other='부산광역시 기장군 기장읍';
 const row={kind:'taksong',region,keyword:'기장군탁송',topic:'차량 이동',pickup:'인수',handover:'인계',related:'/taksong/'};
 const rs=[region,other].map((full_name,i)=>({full_name,slug:'test-'+i}));
 const url='https://blog.naver.com/wjdtnr4757/123';
 const posts=[{title:'차량 이동 관련 안내',url}];
 const reviewedOriginals=[{region,kind:'taksong',post_id:'123',scope:'regional_guide',note:'지역 안내'},{region:other,kind:'taksong',post_id:'123',scope:'related_service'},{region,kind:'taksong',post_id:'999',scope:'regional_guide'}];
 const g=create({rows:[row,{...row,region:other},{...row,kind:'daeri'},{...row,kind:'daeri',region:other}],regions:rs,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/',esc:String,publishedPosts:posts,reviewedOriginals,priorityOriginals:[]});
 assert(g.render(rs[0],'taksong').includes(url));
 assert(!g.render(rs[1],'taksong').includes(url));
 assert(!g.render(rs[0],'daeri').includes(url));
 assert(!g.render(rs[0],'taksong').includes('/999'));
 });

test('two additional long-distance locality guides cite official parking location sources',()=>{
 for(const [name,place,domain] of [['대구광역시 수성구 상동','수성못공영주차장','suseong.kr'],['광주광역시 서구 금호동','금호동 764','seogufmc.or.kr']]){
 const region=regions.find(r=>r.full_name===name);assert(region);
 const key='daeri|'+name;
 assert(g.evidenceKeys.has(key));
 assert.equal(g.duplicates.has(key),name==='광주광역시 서구 금호동');
 const html=g.render(region,'daeri');assert(html.includes(place));assert(html.includes(domain));assert(html.includes('지역별 차량 위치와 이용 조건'));
 }
});

test('all 858 repeated guides show traceable local parking, transit, or address information',()=>{
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const references=require('../data/locality-address-references-20261127.json');
 const byName=new Map(regions.map(r=>[r.full_name,r]));
 const coverage={parking:0,bus:0,address:0,dispatch:0};
 for(const row of rows){
  if(!g.evidenceKeys.has(row.kind+'|'+row.region))continue;
  const html=g.render(byName.get(row.region),row.kind);
  const data=evidence[row.region] || {};
  const reference=references[row.region];
  assert(html.includes('class="locality-source-evidence"'),row.region);
  assert(html.includes(encodeURIComponent(row.region)),row.region);
  assert.equal(Number(Boolean(data.parking))+Number(Boolean(data.bus))+Number(Boolean(reference)),1,row.region);
  if(data.parking){
   coverage.parking++;
   assert(html.includes('class="locality-public-parking"'),row.region);
   for(const place of data.parking){
    assert(place.area===row.region||place.area.startsWith(row.region+' '),row.region);
    assert(place.spaces>0);
    assert.match(place.date,/^\d{4}-\d{2}-\d{2}$/);
   }
  }
  if(data.bus){
   coverage.bus++;
   assert(html.includes('class="locality-public-transit"'),row.region);
   const stop=data.bus;
   if(stop.area!==row.region){
    assert.equal(stop.area,row.region.split(' ').slice(0,-1).join(' '));
    assert(stop.name.replaceAll(' ','').startsWith(row.region.split(' ').at(-1)));
    assert(html.includes('상위 행정구역에서 마을 이름으로 확인한 정류장'));
   }
   assert(Number.isFinite(stop.lat)&&Number.isFinite(stop.lon));
  }
  if(reference){
   coverage.address++;
   assert(html.includes('class="locality-address-reference"'),row.region);
   assert.equal(new URL(reference.source).protocol,'https:');
   assert(['시설','도로'].includes(reference.type));
  }
  const count=data.completed?.[row.kind];
  assert.equal(html.includes('class="locality-dispatch-summary"'),Boolean(count));
  if(count){coverage.dispatch++;assert(Number.isInteger(count)&&count>=5);}
 }
 assert.deepEqual(coverage,{parking:502,bus:287,address:69,dispatch:6});
 console.log('BULK_858_PUBLIC_SOURCES',JSON.stringify(coverage));
});

test('Batch 39: sixteen distinct source-backed booking paragraphs retain evidence after documented source rewrites',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[
 ['강원특별자치도 강릉시 강문동','gangwon/gangreung-si/gangmun-dong','강문해변 제1공영주차장'],
 ['강원특별자치도 강릉시 옥계면','gangwon/gangreung-si/okgye-myeon','옥계성당 근처 주차장'],
 ['강원특별자치도 강릉시 저동','gangwon/gangreung-si/jeo-dong','경포대광장 주차장(충혼탑)'],
 ['충청북도 보은군 보은읍','chungbuk/boeun-gun/boeun-eup','남다리하상'],
 ['충청남도 서천군 서천읍','chungnam/seocheon-gun/seocheon-eup','서천(1) 공영주차장'],
 ['충청남도 금산군 금산읍','chungnam/geumsan-gun/geumsan-eup','엑스포주차장'],
 ['전북특별자치도 임실군 임실읍','jeonbuk/imsil-gun/imsil-eup','임실시장제2주차장'],
 ['전라남도 보성군 벌교읍','jeonnam/boseong-gun/beolgyo-eup','벌교생태공원주차장']
 ];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert(owners['/'+kind+'/'+slug+'/'],k+' existing sitemap owner');
   if(dec08ByKey.has(k)){assert(!g.targets.has(k),k+' archived source rewrite passes');assert(g.evidenceKeys.has(k),k+' historical evidence remains');}
    else assert(g.targets.has(k),k+' original editorial audit remains unchanged');
   assert(!rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' no false editorial approval');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,16);
});

test('Batch 40: twelve distinct source-backed booking paragraphs preserve editorial review and public route ownership',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[
 ['충청북도 진천군 광혜원면','chungbuk/jincheon-gun/gwanghyewon-myeon','광혜원면 화랑교 하부 공영주차장(상)'],
 ['충청북도 음성군 감곡면','chungbuk/eumseong-gun/gamgok-myeon','감곡면 공영주차장'],
 ['충청남도 예산군 예산읍','chungnam/yesan-gun/yesan-eup','도시개발사업 구역 내 공영주차장'],
 ['충청남도 공주시 유구읍','chungnam/gongju-si/yugu-eup','유구자카드 주차장'],
 ['강원특별자치도 고성군 거진읍','gangwon/goseong-gun/geojin-eup','화진포 해변'],
 ['강원특별자치도 양구군 양구읍','gangwon/yanggu-gun/yanggu-eup','한우마을']
 ];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert(owners['/'+kind+'/'+slug+'/'],k+' existing sitemap owner');
   assert(g.targets.has(k)&&g.evidenceKeys.has(k),k+' existing editorial and evidence cohort retained');
   assert(!rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' no false editorial approval');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,12);
});

test('Batch 41: twelve distinct archived-source booking paragraphs retain existing editorial and index policies',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[
 ['경상북도 칠곡군 석적읍','gyeongbuk/chilgok-gun/seokjeok-eup','팥재 주차장'],
 ['경상북도 경산시 진량읍','gyeongbuk/gyeongsan-si/jinryang-eup','경산국민체육센터 앞'],
 ['경상북도 경주시 건천읍','gyeongbuk/gyeongju-si/geoncheon-eup','KTX신경주역공영주차장'],
 ['경상남도 양산시 동면','gyeongnam/yangsan-si/dong-myeon','석산공영화물주차장'],
 ['경상남도 남해군 창선면','gyeongnam/namhae-gun/changseon-myeon','단항회센타 앞 주차장'],
 ['경상남도 하동군 진교면','gyeongnam/hadong-gun/jingyo-myeon','진교공영주차장']
 ];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert(owners['/'+kind+'/'+slug+'/'],k+' existing sitemap owner');
   assert(g.targets.has(k)&&g.evidenceKeys.has(k),k+' existing editorial and evidence cohort retained');
   assert(!rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' no false editorial approval');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,12);
});

test('Batch 42: eight distinct source-backed locality paragraphs preserve existing ownership and editorial policies',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["강원특별자치도 정선군 고한읍","gangwon/jeongseon-gun/gohan-eup","고한역앞 (철도청 임대)"],["강원특별자치도 영월군 상동읍","gangwon/yeongwol-gun/sangdong-eup","상동소방서 앞"],["강원특별자치도 정선군 정선읍","gangwon/jeongseon-gun/jeongseon-eup","공설운동장 주변 주차장"],["경기도 남양주시 화도읍","gyeonggi/namyangju-si/hwado-eup","화도 제10공영"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert.equal(owners['/'+kind+'/'+slug+'/'],'/sitemap-locality-evidence.xml');
   assert(g.targets.has(k)&&g.evidenceKeys.has(k),k+' existing editorial and evidence cohort retained');
   assert(!rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' no false editorial approval');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,8);
});

test('Batch 43: twelve distinct source-backed locality paragraphs preserve existing ownership and editorial policies',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["경기도 파주시 탄현면","gyeonggi/paju-si/tanhyeon-myeon","통일동산"],["경기도 파주시 조리읍","gyeonggi/paju-si/jori-eup","봉일천 공영"],["경기도 오산시 원동","gyeonggi/osan-si/won-dong","운암공영주차장"],["경상남도 하동군 하동읍","gyeongnam/hadong-gun/hadong-eup","섬진강 생활공원 주차장"],["경상북도 영천시 금호읍","gyeongbuk/yeongcheon-si/geumho-eup","금호공설시장 부설주차장"],["경상남도 김해시 한림면","gyeongnam/gimhae-si/hanrim-myeon","한림신봉마을"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert.equal(owners['/'+kind+'/'+slug+'/'],'/sitemap-locality-evidence.xml');
   const reviewed=['경기도 파주시 조리읍','경기도 오산시 원동'].includes(region);
   assert(g.evidenceKeys.has(k));
   assert.equal(g.targets.has(k),!reviewed,k);
   assert.equal(Boolean(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed),reviewed,k);
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,12);
});

test('Batch 44: twelve distinct source-backed locality paragraphs preserve existing ownership and editorial policies',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["강원특별자치도 양양군 양양읍","gangwon/yangyang-gun/yangyang-eup","양양시장주차장"],["강원특별자치도 영월군 북면","gangwon/yeongwol-gun/buk-myeon","마차보건지소 앞"],["경기도 용인시 처인구 모현읍","gyeonggi/yongin-si/cheoin-gu/mohyeon-eup","외대 진입로"],["경상북도 구미시 산동읍","gyeongbuk/gumi-si/sandong-eup","우항공원1"],["광주광역시 북구 운암동","gwangju/buk-gu/unam-dong","운암어린이공원 지하공영주차장"],["경상북도 문경시 문경읍","gyeongbuk/mungyeong-si/mungyeong-eup","제4주차장"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert.equal(owners['/'+kind+'/'+slug+'/'],'/sitemap-locality-evidence.xml');
   assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   assert(!g.targets.has(k),k+' original rewrite passes existing editorial checks');
   assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed original');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,12);
});

test('Batch 45: eight distinct source-backed locality paragraphs preserve existing ownership and editorial policies',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["경기도 여주시 가남읍","gyeonggi/yeoju-si/ganam-eup","가남읍 1공영주차장"],["경기도 용인시 처인구 이동읍","gyeonggi/yongin-si/cheoin-gu/idong-eup","천리 자투리주차장"],["광주광역시 북구 우산동","gwangju/buk-gu/usan-dong","우산공영주차장"],["경상남도 김해시 생림면","gyeongnam/gimhae-si/saengrim-myeon","무척산 주차장"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert.equal(owners['/'+kind+'/'+slug+'/'],'/sitemap-locality-evidence.xml');
   assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   assert(!g.targets.has(k),k+' original rewrite passes existing editorial checks');
   assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed original');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,8);
});

test('Batch 46: twelve distinct source-backed Busan and Ulsan locality paragraphs preserve existing index and editorial policy',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["부산광역시 북구 구포동","busan/buk-gu/gupo-dong","구포시장 고객전용 공영주차장"],["부산광역시 사상구 학장동","busan/sasang-gu/hakjang-dong","동영공업주변"],["부산광역시 영도구 청학동","busan/yeongdo-gu/cheonghak-dong","청학초등학교"],["부산광역시 남구 우암동","busan/nam-gu/uam-dong","당산로 공영주차장"],["부산광역시 동구 좌천동","busan/dong-gu/jwacheon-dong","고관로 제2공영"],["울산광역시 중구 다운동","ulsan/jung-gu/daun-dong","신삼호교"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert.equal(owners['/'+kind+'/'+slug+'/'],'/sitemap-locality-evidence.xml');
   assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   assert(!g.targets.has(k),k+' original rewrite passes existing editorial checks');
   assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed original');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,12);
});

test('Batch 47: ten distinct source-backed Busan locality paragraphs preserve existing index and editorial policy',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["부산광역시 동구 수정동","busan/dong-gu/sujeong-dong","수정2동 제3공영"],["부산광역시 북구 만덕동","busan/buk-gu/mandeok-dong","동원 공영주차장"],["부산광역시 서구 초장동","busan/seo-gu/chojang-dong","초장동제2공영"],["부산광역시 서구 남부민동","busan/seo-gu/nambumin-dong","남부민2동공영"],["부산광역시 사상구 모라동","busan/sasang-gu/mora-dong","모라중학교 지하(노외)"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert.equal(owners['/'+kind+'/'+slug+'/'],'/sitemap-locality-evidence.xml');
   assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   assert(!g.targets.has(k),k+' original rewrite passes existing editorial checks');
   assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed original');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,10);
});

test('Batch 48: twelve distinct source-backed locality paragraphs preserve existing index and editorial policy',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["부산광역시 사하구 당리동","busan/saha-gu/dangri-dong","사하구청 앞 공영주차장"],["부산광역시 중구 영주동","busan/jung-gu/yeongju-dong","영주 공영주차장"],["대구광역시 수성구 신매동","daegu/suseong-gu/sinmae-dong","신매3공영주차장"],["대구광역시 달성군 논공읍","daegu/dalseong-gun/nongong-eup","논공 복개천 주차장"],["대구광역시 서구 비산동","daegu/seo-gu/bisan-dong","서부시장 공영주차장"],["인천광역시 남동구 만수동","incheon/namdong-gu/mansu-dong","만수복개천2"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert.equal(owners['/'+kind+'/'+slug+'/'],'/sitemap-locality-evidence.xml');
   assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   assert(!g.targets.has(k),k+' original rewrite passes existing editorial checks');
   assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed original');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark),k+' distinct local advice');
   assert(p.length>100);
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   assert(html.includes(evidence[region].parking[0].date),k+' archived source date retained');
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,12);
});

test('Batch 72: ten source-backed Daegu guides keep canonical ownership and original editorial audit status',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["대구광역시 중구 남산동","daegu/jung-gu/namsan-dong","남산공영주차장"],["대구광역시 서구 중리동","daegu/seo-gu/jungri-dong","상리공원주차장"],["대구광역시 군위군 부계면","daegu/gunwi-gun/bugye-myeon","제2석굴암 주차장2"],["대구광역시 달서구 본동","daegu/dalseo-gu/bon-dong","학산북주차장"],["대구광역시 중구 교동","daegu/jung-gu/gyo-dong","교동공영주차장"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert(owners['/'+kind+'/'+slug+'/'],k+' existing canonical sitemap owner');
   assert(!g.targets.has(k),k+' source rewrite passes editorial checks');assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed source rewrite');assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark)&&p.length>100,k+' unique local practical guide');
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,10);
});

test('Batch 73: six distinct southeast booking guides preserve current source and canonical policy',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["경상남도 사천시 사천읍","gyeongnam/sacheon-si/sacheon-eup","제일의원노상주차장","사천읍시장노상주차장"],["경상남도 창원시 마산회원구 양덕동","gyeongnam/changwon-si/masanhoewon-gu/yangdeok-dong","산호천 노상","산호천 노상"],["울산광역시 동구 화정동","ulsan/dong-gu/hwajeong-dong","화정공영지하주차장","화정공영지하주차장"]];
 const paragraphs=new Set();
 for(const [region,slug,daeriLandmark,taksongLandmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region,landmark=kind==='daeri'?daeriLandmark:taksongLandmark;
   assert(evidence[region].parking.some(p=>p.name===landmark));
   assert(owners['/'+kind+'/'+slug+'/'],k+' existing canonical sitemap owner');
   assert(!g.targets.has(k),k+' source rewrite passes editorial checks');assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed source rewrite');assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark)&&p.length>100,k+' distinct local advice');
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,6);
});

test('Batch 76: ten distinct service-specific local guides from five priority regions',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const evidence=require('../data/locality-source-evidence-20261127.json');
 const selected=[["부산광역시 금정구 서동","busan/geumjeong-gu/seo-dong","서동미로시장공영주차장"],["강원특별자치도 강릉시 사천면","gangwon/gangreung-si/sacheon-myeon","사천항 공영주차장 1"],["경상남도 거제시 장평동","gyeongnam/geoje-si/jangpyeong-dong","장평우체국"],["울산광역시 울주군 온산읍","ulsan/ulju-gun/onsan-eup","덕신공영주차장"],["대구광역시 남구 봉덕동","daegu/nam-gu/bongdeok-dong","강당골공영주차장"]];
 const paragraphs=new Set();
 for(const [region,slug,landmark] of selected){
  const r=regions.find(x=>x.full_name===region);assert(r);
  assert(evidence[region].parking.some(p=>p.name===landmark&&(p.area===region||p.area.startsWith(region+' '))));
  for(const kind of ['daeri','taksong']){
   const k=kind+'|'+region;
   assert(owners['/'+kind+'/'+slug+'/'],k+' existing canonical sitemap owner');
   assert(!g.targets.has(k),k+' source rewrite passes editorial checks');assert(rows.find(x=>x.region===region&&x.kind===kind)?.localEvidenceReviewed,k+' reviewed source rewrite');assert(g.evidenceKeys.has(k),k+' historical evidence retained');
   const html=g.render(r,kind);
   const p=html.match(/지역별 차량 위치와 이용 조건<\/h4><p>(.*?)<\/p>/)?.[1];
   assert(p&&p.includes(landmark)&&p.length>100,k+' distinct advice');
   assert(!/완료 운행후기|상주 기사|배차 보장/.test(p));
   assert(html.includes('전국주차장정보표준데이터 보존본'));
   paragraphs.add(p);
  }
 }
 assert.equal(paragraphs.size,10);
});

test('pending locality booking descriptions use exact addresses and service-specific instructions',()=>{
 const {localityBookingDescription}=require('../lib/locality-source-evidence.cjs');
 const descriptions=new Set();
 for(const [key] of g.targets){
  const plan=g.plans.get(key),row=plan.info;
  const description=localityBookingDescription(row.region,row.kind,plan.intent,'1811-4294');
  assert(description.startsWith(row.region+' '),key);
  assert(description.includes(plan.intent[1]),key);
  assert(!descriptions.has(description),key);
  descriptions.add(description);
  const html=g.render(plan.region,row.kind);
  assert(html.includes('<a href="'+row.related+'">'+plan.intent[0]+'</a>'),key);
 }
 for(const [topic,related,expected] of [
  ['중고차 매매단지 출고','/business/used-car/','거래 차량 인수'],
  ['경매장 출고','/business/auction/','경매 차량 반출'],
  ['서비스센터 출고','/service/taksong/','정비 입출고'],
  ['사고대차 반납','/business/rental-car/','사고대차 반납']
 ])assert.equal(intentGuide({kind:'taksong',keyword:'탁송',topic,related})[0],expected);
});

test('published source bodies cover every audited guide and pass the same editorial rules',()=>{
 const revised=rows.filter(row=>row.bookingBody);
 // Exact pre-Dec9 records recovered from commit b6c0ab5a84f80bb4deed48ced824609ed613bd88.
 // All 27 changed guide files were compared; 126 later rows acquired a bookingBody.
 const followups=['a','b','c','d'].flatMap(part=>require('../data/locality-remediation-baseline-dec12-followup-'+part+'.json'));
 const dec27Followups=require('../data/locality-remediation-baseline-dec27-followup.json');
 assert.equal(followups.length,126);
 assert.equal(dec27Followups.length,23);
 followups.push(...dec27Followups);
 const followupByKey=new Map(followups.map(row=>[rowKey(row),row]));
 assert.equal(followupByKey.size,149);
 assert.equal(revised.length,1627+followups.length);
 const currentByKey=new Map(currentRows.map(row=>[rowKey(row),row]));
 for(const previous of followups){
  const k=rowKey(previous),current=currentByKey.get(k);
  assert(current?.bookingBody,k+' later rewrite retains published body');
  for(const field of ['id','region','kind','keyword','related'])assert.equal(current[field],previous[field],k+' original identity');
  assert.notDeepEqual([current.topic,current.pickup,current.handover],[previous.topic,previous.pickup,previous.handover],k+' actual source rewrite');
  for(const field of ['pickup','handover'])assert.equal(current.bookingBody[field],current[field],k+' published content equals source');
 }
 assert(revised.some(row=>row.id===2341),'Yeompo transport now has an explicit reviewed booking body');
 const archived=new Map([...require('../data/locality-remediation-baseline-104-113-a.json'),...require('../data/locality-remediation-baseline-104-113-b.json'),...require('../data/locality-remediation-baseline-114.json'),...require('../data/locality-remediation-baseline-115.json'),...require('../data/locality-remediation-baseline-116.json'),...require('../data/locality-remediation-baseline-117.json'),...require('../data/locality-remediation-baseline-118.json'),...require('../data/locality-remediation-baseline-119.json'),...require('../data/locality-remediation-baseline-120.json'),...require('../data/locality-remediation-baseline-121.json'),...require('../data/locality-remediation-baseline-122.json'),...require('../data/locality-remediation-baseline-123.json'),...require('../data/locality-remediation-baseline-124.json'),...require('../data/locality-remediation-baseline-126.json'),...require('../data/locality-remediation-baseline-127.json'),...require('../data/locality-remediation-baseline-128.json'),...require('../data/locality-remediation-baseline-129.json'),...require('../data/locality-remediation-baseline-130.json'),...require('../data/locality-remediation-baseline-131.json'),...require('../data/locality-remediation-baseline-132.json'),...require('../data/locality-remediation-baseline-133.json'),...require('../data/locality-remediation-baseline-134.json'),...require('../data/locality-remediation-baseline-135.json'),...require('../data/locality-remediation-baseline-136.json'),...require('../data/locality-remediation-baseline-137.json'),...require('../data/locality-remediation-baseline-138.json'),...require('../data/locality-remediation-baseline-139.json'),...require('../data/locality-remediation-baseline-140.json'),...require('../data/locality-remediation-baseline-141.json'),...require('../data/locality-remediation-baseline-142.json'),...require('../data/locality-remediation-baseline-143.json'),...require('../data/locality-remediation-baseline-144.json'),...require('../data/locality-remediation-baseline-145.json'),...require('../data/locality-remediation-baseline-146.json'),...require('../data/locality-remediation-baseline-147.json'),...require('../data/locality-remediation-baseline-148.json'),...require('../data/locality-remediation-baseline-152.json'),...require('../data/locality-remediation-baseline-153.json'),...require('../data/locality-remediation-baseline-154.json'),...require('../data/locality-remediation-baseline-155.json'),...require('../data/locality-remediation-baseline-156.json'),...require('../data/locality-remediation-baseline-157.json'),...require('../data/locality-remediation-baseline-158.json'),...require('../data/locality-remediation-baseline-159.json'),...require('../data/locality-remediation-baseline-160.json'),...require('../data/locality-remediation-baseline-161.json'),...require('../data/locality-remediation-baseline-162.json'),...require('../data/locality-remediation-baseline-163.json'),...require('../data/locality-remediation-baseline-164.json'),...require('../data/locality-remediation-baseline-166.json'),...require('../data/locality-remediation-baseline-recovered.json'),...require('../data/locality-remediation-baseline-805-20261204.json')].map(row=>[row.kind+'|'+row.region,row]));
 for(const row of revised){const k=row.kind+'|'+row.region;if(g.targets.has(k))continue;const previous=archived.get(k)||dec05ByKey.get(k)||dec08ByKey.get(k)||followupByKey.get(k);assert(previous,k+' improved source must have exact historical snapshot');for(const field of ['pickup','handover'])assert.equal(row.bookingBody[field],row[field],k+' current source and published body must match');}
 for(const k of g.targets.keys())assert(revised.some(row=>row.kind+'|'+row.region===k),k+' current review target has published body');
 const published=rows.map(row=>row.bookingBody?{...row,...row.bookingBody}:row);
 const issues=reviewTargets(published);
 assert.equal(issues.size,0,JSON.stringify([...issues].slice(0,5)));
});

test('Published regional booking intents separate vehicle inspections, airport handoffs, premium and overnight trips',()=>{
 const examples=[
  ['세종금남면감성리검사소탁송','자동차검사 예약 탁송'],
  ['광주동구금동공항탁송','공항 차량 인계'],
  ['대구수성구범물동프리미엄대리운전','프리미엄 기사 예약'],
  ['대구군위군군위읍심야대리운전','심야·새벽 귀가'],
  ['충북괴산군소수면수리골프대리운전','골프장 이동']
 ];
 for(const [keyword,expected] of examples){
  const row=rows.find(entry=>entry.keyword===keyword);
  assert.ok(row,keyword);
  assert.equal(intentGuide(row)[0],expected,keyword);
 }
});

test('Local pickup answers cite their location and appear once in regional HTML',()=>{
 const {bookingPlace}=require('../lib/locality-source-evidence.cjs');
 const counts={daeri:0,taksong:0};
 for(const plan of g.plans.values()){
  const {region,info}=plan;
  const html=g.render(region,info.kind);
  const withoutAnswer=g.render(region,info.kind,{includePickupAnswer:false});
  assert.ok(!withoutAnswer.includes('id="locality-pickup-answer"'),region.full_name);
  assert.ok(withoutAnswer.includes('이 주소에서 출발'),region.full_name);
  const answers=[...html.matchAll(/<div class="locality-pickup-answer" id="locality-pickup-answer">([\s\S]*?)<\/div>/g)];
  const place=bookingPlace(region.full_name);
  assert.equal(answers.length,place?1:0,region.full_name);
  if(!place)continue;
  assert.ok(answers[0][1].includes(region.full_name)&&answers[0][1].includes(place));
  const data=require('../data/locality-source-evidence-20261127.json')[region.full_name]||{};
  const parking=data.parking?.find(p=>p.name&&(p.area===region.full_name||p.area?.startsWith(region.full_name+' ')));
  const directBus=!parking&&data.bus?.name&&data.bus.area===region.full_name?data.bus:null;
  const address=require('../data/locality-address-references-20261127.json')[region.full_name];
  const childBus=!parking&&!directBus&&!(address?.name&&/^https:\/\//.test(address.source))?Object.entries(require('../data/locality-source-evidence-20261127.json')).find(([key,value])=>key.startsWith(region.full_name+' ')&&value.bus?.name===place&&value.bus.area===region.full_name)?.[1].bus:null;
  const bus=directBus||childBus;
  const area=parking?.area||bus?.area||region.full_name;
  assert.ok(answers[0][1].includes('href="https://map.naver.com/p/search/'+encodeURIComponent(area+' '+place)+'"'),region.full_name);
  assert.ok(answers[0][1].includes(parking?'주차 구역':bus?'정차가 허용되는 실제 차량 위치':require('../data/locality-address-references-20261127.json')[region.full_name]?.type==='도로'?'건물번호':'실제 차량'),region.full_name);
  assert.ok(answers[0][1].includes(parking?'주차장 위치 자료':childBus?'하위 마을 정류장 위치 자료':bus?'정류장 위치 자료':'주소·시설 위치 자료'),region.full_name);
  if(info.kind==='taksong')assert.ok(answers[0][1].includes('수령 주소와 시각'),region.full_name);
  counts[info.kind]++;
 }
 assert.deepEqual(counts,{daeri:419,taksong:400});
});

test('Regional HTML links to the cited answer and uses the published booking context', async()=>{
 const {spawn}=require('node:child_process');
 const port=38996,origin='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['server.js'],{
  cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:'ignore'
 });
 try{
  let ready=false;
  for(let attempt=0;attempt<60;attempt++){
   if(server.exitCode!==null)throw Error('Local server exited before serving the regional HTML');
   try{
    ready=(await fetch(origin+'/health',{signal:AbortSignal.timeout(1000)})).ok;
   }catch{}
   if(ready)break;
   await new Promise(resolve=>setTimeout(resolve,250));
  }
  assert.ok(ready,'Local server ready');
  for(const [url,region,kind,cited] of [
   ['/daeri/seoul/yeongdeungpo-gu/dorim-dong/','서울특별시 영등포구 도림동','daeri',true],
   ['/taksong/seoul/nowon-gu/gongreung-dong/','서울특별시 노원구 공릉동','taksong',true],
   ['/daeri/busan/dongrae-gu/','부산광역시 동래구','daeri',false]
  ]){
   const response=await fetch(origin+url,{redirect:'manual',signal:AbortSignal.timeout(15000)});
   assert.equal(response.status,200,url);
   const html=await response.text();
   const lead=html.match(/<section id="regional-direct-answer"[^>]*>([\s\S]*?)<\/section>/)?.[1];
   const {bookingBody}=rows.find(row=>row.region===region&&row.kind===kind);
   assert.ok(lead?.includes(bookingBody.topic) && lead.includes(bookingBody.pickup),url);
   assert.equal(lead.includes('href="#locality-pickup-answer"'),cited,url);
   assert.equal((html.match(/id="locality-pickup-answer"/g)||[]).length,Number(cited),url);
   if(cited){
    assert.ok(lead.includes('<div class="locality-pickup-answer" id="locality-pickup-answer">'),url+' source answer directly inside first section');
    assert.ok(html.indexOf('id="locality-pickup-answer"')<html.indexOf('id="naver-focus50-local-guide"'),url+' before longer regional guide');
   }
   assert.ok(html.includes('href="https://jeongukdaeri.kr'+url+'"'),url);
  }
 }finally{server.kill()}
});


test('139th five Seoul taksong guides preserve source identity and improve local booking guidance',()=>{
 const originals=require('../data/locality-remediation-baseline-139.json');
 assert.equal(originals.length,5);
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);}
  assert.ok(row.pickup.includes(row.region));
 }
});


test('140th five capital area taksong guides preserve identity and distinct pickup and handover instructions',()=>{
 const originals=require('../data/locality-remediation-baseline-140.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('141st five regional taksong guides preserve identity and distinct pickup and handover instructions',()=>{
 const originals=require('../data/locality-remediation-baseline-141.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('142nd five regional service guides preserve identity and distinct pickup and handover instructions',()=>{
 const originals=require('../data/locality-remediation-baseline-142.json');
 assert.equal(originals.length,5);
 assert.equal(originals.filter(row=>row.kind==='taksong').length,4);
 assert.equal(originals.filter(row=>row.kind==='daeri').length,1);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('143rd five Seoul daeri guides preserve identity and distinct meeting and destination guidance',()=>{
 const originals=require('../data/locality-remediation-baseline-143.json');
 assert.equal(originals.length,5);
 assert.ok(originals.every(row=>row.kind==='daeri'));
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
  assert.match(row.handover,/요금/);
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('144th capital area daeri guides preserve source identity and distinguish corporate payment from general booking',()=>{
 const originals=require('../data/locality-remediation-baseline-144.json');
 assert.equal(originals.length,5);
 assert.ok(originals.every(row=>row.kind==='daeri'));
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
  assert.match(row.handover,/요금/);
  if(old.keyword.includes('법인카드')){assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
  else assert.ok(!row.handover.includes('법인카드'));
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('145th regional daeri guides preserve identity and distinguish corporate, golf and tourism booking needs',()=>{
 const originals=require('../data/locality-remediation-baseline-145.json');
 assert.equal(originals.length,5);
 assert.ok(originals.every(row=>row.kind==='daeri'));
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
  assert.match(row.handover,/요금/);
  if(old.keyword.includes('법인카드')){assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
  if(old.keyword.includes('골프장')){assert.match(row.pickup,/클럽하우스/);assert.match(row.handover,/왕복/);}
  if(old.region.endsWith('강현면')){assert.match(row.pickup,/낙산해변/);assert.match(row.handover,/배차 가능 여부/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('146th regional daeri and taksong guides preserve identity and distinct customer booking instructions',()=>{
 const originals=require('../data/locality-remediation-baseline-146.json');
 assert.equal(originals.length,5);
 assert.equal(originals.filter(row=>row.kind==='taksong').length,4);
 assert.equal(originals.filter(row=>row.kind==='daeri').length,1);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
  if(old.region.endsWith('계산동'))assert.match(row.pickup,/대전광역시 유성구 계산동/);
  if(old.region.endsWith('정왕동'))assert.match(row.pickup,/반출 승인/);
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('146th booking revisions retain the original service-specific route and local topic parity',()=>{
 for(const old of require('../data/locality-remediation-baseline-146.json')){
  const row=rows.find(r=>r.id===old.id&&r.region===old.region&&r.kind===old.kind);
  assert.ok(row,old.keyword);
  assert.equal(row.related,old.related);
  assert.equal(row.bookingBody.topic,row.region+(row.kind==='daeri'?' 대리운전 | ':' 차량탁송 | ')+row.topic);
  assert.ok(row.topic!==old.topic);
 }
});


test('147th industrial, coastal cycling and golf service guides retain exact source identities and distinct booking instructions',()=>{
 const originals=require('../data/locality-remediation-baseline-147.json');
 assert.equal(originals.length,5);
 assert.equal(originals.filter(row=>row.kind==='taksong').length,4);
 assert.equal(originals.filter(row=>row.kind==='daeri').length,1);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.ok(row.pickup.includes(row.region));
  if(old.region.endsWith('후포면')||old.region.endsWith('강구면'))assert.match(row.pickup,/자전거 종주/);
  if(old.region.endsWith('대산읍'))assert.match(row.handover,/육상 탁송과 선박 운송/);
  if(old.kind==='daeri'){assert.match(row.pickup,/클럽하우스/);assert.match(row.handover,/왕복 일일기사/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('147th port, cycling and golf source revisions retain local disambiguation and topic parity',()=>{
 for(const old of require('../data/locality-remediation-baseline-147.json')){
  const row=rows.find(r=>r.id===old.id&&r.region===old.region&&r.kind===old.kind);
  assert.ok(row,old.keyword);
  assert.equal(row.related,old.related);
  assert.equal(row.bookingBody.topic,row.region+(row.kind==='daeri'?' 대리운전 | ':' 차량탁송 | ')+row.topic);
  assert.notEqual(row.topic,old.topic);
  for(const [suffix,terms] of [['대산읍',['대산리','대로리']],['후포면',['후포리','삼율리']],['강구면',['강구리','오포리']],['중앙동',['성산구','과천시 중앙동']]]){
   if(row.region.endsWith(suffix))for(const term of terms)assert.ok(row.pickup.includes(term),row.keyword+' '+term);
  }
 }
});


test('148th five regional daeri guides preserve identity and distinguish corporate and general long-distance bookings',()=>{
 const originals=require('../data/locality-remediation-baseline-148.json');
 assert.equal(originals.length,5);
 assert.ok(originals.every(row=>row.kind==='daeri'));
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));
  assert.match(row.handover,/요금/);
  if(old.keyword.includes('법인')){assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
  if(row.region.endsWith('영천동'))assert.match(row.pickup,/서대문구 영천동/);
  if(row.region.endsWith('문산읍')){assert.match(row.pickup,/문산리/);assert.match(row.pickup,/당동리/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('152nd three mountain and coastal daeri guides retain exact identities and distinguish daily-driver, passenger and vehicle-recovery services',()=>{
 const originals=require('../data/locality-remediation-baseline-152.json');
 assert.equal(originals.length,3);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(old.keyword.includes('일일기사')){assert.match(row.handover,/편도/);assert.match(row.handover,/왕복 일일기사/);}
  if(old.region.endsWith('후포면'))assert.match(row.handover,/자전거 종주 후 차량만/);
 }
 assert.equal(unique.pickup.size,3);assert.equal(unique.handover.size,3);
});


test('153rd five Seoul guides preserve source identity and distinguish rail, residential and corporate driving requests',()=>{
 const originals=require('../data/locality-remediation-baseline-153.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(row.region.endsWith('상봉동'))assert.match(row.pickup,/진주시 상봉동/);
  if(row.region.endsWith('사당동'))assert.match(row.pickup,/관악구 남현동/);
  if(row.region.endsWith('신도림동')){assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('154th five Seoul and Incheon guides preserve identity and distinct campus, residential, corporate and island booking conditions',()=>{
 const originals=require('../data/locality-remediation-baseline-154.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(row.region.endsWith('가정동')){assert.match(row.pickup,/대전광역시 유성구 가정동/);assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
  if(row.region.endsWith('장수동'))assert.match(row.pickup,/광주광역시 광산구 장수동/);
  if(row.region.endsWith('길상면')){assert.match(row.pickup,/온수리와 선두리/);assert.match(row.handover,/교량/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('155th Incheon and Seongnam guides preserve source identity and distinguish island, corporate and interchange driving requests',()=>{
 const originals=require('../data/locality-remediation-baseline-155.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(row.region.endsWith('북도면')){assert.match(row.handover,/선박 운항 여부/);assert.match(row.handover,/보장하지 않습니다/);}
  if(row.region.endsWith('석남동'))assert.match(row.pickup,/서산시 석남동/);
  if(old.keyword.includes('법인')){assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('155th final main-target check keeps island transport distinct and local booking topic consistent',()=>{
 for(const old of require('../data/locality-remediation-baseline-155.json')){
  const row=rows.find(r=>r.id===old.id&&r.region===old.region&&r.kind===old.kind);
  assert.ok(row,old.keyword);assert.equal(row.related,old.related);
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.notEqual(row.topic,old.topic);
  if(row.region.endsWith('북도면')){assert.match(row.pickup,/신도리와 시도리/);assert.match(row.handover,/선박 비용과 대리운전 요금을 별도로/);}
  if(row.region.endsWith('공촌동'))assert.match(row.pickup,/야간 보안 출입구/);
 }
});


test('156th Gyeonggi guides preserve source identity and distinguish tourism, corporate, rail and residential booking',()=>{
 const originals=require('../data/locality-remediation-baseline-156.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(row.region.endsWith('포곡읍'))assert.match(row.pickup,/삼계리와 금어리/);
  if(row.region.endsWith('심곡동'))assert.match(row.pickup,/인천광역시 서해구 심곡동/);
  if(old.keyword.includes('법인')){assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('156th main-target regression retains tourism pickup and corporate receipt guidance',()=>{
 for(const old of require('../data/locality-remediation-baseline-156.json')){
  const row=rows.find(r=>r.id===old.id&&r.region===old.region&&r.kind===old.kind);
  assert.ok(row,old.keyword);assert.notEqual(row.topic,old.topic);assert.equal(row.related,old.related);
  if(row.region.endsWith('포곡읍')){assert.match(row.pickup,/에버랜드/);assert.match(row.handover,/관광 일정/);}
  if(row.region.endsWith('심곡동'))assert.match(row.handover,/주차권 정산/);
  if(row.region.endsWith('삼송동'))assert.match(row.handover,/회사 제출용 영수증/);
 }
});


test('157th Gyeonggi and Chuncheon guides retain source identity and distinguish corporate, rail and tourism bookings',()=>{
 const originals=require('../data/locality-remediation-baseline-157.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(row.region.endsWith('신북읍'))assert.match(row.pickup,/율문리와 천전리/);
  if(row.region.endsWith('금촌동'))assert.match(row.pickup,/출차 승인 담당자/);
  if(old.keyword.includes('법인')){assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('157th main-target regression preserves rail parking, corporate settlement and tourism return conditions',()=>{
 for(const old of require('../data/locality-remediation-baseline-157.json')){
  const row=rows.find(r=>r.id===old.id&&r.region===old.region&&r.kind===old.kind);
  assert.ok(row,old.keyword);assert.notEqual(row.topic,old.topic);assert.equal(row.related,old.related);
  if(row.region.endsWith('안양동')){assert.match(row.pickup,/안양일번가/);assert.match(row.handover,/주차장 영업 마감/);}
  if(row.region.endsWith('신북읍'))assert.match(row.handover,/기사 접근과 복귀 여건/);
  if(row.region.endsWith('사우동'))assert.match(row.handover,/회사 제출용 영수증/);
 }
});


test('158th Gangwon and Chungcheong guides preserve identity and distinguish coastal, mountain, terminal and corporate bookings',()=>{
 const originals=require('../data/locality-remediation-baseline-158.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(row.region.endsWith('대포동'))assert.match(row.pickup,/이천시 대포동/);
  if(row.region.endsWith('황지동')){assert.match(row.handover,/왕복 일일기사/);assert.match(row.handover,/편도 대리운전/);}
  if(row.region.endsWith('가경동'))assert.match(row.pickup,/버스 승하차 장소/);
  if(row.region.endsWith('동문동')){assert.match(row.pickup,/대구광역시 중구 동문동/);assert.match(row.handover,/법인카드/);assert.match(row.handover,/영수증/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('158th main-target regression preserves distinct coastal pickup, daily-driver expenses and terminal meeting instructions',()=>{
 for(const old of require('../data/locality-remediation-baseline-158.json')){
  const row=rows.find(r=>r.id===old.id&&r.region===old.region&&r.kind===old.kind);
  assert.ok(row,old.keyword);assert.notEqual(row.topic,old.topic);assert.equal(row.related,old.related);
  if(row.region.endsWith('발한동'))assert.match(row.pickup,/항만 출입 제한 구역/);
  if(row.region.endsWith('황지동'))assert.match(row.handover,/식대와 통행료/);
  if(row.region.endsWith('가경동'))assert.match(row.handover,/시외버스 도착 지연/);
 }
});


test('159th Jeju and Seoul guides preserve distinct passenger-driving and unattended vehicle-transfer intent',()=>{
 const originals=require('../data/locality-remediation-baseline-159.json');
 assert.equal(originals.length,5);assert.equal(originals.filter(x=>x.kind==='taksong').length,3);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+(row.kind==='daeri'?' 대리운전 | ':' 차량탁송 | ')+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.handover,/요금/);
  if(row.kind==='taksong'){assert.match(row.handover,/수령/);assert.match(row.pickup,/키/);}
  if(row.region.endsWith('상봉동'))assert.match(row.pickup,/진주시 상봉동/);
  if(row.region.endsWith('사당동'))assert.match(row.pickup,/관악구 남현동/);
  if(row.kind==='daeri')assert.match(row.handover,/복귀/);
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('160th five Seoul and Incheon taksong guides preserve vehicle-only pickup and distinct destination handover conditions',()=>{
 const originals=require('../data/locality-remediation-baseline-160.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);assert.equal(row.kind,'taksong');
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 차량탁송 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.pickup,/키/);assert.match(row.handover,/수령/);assert.match(row.handover,/탁송 요금/);
  if(row.region.endsWith('도화동')){assert.match(row.pickup,/서울특별시 마포구 도화동/);assert.match(row.handover,/반입 승인/);}
  if(row.region.endsWith('장수동'))assert.match(row.pickup,/광주광역시 광산구 장수동/);
  if(row.region.endsWith('창천동'))assert.match(row.pickup,/기계식 주차시설/);
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('161st five Incheon and Gyeonggi taksong guides preserve source identity and distinct ferry, resort, station and corporate transfer conditions',()=>{
 const originals=require('../data/locality-remediation-baseline-161.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);assert.equal(row.kind,'taksong');
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 차량탁송 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.pickup,/키/);assert.match(row.handover,/수령/);assert.match(row.handover,/탁송 요금/);
  if(row.region.endsWith('북도면')){assert.match(row.handover,/선박 비용과 육상 탁송 요금/);assert.match(row.handover,/확정된 것으로 안내하지 않습니다/);}
  if(row.region.endsWith('길상면'))assert.match(row.pickup,/온수리와 선두리/);
  if(row.region.endsWith('포곡읍'))assert.match(row.pickup,/삼계리와 금어리/);
  if(row.region.endsWith('삼송동'))assert.match(row.pickup,/반출 승인 담당자/);
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('162nd five Gyeonggi taksong guides preserve identity and distinct residential, station and business transfer instructions',()=>{
 const originals=require('../data/locality-remediation-baseline-162.json');
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);assert.equal(row.kind,'taksong');
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 차량탁송 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.pickup,/키/);assert.match(row.handover,/수령/);assert.match(row.handover,/탁송 요금/);
  if(row.region.endsWith('심곡동'))assert.match(row.pickup,/인천광역시 서해구 심곡동/);
  if(row.region.endsWith('소사본동'))assert.match(row.pickup,/경사지 공동주택/);
  if(row.region.endsWith('선부동'))assert.match(row.handover,/정비 접수/);
  if(row.region.endsWith('안양동'))assert.match(row.pickup,/안양일번가/);
  if(row.region.endsWith('금촌동')){assert.match(row.pickup,/반출 승인 담당자/);assert.match(row.handover,/차량별 목적지 수령 담당자/);}
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('163rd five Gyeonggi and Gangwon taksong guides retain exact identities and distinct corporate, residential and coastal handovers',()=>{
 const originals=require('../data/locality-remediation-baseline-163.json');
 const terms={"1145":["대전광역시 중구 은행동","정비 접수"],"1146":["반출 승인 담당자","인계 증빙"],"1147":["기계식 주차시설","보안 출입 절차"],"1152":["항만 출입 제한 구역","기사 복귀"],"1153":["이천시 대포동","통행료"]};
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);assert.equal(row.kind,'taksong');
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 차량탁송 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.pickup,/키/);assert.match(row.handover,/수령/);assert.match(row.handover,/탁송 요금/);
  assert.ok(row.pickup.includes(terms[row.id][0]),row.keyword);assert.ok(row.handover.includes(terms[row.id][1]),row.keyword);
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});


test('163rd main-target regression preserves exact booking distinctions after retarget',()=>{
 const terms={"1145":"주차권 정산","1146":"운행 승인 범위","1147":"출고 대기","1152":"고객 이동 일정과 차량 인계 시간","1153":"통행료 포함 조건"};
 for(const old of require('../data/locality-remediation-baseline-163.json')){
  const row=rows.find(r=>r.id===old.id&&r.region===old.region&&r.kind===old.kind);
  assert.ok(row,old.keyword);assert.equal(row.related,old.related);assert.notEqual(row.topic,old.topic);
  assert.ok(row.handover.includes(terms[row.id]),row.keyword);
 }
});


test('164th five Chungcheong and Jeju taksong guides preserve identity and distinct terminal, industrial, tourism and island transfer instructions',()=>{
 const originals=require('../data/locality-remediation-baseline-164.json');
 const terms={"1156":["버스터미널","버스 출발 일정"],"1160":["인천광역시 검단구 백석동","반입 승인"],"1161":["서리와 동리","관광 일정과 차량 인계 시간"],"1187":["렌터카","선박 운송 가능 여부"],"1189":["체크아웃","선박과 육상 운송"]};
 assert.equal(originals.length,5);
 const unique={pickup:new Set(),handover:new Set()};
 for(const old of originals){
  const row=rows.find(r=>r.id===old.id&&r.kind===old.kind&&r.region===old.region);
  assert.ok(row,old.keyword);assert.equal(row.kind,'taksong');
  for(const field of ['id','region','kind','keyword','related'])assert.equal(row[field],old[field]);
  for(const field of ['pickup','handover']){assert.notEqual(row[field],old[field]);assert.equal(row.bookingBody[field],row[field]);unique[field].add(row[field]);}
  assert.equal(row.bookingBody.topic,row.region+' 차량탁송 | '+row.topic);
  assert.ok(row.pickup.includes(row.region));assert.match(row.pickup,/키/);assert.match(row.handover,/수령/);assert.match(row.handover,/탁송 요금/);
  assert.ok(row.pickup.includes(terms[row.id][0]),row.keyword);assert.ok(row.handover.includes(terms[row.id][1]),row.keyword);
 }
 assert.equal(unique.pickup.size,5);assert.equal(unique.handover.size,5);
});

test('December sync preserves every evidence link and resolves all 820 original field defects',()=>{
 const current=create({rows:currentRows,regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/',esc:String});
 assert.equal(snapshots.size,820);
 assert.deepEqual(new Set(snapshots.keys()),new Set(reviewTargets(rows).keys()));
 assert.equal(reviewTargets(currentRows).size,0);
 assert.deepEqual(current.evidenceKeys,g.evidenceKeys);
 assert.deepEqual(current.suppressed,g.suppressed);
 assert.deepEqual(new Set(current.plans.keys()),new Set(g.plans.keys()));
 for(const r of currentRows){
  const k=rowKey(r), old=snapshots.get(k);
  if(!old)continue;
  assert.equal(old.keyword,r.keyword);assert.equal(old.related,r.related);
  const changed=['topic','pickup','handover'].filter(f=>old[f]!==r[f]);
  assert(changed.length,k);
  for(const f of changed){
   // Subsequent editorial passes deliberately use a full legal locality and
   // service prefix in the rendered heading while retaining the short source
   // topic. Require the exact prefix and exact topic; body fields stay equal.
   const prefix=r.region+(r.kind==='daeri'?' 대리운전 | ':' 차량탁송 | ');
   const rendered=r.bookingBody[f];
   if(f==='topic'&&(rendered===prefix+r[f]||(r.kind==='taksong'&&rendered===r.region+' 자동차탁송 | '+r[f])))continue;
   assert.equal(r[f],rendered,k+' '+f);
  }
  const region=regions.find(x=>x.full_name===r.region);
  assert(region,k);
  if(current.evidenceKeys.has(k))assert(current.render(region,r.kind).includes('locality-batch-evidence'),k);
 }
});

test('three Dec 9 existing owned localities retain identity and grounded distinct booking advice',()=>{
 const originals=require('../data/locality-remediation-baseline-dec09-reviewed-three.json');
 const locations=require('../data/locality-source-evidence-20261127.json');
 const owners=require('../data/sitemap-url-owners.json');
 const routes={2071:'/daeri/gangwon/yangyang-gun/seo-myeon/',2470:'/daeri/gangwon/yeongwol-gun/sangdong-eup/',2434:'/daeri/gwangju/buk-gu/buk-dong/'};
 assert.equal(originals.length,3);
 for(const old of originals){
  const current=currentRows.find(x=>x.id===old.id&&x.kind===old.kind);
  assert(current);
  for(const field of ['id','region','keyword','kind','related'])assert.equal(current[field],old[field]);
  assert(owners[routes[old.id]]);
  for(const field of ['topic','pickup','handover'])assert.notEqual(current[field],old[field]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  for(const location of locations[old.region].parking)assert.ok(current.pickup.includes(location.name));
  assert(!reviewTargets(currentRows).has(rowKey(current)),rowKey(current)+' source quality');
 }
});

test('three Suncheon near-duplicate candidates retain owned URLs and distinct public-address guidance',()=>{
 const refs=require('../data/locality-address-references-20261127.json'),owners=require('../data/sitemap-url-owners.json');
 const entries=[["data/naver-regional-focus-fourteenth-daeri-100.json",1479,"전라남도 순천시 가곡동","/daeri/jeonnam/suncheon-si/gagok-dong/","중앙로","https://www.suncheon.go.kr/stay/0004/0002/?stayInfoIdx=A0040"],["data/naver-regional-focus-thirteenth-daeri-100.json",1271,"전라남도 순천시 덕월동","/daeri/jeonnam/suncheon-si/deokwol-dong/","도사동 행정복지센터","https://m.suncheon.go.kr/town/center/0004/0022/"],["data/naver-regional-focus-twelfth-daeri-100.json",1078,"전라남도 순천시 용당동","/daeri/jeonnam/suncheon-si/yongdang-dong/","용당노인복지관","https://www.suncheon.go.kr/silver/welfare/0003/0001/"]];
 const bodies=[];
 for(const [file,id,region,route,name,source] of entries){
  const row=require('../'+file).priority.find(x=>x.id===id);
  assert.equal(row.kind,'daeri');assert.equal(row.region,region);
  assert.equal(owners[route],'/sitemap-locality-evidence.xml');
  assert.deepEqual([refs[region].name,refs[region].source],[name,source]);
  assert.ok(row.pickup.includes(name));
  assert.equal(row.bookingBody.pickup,row.pickup);assert.equal(row.bookingBody.handover,row.handover);
  assert.equal(row.bookingBody.topic,region+' 대리운전 | '+row.topic);
  assert.ok(row.pickup.length>100&&row.handover.length>85);
  bodies.push(row.pickup+' '+row.handover);
 }
 assert.equal(new Set(bodies).size,3);
});
