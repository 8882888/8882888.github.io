'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {internalOwnedLinks,aiMetadata,discoveryReport}=require('../scripts/audit-live-migration-priority34.cjs');
const origin='https://jeongukdaeri.kr';
test('only ordinary owned same-domain anchors without query or nofollow count',()=>{
 const html='<a href="/daeri/busan/">Busan</a><a href="https://jeongukdaeri.kr/daeri/busan/#x">duplicate</a><a href="/taksong/busan/" rel="nofollow">no</a><a href="/daeri/seoul/?q=1">no</a><a href="https://other.example/daeri/seoul/">no</a><script>const a=\'<a href="/daeri/seoul/">no</a>\';</script><!--<a href="/daeri/seoul/">no</a>-->';
 assert.deepEqual(internalOwnedLinks(html),['/daeri/busan/']);
});
test('metadata counts actual top-level JSON-LD graph types and reports malformed JSON',()=>{
 const f=aiMetadata('<meta name="description" content="예약 안내"><meta property="og:description" content="예약 안내"><script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":"Service"}]}</script><script type="application/ld+json">{bad}</script>');
 assert.equal(f.descriptionCount,1);assert.equal(f.ogMatches,true);assert.equal(f.invalidJsonLd,1);assert.deepEqual(f.types,['Service','WebPage']);
});
test('sampled discovery distinguishes a two-hop page, missing paths and blocked intermediates',()=>{
 const make=(path,ownedLinks,robots=[])=>({path,browser:{status:200,canonical:[origin+path],ownedLinks,robots}});
 const home=make('/', ['/daeri/busan/','/daeri/seoul/']).browser;
 const r=discoveryReport(home,[make('/daeri/busan/',['/daeri/busan/haeundae-gu/']),make('/daeri/busan/haeundae-gu/',[]),make('/daeri/seoul/',['/daeri/seoul/gangnam-gu/'],[{content:'noindex'}]),make('/daeri/seoul/gangnam-gu/',[])]);
 assert.equal(r.homeDirect,1);assert.equal(r.withinTwo,2);assert.deepEqual(r.notReachedInSample,['/daeri/seoul/','/daeri/seoul/gangnam-gu/']);assert.equal(r.entries[1].via,'/daeri/busan/');
});
