'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {aliases,resolve}=require('../lib/gangwon-priority-search-20261129.cjs');
const {full_names}=require('../data/legal-regions/10.json');
const regions=new Map(full_names.map(full_name=>[full_name,{full_name}]));
const path=(r,k)=>'/'+k+'/'+r.full_name;
test('every explicit Gangwon alias resolves both services to the same real legal locality',()=>{
 for(const [a,n] of Object.entries(aliases))for(const [suffix,k] of [['탁송','taksong'],['자동차탁송','taksong'],['대리운전','daeri'],['장거리대리운전','daeri'],['심야대리','daeri'],['새벽탁송','taksong']]){
  const actual=resolve(a+suffix,regions,path);assert.ok(actual,a+suffix);assert.equal(actual.region.full_name,n);assert.equal(actual.kind,k);assert.equal(actual.url,path(regions.get(n),k));assert.equal(actual.url,actual.canonical);
 }
 for(const q of ['강원랜드','강원랜드호텔예약','춘천사북면탁송','사북면대리운전','민둥산등산','오대산종주탁송','진부역시간표','광주탁송'])assert.equal(resolve(q,regions,path),null,q);
 assert.equal(resolve('강원랜드대리운전',regions,path).region.full_name,'강원특별자치도 정선군 사북읍');
});
test('four focused township paths have a single existing feed owner; routing and card previews share resolver',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 for(const k of ['daeri','taksong'])for(const name of ['jinbu-myeon','daegwanryeong-myeon'])assert.equal(owners['/'+k+'/gangwon/pyeongchang-gun/'+name+'/'],'/sitemap-locality-evidence.xml');
 const s=fs.readFileSync(require.resolve('../server.js'),'utf8');
 assert.match(s,/const gangwon=gangwonPrioritySearch\.resolve\(query,regionByFullName,servicePath\)/);
 assert.match(s,/gangwonPrioritySearch\.resolve\(searchIntent,regionByFullName,servicePath\)\?\.url/);
 assert.ok(s.includes('displayBrand+gangwonCardContext'));
});

test('resort service aliases, four Paradise choices and verified existing canonical links',()=>{
 const mod=require('../lib/gangwon-priority-search-20261129.cjs'),owners=require('../data/sitemap-url-owners.json');
 const registry=new Map(require('node:fs').readdirSync(require('node:path').join(__dirname,'../data/legal-regions')).filter(f=>/^\d{2}\.json$/.test(f)).flatMap(f=>require('../data/legal-regions/'+f).full_names).map(n=>[n,{full_name:n,slug:n}]));
 const officialPath=(r,k)=>'/'+k+mod.sites.find(x=>x[0]===r.full_name)[4];
 for(const k of ['daeri','taksong']){
  const suffix=k==='daeri'?'대리운전':'탁송';
  assert.equal(mod.generic('파라다이스'+suffix),k);
  assert.equal(mod.paradise('파라다이스'+suffix,registry,officialPath),null);
  for(const site of mod.sites){
   const x=mod.paradise(site[3][0]+'심야장거리'+suffix,registry,officialPath);
   assert.equal(x.region.full_name,site[0]);assert.ok(owners[x.url]);
   const section=mod.section(registry.get(site[0]),k,String);
   assert.ok(section.includes('resort-transport-local-20261204')&&section.includes(site[2])&&section.includes('/fare/?service='+k));
  }
  for(const n of ['정선군','정선군 사북읍','정선군 고한읍'])assert.ok(mod.section(registry.get('강원특별자치도 '+n),k,String).includes('resort-transport-local-20261204'));
  assert.ok(mod.national(k).includes('id="paradise-transport-'+k+'"'));
  const html=fs.readFileSync(require('node:path').join(__dirname,'../service/long-distance-'+k+'/index.html'),'utf8');
  assert.ok(html.includes('id="resort-intercity-departures-20261204"'));
 }
 assert.equal(mod.resolve('사북야간장거리대리운전',regions,path).region.full_name,'강원특별자치도 정선군 사북읍');
 assert.equal(mod.generic('파라다이스호텔예약'),null);
 assert.equal(mod.paradise('파라다이스게임',registry,officialPath),null);
});

test('nine named accommodation locations connect both services, without new facility URLs',()=>{
 const m=require('../lib/gangwon-priority-search-20261129.cjs');
 assert.equal(m.facilities.length,9);
 for(const f of m.facilities)for(const a of f[2])for(const [suffix,k] of [['대리운전','daeri'],['심야장거리대리운전','daeri'],['탁송','taksong'],['장거리자동차탁송','taksong']]){
  const x=m.resolve(a+suffix,regions,path);assert.equal(x?.region.full_name,'강원특별자치도 정선군 '+f[1]);assert.equal(x.kind,k);
 }
 for(const a of ['하이원','하이원리조트','하이원콘도','하이원스키장'])assert.equal(m.resolve(a+'탁송',regions,path).region.full_name,'강원특별자치도 정선군');
 for(const n of ['사북읍','고한읍'])for(const k of ['daeri','taksong']){
  const full='강원특별자치도 정선군 '+n;
  const html=m.section({...regions.get(full),slug:'test'},k,String);
  for(const f of m.facilities.filter(f=>f[1]===n)){assert.ok(html.includes(f[0]));assert.ok(html.includes(f[4]));}
  assert.ok(html.includes('시설 위치 참고'));assert.ok(html.includes('/fare/?service='+k));
 }
});

test('Gangwon Land card searches retain existing locality',()=>{for(const q of ['강원랜드카드대리운전','강원랜드심야신용카드대리운전','강원랜드새벽체크카드대리운전','강원랜드장거리카드결제대리운전','강원랜드법인카드대리운전'])assert.equal(resolve(q,regions,path)?.region.full_name,'강원특별자치도 정선군 사북읍',q);assert.equal(resolve('강원랜드카드탁송',regions,path),null);});

test('Gangwon Land exact commercial intent leads to the existing Sabuk landing',()=>{const m=require('../lib/gangwon-priority-search-20261129.cjs');const full='강원특별자치도 정선군 사북읍';const html=m.section({full_name:full,slug:'test'},'daeri',String);assert.ok(html.includes('<h2>강원랜드대리운전·정선카지노대리운전'));for(const city of ['횡성','부산','대구','광주'])assert.ok(html.includes(city),city);assert.ok(m.national('daeri').includes('href="/daeri/gangwon/jeongseon-gun/sabuk-eup/">강원랜드대리운전'));});

test('exact Gangwon phone and quote queries preserve service and real region',()=>{
 const variants=[['대리운전전화번호','daeri'],['대리운전비용조회','daeri'],['대리운전요금','daeri'],['대리운전금액','daeri'],['대리비','daeri'],['대리비조회','daeri'],['탁송전화번호','taksong'],['자동차탁송비용','taksong'],['탁송비견적','taksong'],['차량탁송금액','taksong']];
 for(const [alias,fullName] of Object.entries(aliases))for(const [suffix,kind] of variants){
  const result=resolve(alias+suffix,regions,path);assert.equal(result?.region.full_name,fullName,alias+suffix);assert.equal(result.kind,kind);assert.equal(result.url,result.canonical);
 }
 for(const q of ['강원랜드전화번호','강원랜드요금','강원랜드호텔예약','정선카지노입장료','춘천사북면대리운전전화번호','강원랜드대리운전기사모집','광주탁송비'])assert.equal(resolve(q,regions,path),null,q);
});
