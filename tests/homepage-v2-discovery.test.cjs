'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {links,facts,isBlocked,canonicalMatches}=require('../scripts/check-homepage-v2-discovery.cjs');
test('extract actual owned links, not script strings, external URLs or query duplicates',()=>{
 const html='<a href="/daeri/">A</a><a href="https://jeongukdaeri.kr/taksong/">B</a><a href="/daeri/">duplicate</a><a href="/fare/?from=A">query</a><a href="https://example.com/daeri/">external</a><script>let x="<a href=\\"/region/\\">";</script>';
 assert.deepEqual(links(html),['/daeri/','/taksong/']);
});
test('detect canonical, index blocks and invalid structured data',()=>{
 const html='<title>test</title><meta name="description" content="test"><link href="https://jeongukdaeri.kr/daeri/" rel="canonical"><meta name="robots" content="index,follow"><meta property="og:image" content="/x.png"><h1>heading</h1><script type="application/ld+json">{"@type":"Service"}</script>';
 const v=facts(html);assert.ok(canonicalMatches(v,'/daeri/'));assert.equal(v.invalidSchema,0);assert.equal(v.h1,1);assert.equal(isBlocked(v),false);assert.equal(isBlocked(facts(html,'noindex, follow')),true);assert.equal(facts(html+'<script type="application/ld+json">{bad}</script>').invalidSchema,1);
});
