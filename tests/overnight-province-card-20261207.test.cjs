'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'assets/region-card-preview.js'),'utf8');
const start=source.indexOf(' const liveCityCards=['),end=source.indexOf(' // Existing SVGs verified',start);
assert.ok(start>=0&&end>start);
const match=vm.runInNewContext(source.slice(start,end)+'\nliveCityMatch');
const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
test('exact overnight intents on 17 known province names resolve without API, to existing daeri canonical',()=>{
 const rows=[['서울','seoul'],['부산','busan'],['대구','daegu'],['인천','incheon'],['광주광역시','gwangju'],['대전','daejeon'],['울산','ulsan'],['세종','sejong'],['경기도','gyeonggi'],['강원','gangwon'],['충북','chungbuk'],['충남','chungnam'],['전북','jeonbuk'],['전남','jeonnam'],['경북','gyeongbuk'],['경남','gyeongnam'],['제주도','jeju']];
 for(const [name,slug] of rows)for(const intent of ['야간','심야','24시','24시간','새벽']){
  const q=name+' '+intent+' 대리운전',data=match(q,'taksong'),url='/daeri/'+slug+'/';
  assert.ok(data,q);assert.equal(data.cards.length,1);assert.equal(data.cards[0].kind,'daeri');assert.equal(data.cards[0].url,url);assert.ok(owners[url]);assert.equal(data.cards[0].displayKeyword,q.replace(/\s/g,''));assert.equal(data.cards[0].phone,'1811-4294');
 }
});
test('ambiguous or non-province inputs still use server lookup, no invented region',()=>{
 for(const q of ['광주 야간 대리운전','제주 심야 대리운전','세종 조치원읍 야간 대리운전','강릉 야간 대리운전','세종 야간 탁송'])assert.equal(match(q,'daeri'),null,q);
 assert.equal(match('세종탁송','taksong').cards[0].url,'/taksong/sejong/');
});
