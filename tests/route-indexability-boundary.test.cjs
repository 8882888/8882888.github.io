'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const create=require('../lib/route-keyword-pages');
const provinces=['서울특별시','부산광역시','인천광역시','대전광역시','대구광역시','광주광역시'];
const regions=provinces.map((name,i)=>({slug:'area-'+(i+1),name,full_name:name,level:'시도'}));
regions.push({slug:'area-7',name:'강서구',full_name:'서울특별시 강서구',level:'구'});
const origin=(n)=>regions.find(r=>r.full_name===n);
const html=(title,description,body,canonical)=>'<html><head><title>'+title+'</title><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="'+canonical+'"><meta name="description" content="'+description+'"></head><body>'+body+'</body></html>';
function app(rides=[]){return create({regions,esc:x=>String(x),layout:html,label:r=>r.name,host:'jeongukdaeri.kr',servicePath:(r,k)=>'/'+k+'/'+r.slug+'/',historicalRides:rides});}
const uri=pathname=>new URL('https://jeongukdaeri.kr'+pathname);
const route=(a,b,k='taksong')=>'/routes/'+k+'/'+origin(a).slug+'/'+origin(b).slug+'/';
const isNoindex=s=>/name="robots" content="noindex,nofollow"/.test(s);
test('arbitrary unverified regional pair stays usable but is not a search landing page',()=>{
 const r=route('대전광역시','인천광역시');
 const out=app().handle(r,uri(r));
 assert.equal(out.status,200);
 assert.equal(isNoindex(out.body),true);
 assert.ok(out.body.includes('rel="canonical" href="https://jeongukdaeri.kr'+r+'"'));
 assert.match(out.body,/요금·예약/);
 assert.doesNotMatch(out.body,/실제 운행완료 후기/);
});
test('hand-authored useful corridor remains indexable even without fabricated ride',()=>{
 const r=route('서울특별시','부산광역시');
 const out=app().handle(r,uri(r));
 assert.equal(out.status,200);
 assert.match(out.body,/name="robots" content="index,follow,max-image-preview:large"/);
 assert.match(out.body,/서울에서 부산 탁송: 장거리 인계 준비/);
 assert.doesNotMatch(out.body,/실제 운행완료 후기/);
});
test('a genuinely verified directional route stays indexable with actual source record',()=>{
 const rides=[{id:'excel-1',service:'taksong',rawDeparture:'서울특별시',rawDestination:'대전광역시',date:'2026-10-01',fare:'150,000원'}];
 const r=route('서울특별시','대전광역시');
 const out=app(rides).handle(r,uri(r));
 assert.equal(out.status,200);
 assert.match(out.body,/name="robots" content="index,follow,max-image-preview:large"/);
 assert.match(out.body,/실제 운행완료 후기/);
 assert.ok(out.body.includes('/reviews/history/excel-1/'));
});
test('route sitemaps list only approved and verified corridors, not arbitrary combinations',()=>{
 const r=route('대전광역시','인천광역시'),keep=route('서울특별시','부산광역시');
 const x=app().handle('/sitemap-route-taksong.xml',uri('/sitemap-route-taksong.xml'));
 assert.equal(x.status,200);
 assert.ok(x.body.includes(keep));
 assert.ok(!x.body.includes(r));
 const n=app().handle('/sitemap-nationwide-route-taksong-01.xml',uri('/sitemap-nationwide-route-taksong-01.xml'));
 assert.equal(n.status,200);
 assert.ok(!n.body.includes(r));
});
test('regional route nav advertises only editorial or actually completed corridors',()=>{
 const out=app().links(origin('서울특별시'),'taksong');
 assert.ok(out.includes(route('서울특별시','부산광역시')));
 assert.ok(!out.includes(route('서울특별시','인천광역시')));
 assert.match(out,/전국 시·군·구·읍·면·동·리 도착지 전체 조회/);
});
test('customer directory remains available for fare lookup and intentionally noindex',()=>{
 const p='/routes/taksong/area-1/';
 const out=app().handle(p,uri(p));
 assert.equal(out.status,200);
 assert.equal(isNoindex(out.body),true);
 assert.match(out.body,/area-2/);
});

test('nationwide directional keyword resolver supports qualified pairs, service variants and reverse direction without guessing',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
 const start=src.indexOf('function directionalServiceTarget('),end=src.indexOf('const liveCardLabel=',start);
 assert(start>=0&&end>start);
 const resolveTarget=vm.runInNewContext(src.slice(start,end)+'\ndirectionalServiceTarget',{URLSearchParams});
 const rows={
  '서울':['서울특별시'],'부산':['부산광역시'],'대구':['대구광역시'],'인천':['인천광역시'],
  '울산':['울산광역시'],'경주':['경상북도 경주시'],'포항':['경상북도 포항시'],
  '기장군':['부산광역시 기장군'],'정관읍':['부산광역시 기장군 정관읍'],'강화군양도면':['인천광역시 강화군 양도면'],
  '강남구':['서울특별시 강남구'],'해운대구':['부산광역시 해운대구'],
  '중구':['서울특별시 중구','부산광역시 중구'],'광주':['광주광역시','경기도 광주시'],
  '강서':['서울특별시 강서구','부산광역시 강서구'],'서울특별시강서구':['서울특별시 강서구'],'부산특별시강서구':[],
  '부산광역시중구':['부산광역시 중구'],'서울특별시중구':['서울특별시 중구'],
  '서울강남구':['서울특별시 강남구'],'대구수성구':['대구광역시 수성구'],
  '세종나성동':['세종특별자치시 (직할) 나성동'],'대구광역시':['대구광역시']
 };
 const lookup=q=>(rows[q.replace(/\s+/g,'')]||[]).map(full_name=>({full_name,name:full_name.split(' ').at(-1)}));
 const cases=[
 ['부산대구탁송','부산광역시','대구광역시','taksong'],
 ['대구부산대리운전','대구광역시','부산광역시','daeri'],
 ['울산 경주 장거리탁송요금조회','울산광역시','경상북도 경주시','taksong'],
 ['경주포항24시탁송예약','경상북도 경주시','경상북도 포항시','taksong'],
 ['포항에서 경주까지 대리비','경상북도 포항시','경상북도 경주시','daeri'],
 ['기장군+강남구 탁송비용','부산광역시 기장군','서울특별시 강남구','taksong'],
 ['정관읍 → 강화군양도면 자동차탁송','부산광역시 기장군 정관읍','인천광역시 강화군 양도면','taksong'],
 ['부산광역시중구에서 서울특별시중구 대리운전','부산광역시 중구','서울특별시 중구','daeri'],
 ['대구수성구+서울강남구 24시카드대리운전전화예약','대구광역시 수성구','서울특별시 강남구','daeri'],
 ['세종나성동대구광역시탁소예약','세종특별자치시 (직할) 나성동','대구광역시','taksong'],
 ['서울부산','서울특별시','부산광역시','taksong']
 ];
 for(const [q,from,to,service] of cases){
  const target=resolveTarget(q,lookup);
  assert(target,q);
  const u=new URL(target,'https://jeongukdaeri.kr');
  assert.equal(u.pathname,'/route-search/',q);
  assert.equal(u.searchParams.get('from'),from,q);
  assert.equal(u.searchParams.get('to'),to,q);
  assert.equal(u.searchParams.get('service'),service,q);
  assert.equal(u.searchParams.has('auto'),false,q);
 }
 let options=null;
 assert.equal(resolveTarget('강서부산탁송',lookup,'taksong',x=>options=x),null);
 assert.equal(options.kind,'taksong');
 assert.equal(options.candidates.length,2);
 assert(options.candidates.some(x=>x.query==='서울특별시 강서구에서 부산광역시 탁송'));
 assert(options.candidates.some(x=>x.query==='부산광역시 강서구에서 부산광역시 탁송'));
 assert(src.includes("pathname==='/keyword-card/directional-route.svg'"));
 assert(src.includes("url:routeKeywordPages.path(a,b,kind)"));
 const client=fs.readFileSync(path.join(__dirname,'../assets/region-card-preview.js'),'utf8');
 assert(client.includes("from:card.from,to:card.to"));
 assert(client.includes("from:card.to,to:card.from"));
 for(const q of ['중구부산탁송','광주대구대리','부산부산탁송','서울강남구탁송','없는지역부산탁송','부산↔대구탁송','대구부산','부산탁송'])assert.equal(resolveTarget(q,lookup),null,q);
});

test('eight authored city and district corridors remain independently indexable, discoverable, and do not invent rides',()=>{
 const instance=app();
 for(const [a,b] of [['대구광역시','부산광역시'],['부산광역시','대구광역시'],['서울특별시 강서구','부산광역시'],['부산광역시','서울특별시 강서구']]){
  for(const k of ['taksong','daeri']){
   const p=route(a,b,k),out=instance.handle(p,uri(p));
   assert.equal(out.status,200,p);
   assert.equal(isNoindex(out.body),false,p);
   assert.doesNotMatch(out.body,/실제 운행완료 후기/,p);
   assert.ok(instance.links(origin(a),k).includes(p),p);
   const sm='/sitemap-route-'+k+'.xml';
   assert.ok(instance.handle(sm,uri(sm)).body.includes(p),p);
  }
 }
});

test('district abbreviations use the actual legal region data and do not silently choose Gangseo',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const rows=[];
 for(let i=1;i<=17;i++){
  const data=JSON.parse(read('data/legal-regions/'+String(i).padStart(2,'0')+'.json'));
  for(const full_name of data.full_names){
   const parts=full_name.split(' '),name=parts.at(-1);
   rows.push({full_name,name,slug:'fixture-'+rows.length,level:parts.length===1?'시도':name.endsWith('구')?'구':'other'});
  }
 }
 const byFull=new Map(rows.map(r=>[r.full_name,r]));
 const compact=v=>String(v||'').replace(/\s+/g,'');
 const regionAncestors=r=>r.full_name.split(' ').map((_,i,parts)=>byFull.get(parts.slice(0,i+1).join(' '))).filter(Boolean);
 const seoRegionBase=r=>r.level==='시도'?r.name.replace(/특별시$|광역시$/,''):r.name;
 const resolvedLiveCardAliases=raw=>rows.filter(r=>compact(r.full_name)===compact(raw));
 const code=read('server.js'),start=code.indexOf('const directionalDistrictAliases=new Map();'),end=code.indexOf('function directionalServiceTarget(',start);
 assert(start>=0&&end>start);
 const resolve=vm.runInNewContext(code.slice(start,end)+'\nresolveDirectionalAliases',{regions:rows,regionAncestors,seoRegionBase,compact,resolvedLiveCardAliases});
 const names=q=>Array.from(resolve(q),r=>r.full_name);
 assert(names('강서').includes('서울특별시 강서구'));
 assert(names('강서').includes('부산광역시 강서구'));
 assert.deepEqual(names('서울강서'),['서울특별시 강서구']);
 assert.deepEqual(names('부산강서'),['부산광역시 강서구']);
 assert.deepEqual(names('서울특별시 강서구'),['서울특별시 강서구']);
 assert(names('강남').includes('서울특별시 강남구'));
 assert(code.includes('id="directional-locality-choice-20261217"'));
 assert(code.includes("directionalServiceTarget(query,resolveDirectionalAliases"));
});
