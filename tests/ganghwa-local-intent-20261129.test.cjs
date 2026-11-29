'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {create}=require('../lib/ganghwa-local-intent-20261129.cjs');
const owners=require('../data/sitemap-url-owners.json');
const root='인천광역시 강화군';
const areas={'':'','강화읍':'ganghwa-eup','교동면':'gyodong-myeon','길상면':'gilsang-myeon','내가면':'naega-myeon','선원면':'seonwon-myeon','불은면':'bureun-myeon','양도면':'yangdo-myeon'};
const regions=new Map(Object.entries(areas).map(([n,slug])=>{const full_name=root+(n?' '+n:'');return [full_name,{full_name,slug}]}));
const servicePath=(r,k)=>'/'+k+'/incheon/ganghwa-gun/'+(r.slug?r.slug+'/':'');
const seo=create({regionByFullName:regions,servicePath,esc:x=>String(x).replace(/&/g,'&amp;').replace(/"/g,'&quot;')});
test('Ganghwa owner-provided booking guidance covers sixteen existing public URLs without changing sitemap ownership',()=>{
 const guides=new Set();
 for(const r of regions.values())for(const k of ['daeri','taksong']){
  assert.ok(owners[servicePath(r,k)],servicePath(r,k));
  const html=seo.section(r,k);
  assert.match(html,/id="ganghwa-local-intent-20261129"/);
  assert.match(html,/견적 조회 예시이며 완료 운행 또는 확정 요금이 아닙니다/);
  assert.match(html,/tel:18775245/);
  assert.match(html,/tel:18114294/);
  assert.ok(html.includes('/fare/?service='+k));
  assert.ok(html.includes(servicePath(r,k==='daeri'?'taksong':'daeri')));
  const p=html.match(/<h2>.*?<\/h2><p>(.*?)<\/p>/)?.[1];
  assert.ok(p&&p.length>90);guides.add(p);
 }
 assert.equal(guides.size,16);
 for(const k of ['daeri','taksong']){
  const m=seo.meta(regions.get(root),k);assert.ok(m.title.length<80&&m.description.length<80);
 }
 assert.equal(seo.section({full_name:'경기도 김포시'},'daeri'),'');
});
test('island and long-distance search queries link to exact existing canonical service routes',()=>{
 const cases={'강화새벽대리운전':['','daeri'],'석모도아침대리운전':['','daeri'],'유니아일랜드CC골프장대리운전':['','daeri'],'민머루해수욕장탁송':['','taksong'],'교동도낚시터새벽대리운전':['교동면','daeri'],'동검도펜션자동차탁송':['길상면','taksong'],'외포리장거리대리운전':['내가면','daeri'],'황청낚시터대리운전':['내가면','daeri'],'초지항대리운전':['길상면','daeri'],'강화24시대리운전':['','daeri']};
 for(const [q,[n,k]] of Object.entries(cases))assert.equal(seo.resolve(q),servicePath(regions.get(root+(n?' '+n:'')),k),q);
 for(const q of ['석모도','삼산면대리운전','화도면대리운전','서울새벽대리운전','강화맛집추천'])assert.equal(seo.resolve(q),null,q);
});
test('server uses existing canonical renderers and preserves archive evidence and original number',()=>{
 const s=fs.readFileSync('server.js','utf8');
 assert.ok(s.includes("const ganghwaLocalIntent=require('./lib/ganghwa-local-intent-20261129.cjs')"));
 assert.ok(s.includes("ganghwaLocalIntent.resolve(searchIntent)"));
 assert.ok(s.includes("ganghwaReviewLead+ganghwaArchiveTable+regionHistoryAllLink+(busanReviewPage||ganghwaReviewPage?"));
 assert.ok(s.includes("(ganghwaReviewPage?ganghwaLocalIntent.section(r,kind):'')"));
 assert.ok(s.includes("ganghwaLocalMeta?.title")&&s.includes("ganghwaLocalMeta?.description"));
 assert.equal(require('../data/ride-history.json').length,2591);
});
