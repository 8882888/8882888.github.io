'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','server.js'),'utf8');
test('actual regional quote renderer preserves full locality names, origin and phone without external requests',async()=>{
 const start=source.indexOf('async function regionalQuoteLinks(r,kind){'),end=source.indexOf('\nfunction regionalUsage(r,kind){',start);
 assert.ok(start>=0&&end>start);
 const context={esc:s=>String(s),PHONE:'1811-4294',regionalRouteDestinations:()=>['서울역'],cachedRoadDistance:()=>{throw Error('unexpected external lookup')}};
 const render=vm.runInNewContext('('+source.slice(start,end).trim()+')',context);
 for(const [name,full_name] of [['영동','경기도 안성시 영동'],['계동','경기도 안성시 계동'],['진량읍','경상북도 경산시 진량읍'],['중구','서울특별시 중구']]){
  for(const kind of ['daeri','taksong']){
   const label=kind==='daeri'?'대리운전':'탁송';
   const html=await render({name,full_name},kind);
   assert.ok(html.includes('<h2>'+full_name+' '+label+' 출발·도착지별'));
   assert.ok(html.includes('<h3>'+full_name+' '+label+' 예약·기사 배차 안내'));
   assert.ok(html.includes('<td>'+full_name+'</td>'));
   assert.ok(html.includes('from='+encodeURIComponent(full_name)));
   assert.ok(html.includes('href="tel:18114294"'));
   assert.ok(html.includes('조회 필요'));
  }
 }
});
