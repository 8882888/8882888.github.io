'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{render}=require('../lib/national-hub-v2.cjs'),{provinces}=require('../lib/homepage-v2.cjs'),owners=require('../data/sitemap-url-owners.json');
for(const kind of ['daeri','taksong'])test('national canonical '+kind+' preserves exact head, province links and booking functions',()=>{
 const head='<html><head><title>existing title</title><link rel="canonical" href="https://jeongukdaeri.kr/'+kind+'/"><meta name="robots" content="index,follow">';
 const html=render({legacy:head+'</head><body>old</body></html>',kind});
 assert.ok(html.startsWith(head));assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.ok(html.includes('name="service" value="'+kind+'"'));
 assert.ok(html.includes('action="/fare/"')&&html.includes('action="/region/"'));
 assert.ok(html.includes('/reviews/history/?kind='+kind)&&html.includes('id="reservation-guide"'));
 for(const [,p] of provinces){const route='/'+kind+'/'+p+'/';assert.ok(owners[route]);assert.ok(html.includes('href="'+route+'"'));}
 assert.ok((html.match(/<a\b/g)||[]).length<65);
 assert.doesNotMatch(html,/<img\b|1670-3385|U전국서비스/);
});


test('forward and reverse estimates keep the historical evidence in its actual direction',()=>{
 const row={service:'taksong',path:'/reviews/verified/0123456789abcdef/',rideDate:'2026-11-30',departure:'검사 출발',destination:'검사 도착',fare:'50,000원'};
 const quote=x=>'/fare/?'+new URLSearchParams({service:x.service,from:x.departure,to:x.destination});
 const out=render({legacy:'<html><head><title>test</title></head><body></body></html>',kind:'taksong',cases:[row],rideFareUrl:quote});
 assert.ok(out.includes(quote(row).replace(/&/g,'&amp;')));
 assert.ok(out.includes(quote({...row,departure:row.destination,destination:row.departure}).replace(/&/g,'&amp;')));
 assert.ok(out.includes('반대 방향은 별도 예상요금 조회'));
 assert.equal((out.match(/당시 50,000원/g)||[]).length,1);
});
