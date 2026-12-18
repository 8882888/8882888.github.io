'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
const rides=JSON.parse(fs.readFileSync(path.join(root,'data/ride-history.json'),'utf8'));
assert.equal(rides.length,2591,'Do not inflate actual completed ride counts');
assert(home.includes('<title>전국대리운전 실제 운행후기·24시탁송 | 카드대리운전·자동차탁송 요금조회</title>'),'Home title retains review-first search intent, preferred Korean site name and card-driver/vehicle-transport intents');
assert(home.includes('2,591건 실제 운행후기')&&home.includes('href="/reviews/history/"'),
 'First screen must link the verified 2,591-ride archive without requiring a duplicate claim');
assert(home.includes('2,591건 실제 운행후기'),'First screen CTA should link actual archive');
assert(home.includes('href="/reviews/history/"'),'Actual ride CTA remains directly clickable');
assert(home.includes('href="#homepage-fare-top"'),'Fare calculator remains one click away');
assert(home.includes('href="tel:18114294"'),'Actual booking phone remains directly clickable');
assert(home.includes('최종 요금은 별도 확정합니다'),'Honest current pricing notice remains visible');
assert(!home.includes('업계 1위')&&!home.includes('대리고보다'),'No unsupported ranking or superiority claims');
assert(home.includes('<link rel="canonical" href="https://jeongukdaeri.kr/">'),'Original canonical domain is preserved');
const searchConfig=JSON.parse(fs.readFileSync(path.join(root,'data/seo-pages.json'),'utf8'));
const primary=searchConfig.pages.find(page=>page.path==='/');
assert(primary,'Homepage must have one canonical SEO metadata definition');
assert(home.includes('<title>'+primary.title+'</title>'),'Homepage title and central SEO config must match');
assert(home.includes('<meta name="description" content="'+primary.description+'">'),'Homepage meta description and SEO config must match');
assert(home.includes('<meta property="og:description" content="'+primary.description+'">'),'Open Graph description must match central SEO config');
for(const term of ['전국대리운전','자동차탁송','예상요금','예약','실제 완료 운행기록']){
 assert(primary.description.includes(term),'Homepage search intent lost: '+term);
}
assert(Array.from(primary.description).length<=80,'Homepage and Open Graph descriptions must meet Naver 80-character guidance');
const body=home.split('</head>')[1]||'';
for(const term of ['전국탁송','24시탁송','대리비','대리비견적','탁송비','탁송비견적']){
 assert(body.includes(term),'Preserve existing visible service and fare guidance: '+term);
}
assert(home.includes('<meta property="og:image:type" content="image/png">'),'OG image must be PNG');
assert(home.includes('"encodingFormat":"image/png"'),'Homepage image JSON-LD must match actual PNG response');
assert(home.includes('<h1>전국대리운전 · 전국자동차탁송 '),'The user-requested broad national designated-driver intent leads the visible H1');
assert(home.includes('href="/daeri/">전국대리운전 지역별 예약·요금 안내</a>'),'First-screen customer-intent link points to the existing service canonical');
assert(home.indexOf('<!-- HOMEPAGE_VERIFIED_DAERI -->')>0&&home.indexOf('<!-- HOMEPAGE_VERIFIED_DAERI -->')<home.indexOf('<!-- HOMEPAGE_VERIFIED_TAKSONG -->'),'Real designated-driver examples precede transport examples');
console.log('PASS: source-backed 2,591 ride proof, concise national service title and one-tap quote/phone');
