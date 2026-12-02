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
