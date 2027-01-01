'use strict';
// Protect real 17-province location autocomplete, homonym disambiguation,
// and the one-tap mobile quote/telephone path without fabricated location data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {createNationwideLocalityExplorer}=require('../lib/nationwide-locality-explorer');
const regions=[],byFull=new Map(),bySlug=new Map(),childrenByParent=new Map();
for(let i=1;i<=17;i++){
 const doc=JSON.parse(read('data/legal-regions/'+String(i).padStart(2,'0')+'.json'));
 for(const full_name of doc.full_names){
  if(byFull.has(full_name))continue;
  const parts=full_name.split(' '),name=parts.at(-1),parent=byFull.get(parts.slice(0,-1).join(' '));
  if(parts.length>1)assert(parent,'Missing actual administrative parent '+full_name);
  const region={name,full_name,slug:'locality-'+regions.length,parent_slug:parent?.slug||null};
  regions.push(region);byFull.set(full_name,region);bySlug.set(region.slug,region);
  if(parent){const xs=childrenByParent.get(parent.slug)||[];xs.push(region);childrenByParent.set(parent.slug,xs)}
 }
}
assert(regions.length>=20562,'Preserve nationwide 20,562 locality baseline');
const explorer=createNationwideLocalityExplorer({regions,bySlug,childrenByParent,servicePath:(r,kind)=>'/'+kind+'/area/'+r.slug+'/'});
const expectFirst=(input,service,fullName)=>{
 const suggestions=explorer.suggestions(input,{kind:service});
 assert(suggestions.length>0&&suggestions.length<=8,'Suggestion count must be bounded '+input);
 assert.equal(suggestions[0].full_name,fullName,'Wrong first administrative match '+input);
 assert(suggestions[0].service_url.startsWith('/'+service+'/'),'Wrong customer service detail '+input);
 assert(suggestions[0].quote_url.startsWith('/fare/?service='+service+'&from='),'Missing honest route quote link');
};
expectFirst('부산','taksong','부산광역시');
expectFirst('서울 강남구','daeri','서울특별시 강남구');
expectFirst('세종 나성동','daeri','세종특별자치시 (직할) 나성동');
expectFirst('강화군 양도면','daeri','인천광역시 강화군 양도면');
expectFirst('부산해운대구우동탁송비견적','taksong','부산광역시 해운대구 우동');
expectFirst('제주제주시연동탁송견적','taksong','제주특별자치도 제주시 연동');
// Typo correction is restricted to search service suffixes and reuses canonical destinations.
for(const prefix of ['부산해운대구우동','강화군양도면','제주제주시연동']){
 for(const tail of ['','예약','비견적','비용','요금조회','전화예약']){
  const correct=prefix+'탁송'+tail, typo=prefix+'탁소'+tail;
  assert.deepEqual(explorer.suggestions(typo,{kind:'daeri'}),explorer.suggestions(correct,{kind:'daeri'}),typo);
  assert(explorer.suggestions(typo,{kind:'daeri'})[0]?.service_url.startsWith('/taksong/'),typo);
  assert.deepEqual(explorer.resolve(typo),explorer.resolve(correct),typo);
 }
}
assert.deepEqual(explorer.suggestions('강화군양도면24시탁소예약'),explorer.suggestions('강화군양도면24시탁송예약'));
assert.equal(explorer.resolve('중구탁소'),null,'Ambiguous typo must not choose an arbitrary locality');
assert.deepEqual(explorer.suggestions('존재하지않는탁소'),[]);
assert.deepEqual(explorer.suggestions('탁소마을'),explorer.suggestions('탁소마을',{kind:'taksong'}));
const homonyms=explorer.suggestions('중구',{kind:'daeri',limit:12});
assert(homonyms.length>1,'Do not collapse different 중구 regions');
assert.equal(new Set(homonyms.map(x=>x.full_name)).size,homonyms.length,'Disambiguate with full addresses');
assert.equal(explorer.resolve('중구대리운전'),null,'Never redirect ambiguous shorthand to a random city');
assert.deepEqual(explorer.suggestions(''),[],'No all-country suggestions for a blank query');
assert.deepEqual(explorer.suggestions('서'),[],'Avoid a huge result for one character');
assert.deepEqual(explorer.suggestions('대구양도면대리운전'),[],'Do not invent a non-existent subarea');
const max=explorer.suggestions('동',{kind:'taksong',limit:40});
assert.equal(max.length,0,'Single-letter search must be limited');
assert(explorer.suggestions('서울',{limit:100}).length<=12,'Hard cap to 12 suggestions');
const server=read('server.js'),home=read('index.html');
// Directory labels must not expose the internal Sejong grouping; preserve actual region URLs.
const sejong=byFull.get('세종특별자치시');
assert(sejong);
assert(explorer.childrenFor(sejong).some(r=>r.name==='나성동'));
assert(explorer.childrenFor(sejong).every(r=>r.name!=='(직할)'));
assert(server.includes("const publicRegions=regions.filter(r=>!['(직할)','직할'].includes(r.name))"));
assert(server.includes("const parts=r.full_name.split(' ').filter(p=>!['(직할)','직할'].includes(p))"));
assert(server.includes("const fullName=regionalAreaHierarchy(r).map(x=>x.name).join(' ')"));
assert(server.includes("const children=nationwideExplorer.childrenFor(r)"));

assert(server.includes("if(pathname==='/api/locality-suggest'){"),'Autocomplete JSON API route missing');
assert(server.includes('nationwideExplorer.suggestions(query,{kind,limit:8})'),'API must use real 17-province dataset');
assert(server.includes("res.setHeader('x-robots-tag','noindex, nofollow')"),'Autocomplete must not be indexed');
// Both homepage variants hide the internal grouping only in displayed text.
const localityLabelLine="place.textContent=String(item.full_name||'').replace(/(?:^|\\s)(?:\\(직할\\)|직할)(?=\\s|$)/g,' ').replace(/\\s+/g,' ').trim();";
for(const source of [home,read('assets/home-locality.js')]){
 assert(source.includes(localityLabelLine),'Public locality display normalization missing');
 assert(source.includes("link('지역 안내',item.service_url,true)"),'Canonical locality target must remain unchanged');
}
const label=(name)=>{const place={},item={full_name:name};place.textContent=String(item.full_name||'').replace(/(?:^|\s)(?:\(직할\)|직할)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();return place.textContent;};
assert.equal(label('세종특별자치시 (직할) 나성동'),'세종특별자치시 나성동');
assert.equal(label('세종특별자치시 직할 나성동'),'세종특별자치시 나성동');
assert.equal(label('부산광역시 중구'),'부산광역시 중구');
assert.equal(label('경기도 직할리'),'경기도 직할리');
const first=home.indexOf('id="homepage-fare-form"'),search=home.indexOf('id="nationwide-live-locality-20261107"'),services=home.indexOf('id="keyword-service-navigation-20261106"');
const quick=home.indexOf('class="home-task-links"'),fareSection=home.indexOf('id="homepage-fare-top"');
assert(quick>0&&quick<fareSection&&fareSection<first&&first<search&&search<services,'Keep the first-screen shortcuts, quote form, locality search, and primary services in customer-first order');
const shortcutGroup=home.match(/<div class="home-task-links"[^>]*>([\s\S]*?)<\/div>/);
assert(shortcutGroup,'First-screen customer shortcuts missing');
for(const id of ['homepage-fare-top','nationwide-live-locality-20261107']){
 assert(shortcutGroup[1].includes('href="#'+id+'"'),'Missing first-screen shortcut to '+id);
 assert.equal(home.split('id="'+id+'"').length-1,1,'Each shortcut target must exist exactly once: '+id);
}
assert(!home.includes('id="dynamic-service-card-search-20261103"'),'Retired dynamic card search must not reappear');
assert(home.includes('id="nationwide-live-query-20261107"')&&home.includes('id="nationwide-live-results-20261107"'),'Accessible input and live results missing');
assert(home.includes("fetch('/api/locality-suggest?'"),'Client must query actual locality suggestions');
assert(home.includes("document.createElement('a')")&&home.includes("a.textContent=text"),'Safe DOM links are required');
assert(home.includes('href="tel:18114294"'),'National quote consultation phone must remain');
const match=home.match(/<script id="nationwide-live-search-client-20261107">([\s\S]*?)<\/script>/);
assert(match,'Live client script missing');
assert.doesNotThrow(()=>new Function(match[1]),'Live search JavaScript syntax invalid');
assert.equal(JSON.parse(read('data/ride-history.json')).length,2591,'Verified ride history must be preserved');
console.log('PASS 17-province live locality search, 20562 actual places, ambiguity safeguards, mobile quote/phone');

const provinceAliases=['서울','부산','대구','인천','광주광역시','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'];
let checked=0;
for(const p of provinceAliases)for(const category of ['리조트','호텔','모텔','골프장'])for(const [suffix,kind] of [['심야대리운전','daeri'],['장거리자동차탁송','taksong']]){
 const x=explorer.resolvePlaceCategory(p+category+suffix);
 assert.ok(x,p+category+suffix);assert.equal(x.kind,kind);assert.equal(x.canonical,x.url);assert.equal(x.category,category);checked++;
}
assert.equal(checked,136);
for(const q of ['중구호텔대리운전','광주모텔탁송','없는지명리조트탁송','호텔예약'])assert.equal(explorer.resolvePlaceCategory(q),null,q);
const keywordExpansion=require('../lib/keyword-card-expansion');
for(const q of ['호텔대리운전','전국모텔심야대리운전','리조트장거리탁송','전국골프장자동차탁송']){
 const x=keywordExpansion.resolve(q);assert.ok(x,q);assert.ok(/\/activities\/(stay|golf)\/$/.test(x.url));assert.ok(keywordExpansion.svg(x.slug));
}
console.log('PASS 136 province/category/service combinations plus generic accommodation and golf routes');

 // An owned village under an unowned administrative parent must have a direct
 // crawlable link from its nearest owned ancestor, without dropping customer links.
{
 const rows=[
  {slug:'p',name:'경기도',full_name:'경기도',level:'시도'},
  {slug:'c',name:'가평군',full_name:'경기도 가평군',parent_slug:'p',level:'군'},
  {slug:'m',name:'조종면',full_name:'경기도 가평군 조종면',parent_slug:'c',level:'면'},
  {slug:'v',name:'현리',full_name:'경기도 가평군 조종면 현리',parent_slug:'m',level:'리'},
  {slug:'w',name:'상리',full_name:'경기도 가평군 조종면 상리',parent_slug:'m',level:'리'}
 ];
 const bySlug=new Map(rows.map(r=>[r.slug,r]));
 const childrenByParent=new Map([['p',[rows[1]]],['c',[rows[2]]],['m',[rows[3],rows[4]]]]);
 const servicePath=(r,k)=>'/'+k+'/'+r.slug+'/';
 const nav=createNationwideLocalityExplorer({regions:rows,bySlug,childrenByParent,servicePath});
 const owners={'/daeri/p/':'/sitemap-daeri.xml','/daeri/c/':'/sitemap-daeri.xml','/daeri/v/':'/sitemap-daeri.xml','/taksong/c/':'/sitemap-taksong.xml'};
 const county=nav.chooser(rows[1],'daeri',{owners});
 assert.match(county,/<a href="\/daeri\/v\/" style=/,'Owned village canonical remains a normal link');
 assert.match(county,/경기도 가평군 조종면 현리대리운전/,'Bridge uses fully qualified label');
 assert.equal((county.match(/href="\/daeri\/v\/"/g)||[]).length,1);
 assert.match(county,/<a href="\/daeri\/m\/" style=/,'Customer can still visit the unregistered parent');
 assert.match(county,/href="\/fare\/\?service=daeri&amp;from=[^"]+" rel="nofollow"/,'Prefilled quote variants remain clickable but are not presented as canonical discovery');
 assert.doesNotMatch(nav.chooser(rows[1],'taksong',{owners}),/href="\/taksong\/v\/"/,'Never cross service-specific ownership');
 assert.match(nav.chooser(rows[2],'daeri',{owners}),/href="\/daeri\/w\/"/,'Unregistered locality remains available to a customer');
 assert.doesNotMatch(nav.chooser(rows[0],'daeri',{owners}),/href="\/daeri\/v\/"/,'Bridge is attached to nearest owned ancestor only');
}
console.log('PASS nationwide canonical links bridge missing intermediate sitemap owners and preserve customer quote actions');
