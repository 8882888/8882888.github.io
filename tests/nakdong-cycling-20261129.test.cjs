'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const url='/route-taksong/courses/nakdonggang/',page=read('route-taksong/courses/nakdonggang/index.html'),server=read('server.js');
const expansion=require('../lib/keyword-card-expansion');
test('Eleven Nakdong itinerary stages link 22 directions using existing center IDs, not new index URLs',()=>{
 const block=page.match(/<section id="nakdong-stage-pickup-20261129">[\s\S]*?<\/section>/)[0];
 const ids=['27','21','28','29','30','31','32','33','34','35','36','37'].map(n=>'center-'+n);
 const known=new Set(json('data/cycling-certification-centers.json').centers.map(c=>c.id));
 const pairs=[...block.matchAll(/href="\/route-taksong\/centers\/\?from=([^&]+)&amp;to=([^"]+)"/g)].map(m=>[m[1],m[2]]);
 assert.equal(pairs.length,22);assert.ok(ids.every(id=>known.has(id)));
 for(let i=0;i<11;i++){assert.deepEqual(pairs[i*2],[ids[i],ids[i+1]]);assert.deepEqual(pairs[i*2+1],[ids[i+1],ids[i]]);}
 assert.equal((block.match(/<li>/g)||[]).length,11);
 assert.ok(block.includes('새로 만들지 않았습니다'));
 for(const p of ['route-taksong/index.html','route-taksong/centers/index.html','special/cycling-trail-transport/index.html'])assert.ok(read(p).includes(url+'#nakdong-stage-pickup-20261129'));
 assert.equal(json('data/sitemap-url-owners.json')[url],'/sitemap-priority.xml');
});
test('One canonical title, concise description and matching WebPage metadata; original rate table and images retained',()=>{
 const title=page.match(/<title>([^<]+)<\/title>/)[1],desc=page.match(/<meta name="description" content="([^"]+)"/)[1];
 const ld=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.ok(title.includes('낙동강자전거길종주'));assert.ok(desc.includes('낙동강자전거길종주탁송'));assert.ok([...desc].length<=80);
 assert.equal(ld.name,title);assert.equal(ld.description,desc);assert.equal(ld.url,'https://jeongukdaeri.kr'+url);
 assert.equal((page.match(/<h1\b/g)||[]).length,1);
 const table=page.match(/<section id="nakdong-owner-fares-20261128">[\s\S]*?<\/section>/)[0];
 assert.equal((table.match(/<tr><th scope="row"/g)||[]).length,16);
 assert.equal((table.match(/>10만원<\/td>/g)||[]).length,12);
 assert.ok(table.includes('풀코스 별도 견적'));assert.ok(page.includes('/assets/cycling-routes/nakdonggang-taksong.svg'));
});
test('Core and segmented cycling search terms resolve to the existing dedicated Nakdong canonical',()=>{
 for(const q of ['낙동강자전거길종주','낙동강자전거길종주탁송','낙동강자전거길탁송요금','낙동강자전거길부분종주','낙동강자전거길부분종주탁송','낙동강자전거길분할종주탁송','낙동강길자전거종주','낙동강길자전거종주탁송']){
 assert.ok(server.includes("'"+q+"':'"+url+"'"),q);assert.equal(expansion.resolve(q)?.url,url,q);
 }
});
test('Busan original verified review lead remains ahead of supplemental owner records',()=>{
 assert.ok(server.includes("regionalAnswerFirst+(busanReviewPage?'':ownerReview.regional(r,kind))+regionalEvidenceJourneys.render(r,kind)"));
 assert.ok(server.includes("reviewFirstSummary+busanReviewLead+(busanReviewPage?ownerReview.regional(r,kind):'')"));
});

test('Official approximate Nakdong stage distances are shown with separate full-course distance and rider reservation planning',()=>{
 const block=page.match(/<section id="nakdong-stage-pickup-20261129">[\s\S]*?<\/section>/)[0];
 const distances=[...block.matchAll(/자전거길 구간 거리:<\/strong> 약 (\d+)km/g)].map(m=>Number(m[1]));
 assert.deepEqual(distances,[65,11,17,19,35,26,23,38,55,55,35]);
 assert.ok(block.includes('389km')&&block.includes('379km')&&block.includes('자동차 운행거리로 사용하지 않습니다'));
 assert.equal((block.match(/라이딩 코스와 일정:/g)||[]).length,11);
 assert.equal((block.match(/자동차탁송 인수·인계:/g)||[]).length,11);
 const planning=page.match(/<section id="nakdong-rider-planning-20261203">[\s\S]*?<\/section>/)[0];
 for(const phrase of ['전체 수계종주','주말 부분 종주','부산 출발 역종주','예약할 때 한 번에 알려주면 좋은 사항','차종·운행 가능 상태·열쇠 전달 방법'])assert.ok(planning.includes(phrase),phrase);
});
