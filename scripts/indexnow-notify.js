#!/usr/bin/env node
'use strict';
// Submit only genuinely changed, canonical priority URLs. Naver accepts
// IndexNow notifications but a 200/202 is not evidence of indexing or rank.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const key='770f921af32e749f64c1d447c607ea42';
const root=path.resolve(__dirname,'..');
const priorityPaths=Object.freeze(require('../data/region-journey-links.json').pages.map(p=>p.path));
const blogHashtagPaths=Object.freeze(require('../data/blog-hashtags-priority.json').articles.map(p=>'/blog/daeri-regions/'+p.slug+'/'));
if(blogHashtagPaths.length!==30||new Set(blogHashtagPaths).size!==30)throw Error('Expected thirty blog canonical URLs');
if(priorityPaths.length!==10||new Set(priorityPaths).size!==10)throw Error('Expected ten unique regional source URLs');
const dryRun=process.argv.includes('--dry-run');
const base=new URL(dryRun?(process.argv[process.argv.indexOf('--dry-run')+1]||'http://localhost:3000/'):'https://jeongukdaeri.kr/');
if(fs.readFileSync(path.join(root,key+'.txt'),'utf8').trim()!==key)throw Error('Invalid local IndexNow key file');
// These service pages have a curated canonical and deliberate sitemap owner.
const changedServiceHtml=Object.freeze({
 'route-taksong/index.html':'/route-taksong/',
 '지리산탁송/index.html':'/지리산탁송/',
 'route-taksong/courses/eastcoast/index.html':'/route-taksong/courses/eastcoast/',
 'route-taksong/courses/seomjin/index.html':'/route-taksong/courses/seomjin/',
 'route-taksong/courses/geumgang/index.html':'/route-taksong/courses/geumgang/',
 'route-taksong/courses/yeongsan/index.html':'/route-taksong/courses/yeongsan/',
 'route-taksong/courses/ocheon/index.html':'/route-taksong/courses/ocheon/',
 'business/rental-car/index.html':'/business/rental-car/',
 'business/used-car/index.html':'/business/used-car/',
 'business/auction/index.html':'/business/auction/',
 'business/export-port/index.html':'/business/export-port/',
 'blog/guides/service-center-car-transfer/index.html':'/blog/guides/service-center-car-transfer/',
 'service/taksong-purpose/index.html':'/service/taksong-purpose/',
 'route-taksong/courses/nakdonggang/index.html':'/route-taksong/courses/nakdonggang/',
 'special/cycling-trail-transport/index.html':'/special/cycling-trail-transport/',
 'special/national-cycling-tour/index.html':'/special/national-cycling-tour/',
 'service/corporate/index.html':'/service/corporate/',
 'service/golf/index.html':'/service/golf/',
 'service/taksong/index.html':'/service/taksong/',
 'service/daily-driver/index.html':'/service/daily-driver/',
 'service/long-distance-daeri/index.html':'/service/long-distance-daeri/',
 'service/long-distance-taksong/index.html':'/service/long-distance-taksong/',
 'special/24-hour-service/index.html':'/special/24-hour-service/'
});
// Individually reviewed source-to-canonical mappings outside the priority hub.
 // This is not a general sitemap allowlist. Keep unregistered candidates excluded.
const reviewedLocalityTargets=Object.freeze([
  ["daeri|전라남도 강진군 군동면","/daeri/jeonnam/gangjin-gun/gundong-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2887,"/sitemap-daeri.xml"],
  ["daeri|전라남도 강진군 대구면","/daeri/jeonnam/gangjin-gun/daegu-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2889,"/sitemap-daeri.xml"],
  ["daeri|전라남도 순천시 가곡동","/daeri/jeonnam/suncheon-si/gagok-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1479,"/sitemap-locality-evidence.xml"],
  ["daeri|전라남도 순천시 덕월동","/daeri/jeonnam/suncheon-si/deokwol-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1271,"/sitemap-locality-evidence.xml"],
  ["daeri|전라남도 순천시 용당동","/daeri/jeonnam/suncheon-si/yongdang-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1078,"/sitemap-locality-evidence.xml"],
  [
    "daeri|제주특별자치도 제주시 오라이동",
    "/daeri/jeju/jeju-si/orai-dong/",
    "data/naver-regional-focus-fourteenth-daeri-100.json",
    1493,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|제주특별자치도 제주시 오라이동",
    "/taksong/jeju/jeju-si/orai-dong/",
    "data/naver-regional-focus-fourteenth-taksong-100.json",
    1393,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|인천광역시 서해구 가좌동",
    "/taksong/incheon/seohae-gu/gajwa-dong/",
    "data/naver-regional-focus-fourteenth-taksong-100.json",
    1333,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|전북특별자치도 군산시 미장동",
    "/daeri/jeonbuk/gunsan-si/mijang-dong/",
    "data/naver-regional-focus-fourteenth-daeri-100.json",
    1475,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|경상남도 김해시 어방동",
    "/daeri/gyeongnam/gimhae-si/eobang-dong/",
    "data/naver-regional-focus-fourteenth-daeri-100.json",
    1489,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|부산광역시 금정구 부곡동",
    "/daeri/busan/geumjeong-gu/bugok-dong/",
    "data/naver-regional-focus-thirteenth-daeri-100.json",
    1217,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|대구광역시 달서구 호산동",
    "/daeri/daegu/dalseo-gu/hosan-dong/",
    "data/naver-regional-focus-thirteenth-daeri-100.json",
    1220,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|부산광역시 강서구 범방동",
    "/taksong/busan/gangseo-gu/beombang-dong/",
    "data/naver-regional-focus-fourteenth-taksong-100.json",
    1314,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|대구광역시 달서구 월성동",
    "/taksong/daegu/dalseo-gu/wolseong-dong/",
    "data/naver-regional-focus-tenth-100.json",
    713,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|부산광역시 강서구",
    "/daeri/busan/gangseo-gu/",
    "data/naver-regional-focus-fourth-50.json",
    181,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|부산광역시 수영구",
    "/daeri/busan/suyeong-gu/",
    "data/naver-regional-focus-fourth-50.json",
    182,
    "/sitemap-localities-district.xml"
  ],
  [
    "daeri|부산광역시 사하구",
    "/daeri/busan/saha-gu/",
    "data/naver-regional-focus-fourth-50.json",
    183,
    "/sitemap-localities-district.xml"
  ],
  [
    "daeri|부산광역시 금정구",
    "/daeri/busan/geumjeong-gu/",
    "data/naver-regional-focus-fourth-50.json",
    184,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|부산광역시 남구",
    "/daeri/busan/nam-gu/",
    "data/naver-regional-focus-fourth-50.json",
    185,
    "/sitemap-localities-district.xml"
  ],
  [
    "taksong|부산광역시 중구",
    "/taksong/busan/jung-gu/",
    "data/naver-regional-focus-next-50.json",
    53,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|부산광역시 서구",
    "/taksong/busan/seo-gu/",
    "data/naver-regional-focus-next-50.json",
    55,
    "/sitemap-verified-regions.xml"
  ],
  [
    "daeri|부산광역시 연제구",
    "/daeri/busan/yeonje-gu/",
    "data/naver-regional-focus-next-50.json",
    83,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|부산광역시 강서구 명지동",
    "/taksong/busan/gangseo-gu/myeongji-dong/",
    "data/naver-regional-focus-seventh-100.json",
    408,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|부산광역시 연제구",
    "/taksong/busan/yeonje-gu/",
    "data/naver-regional-focus-next-50.json",
    51,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|대구광역시 북구",
    "/daeri/daegu/buk-gu/",
    "data/naver-regional-focus-fourth-50.json",
    186,
    "/sitemap-localities-district.xml"
  ],
  [
    "daeri|대구광역시 달성군",
    "/daeri/daegu/dalseong-gun/",
    "data/naver-regional-focus-fourth-50.json",
    187,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|부산광역시 남구",
    "/taksong/busan/nam-gu/",
    "data/naver-regional-focus-next-50.json",
    52,
    "/sitemap-verified-regions.xml"
  ],
  [
    "taksong|부산광역시 동구",
    "/taksong/busan/dong-gu/",
    "data/naver-regional-focus-next-50.json",
    54,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|부산광역시 사상구",
    "/daeri/busan/sasang-gu/",
    "data/naver-regional-focus-next-50.json",
    84,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|대구광역시 중구",
    "/daeri/daegu/jung-gu/",
    "data/naver-regional-focus-fourth-50.json",
    188,
    "/sitemap-localities-district.xml"
  ],
  [
    "daeri|대구광역시 남구",
    "/daeri/daegu/nam-gu/",
    "data/naver-regional-focus-fourth-50.json",
    189,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|부산광역시 금정구 선동",
    "/daeri/busan/geumjeong-gu/seon-dong/",
    "data/naver-regional-focus-fifteenth-daeri-100.json",
    1614,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|부산광역시 금정구 선동",
    "/taksong/busan/geumjeong-gu/seon-dong/",
    "data/naver-regional-focus-fifteenth-taksong-100.json",
    1514,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|대구광역시 중구",
    "/taksong/daegu/jung-gu/",
    "data/naver-regional-focus-next-50.json",
    56,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|부산광역시 강서구 명지동",
    "/daeri/busan/gangseo-gu/myeongji-dong/",
    "data/naver-regional-focus-seventh-100.json",
    458,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|대구광역시 달서구 상인동",
    "/taksong/daegu/dalseo-gu/sangin-dong/",
    "data/naver-regional-focus-seventh-100.json",
    412,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|대구광역시 남구",
    "/taksong/daegu/nam-gu/",
    "data/naver-regional-focus-next-50.json",
    57,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|부산광역시 강서구 구랑동",
    "/daeri/busan/gangseo-gu/gurang-dong/",
    "data/naver-regional-focus-nineteenth-daeri-100.json",
    2414,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|대구광역시 서구",
    "/taksong/daegu/seo-gu/",
    "data/naver-regional-focus-next-50.json",
    58,
    "/sitemap-verified-regions.xml"
  ],
  [
    "taksong|부산광역시 강서구 구랑동",
    "/taksong/busan/gangseo-gu/gurang-dong/",
    "data/naver-regional-focus-nineteenth-taksong-100.json",
    2314,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|부산광역시 강서구 생곡동",
    "/daeri/busan/gangseo-gu/saenggok-dong/",
    "data/naver-regional-focus-seventeenth-daeri-100.json",
    2013,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|부산광역시 금정구 두구동",
    "/daeri/busan/geumjeong-gu/dugu-dong/",
    "data/naver-regional-focus-seventeenth-daeri-100.json",
    2015,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|부산광역시 강서구 생곡동",
    "/taksong/busan/gangseo-gu/saenggok-dong/",
    "data/naver-regional-focus-seventeenth-taksong-100.json",
    1913,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|부산광역시 금정구 두구동",
    "/taksong/busan/geumjeong-gu/dugu-dong/",
    "data/naver-regional-focus-seventeenth-taksong-100.json",
    1915,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|부산광역시 강서구 죽림동",
    "/daeri/busan/gangseo-gu/jukrim-dong/",
    "data/naver-regional-focus-sixteenth-daeri-100.json",
    1818,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|대구광역시 군위군",
    "/taksong/daegu/gunwi-gun/",
    "data/naver-regional-focus-next-50.json",
    59,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|부산광역시 강서구 죽림동",
    "/taksong/busan/gangseo-gu/jukrim-dong/",
    "data/naver-regional-focus-sixteenth-taksong-100.json",
    1718,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|부산광역시 강서구 눌차동",
    "/daeri/busan/gangseo-gu/nulcha-dong/",
    "data/naver-regional-focus-twentieth-daeri-100.json",
    2612,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|부산광역시 금정구 금성동",
    "/daeri/busan/geumjeong-gu/geumseong-dong/",
    "data/naver-regional-focus-twentieth-daeri-100.json",
    2613,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|대구광역시 달서구",
    "/daeri/daegu/dalseo-gu/",
    "data/naver-regional-focus-next-50.json",
    85,
    "/sitemap-verified-regions.xml"
  ],
  [
    "taksong|부산광역시 강서구 눌차동",
    "/taksong/busan/gangseo-gu/nulcha-dong/",
    "data/naver-regional-focus-twentieth-taksong-100.json",
    2512,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|대구광역시 달서구 상인동",
    "/daeri/daegu/dalseo-gu/sangin-dong/",
    "data/naver-regional-focus-seventh-100.json",
    462,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|대구광역시 달서구 장동",
    "/daeri/daegu/dalseo-gu/jang-dong/",
    "data/naver-regional-focus-twentieth-daeri-100.json",
    2621,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|대구광역시 군위군 군위읍",
    "/daeri/daegu/gunwi-gun/gunwi-eup/",
    "data/naver-regional-focus-eighteenth-daeri-100.json",
    2209,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|대구광역시 군위군 군위읍",
    "/taksong/daegu/gunwi-gun/gunwi-eup/",
    "data/naver-regional-focus-eighteenth-taksong-100.json",
    2109,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|서울특별시 강남구 삼성동",
    "/taksong/seoul/gangnam-gu/samseong-dong/",
    "data/naver-regional-focus-eighth-100.json",
    501,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|대구광역시 북구 관음동",
    "/daeri/daegu/buk-gu/gwaneum-dong/",
    "data/naver-regional-focus-nineteenth-daeri-100.json",
    2421,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 서구 상리동",
    "/daeri/daegu/seo-gu/sangri-dong/",
    "data/naver-regional-focus-nineteenth-daeri-100.json",
    2422,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 수성구 성동",
    "/daeri/daegu/suseong-gu/seong-dong/",
    "data/naver-regional-focus-nineteenth-daeri-100.json",
    2423,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 달성군 구지읍",
    "/daeri/daegu/dalseong-gun/guji-eup/",
    "data/naver-regional-focus-nineteenth-daeri-100.json",
    2424,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 서구 상리동",
    "/taksong/daegu/seo-gu/sangri-dong/",
    "data/naver-regional-focus-nineteenth-taksong-100.json",
    2322,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 북구 동호동",
    "/daeri/daegu/buk-gu/dongho-dong/",
    "data/naver-regional-focus-seventeenth-daeri-100.json",
    2021,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 수성구 성동",
    "/taksong/daegu/suseong-gu/seong-dong/",
    "data/naver-regional-focus-nineteenth-taksong-100.json",
    2323,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 달성군 구지읍",
    "/taksong/daegu/dalseong-gun/guji-eup/",
    "data/naver-regional-focus-nineteenth-taksong-100.json",
    2324,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 수성구 이천동",
    "/daeri/daegu/suseong-gu/icheon-dong/",
    "data/naver-regional-focus-seventeenth-daeri-100.json",
    2023,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 중구 전동",
    "/daeri/daegu/jung-gu/jeon-dong/",
    "data/naver-regional-focus-seventeenth-daeri-100.json",
    2025,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 서구 평리동",
    "/daeri/daegu/seo-gu/pyeongri-dong/",
    "data/naver-regional-focus-seventeenth-daeri-100.json",
    2026,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|경기도 화성시 동탄구 반송동",
    "/taksong/gyeonggi/hwaseong-si/dongtan-gu/bansong-dong/",
    "data/naver-regional-focus-eighth-100.json",
    533,
    "/sitemap-priority.xml"
  ],
  [
    "taksong|대구광역시 수성구 이천동",
    "/taksong/daegu/suseong-gu/icheon-dong/",
    "data/naver-regional-focus-seventeenth-taksong-100.json",
    1923,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 중구 전동",
    "/taksong/daegu/jung-gu/jeon-dong/",
    "data/naver-regional-focus-seventeenth-taksong-100.json",
    1925,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 서구 평리동",
    "/taksong/daegu/seo-gu/pyeongri-dong/",
    "data/naver-regional-focus-seventeenth-taksong-100.json",
    1926,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 중구 도원동",
    "/daeri/daegu/jung-gu/dowon-dong/",
    "data/naver-regional-focus-sixteenth-daeri-100.json",
    1820,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 동구 도동",
    "/daeri/daegu/dong-gu/do-dong/",
    "data/naver-regional-focus-sixteenth-daeri-100.json",
    1823,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 남구 이천동",
    "/daeri/daegu/nam-gu/icheon-dong/",
    "data/naver-regional-focus-sixteenth-daeri-100.json",
    1824,
    "/sitemap-daeri.xml"
  ],
  [
    "taksong|제주특별자치도 제주시 노형동",
    "/taksong/jeju/jeju-si/nohyeong-dong/",
    "data/naver-regional-focus-eighth-100.json",
    550,
    "/sitemap-taksong.xml"
  ],
  [
    "daeri|대구광역시 북구 검단동",
    "/daeri/daegu/buk-gu/geomdan-dong/",
    "data/naver-regional-focus-sixteenth-daeri-100.json",
    1825,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 중구 도원동",
    "/taksong/daegu/jung-gu/dowon-dong/",
    "data/naver-regional-focus-sixteenth-taksong-100.json",
    1720,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 동구 도동",
    "/taksong/daegu/dong-gu/do-dong/",
    "data/naver-regional-focus-sixteenth-taksong-100.json",
    1723,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|서울특별시 강남구 삼성동",
    "/daeri/seoul/gangnam-gu/samseong-dong/",
    "data/naver-regional-focus-eighth-100.json",
    551,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|서울특별시 서초구 서초동",
    "/daeri/seoul/seocho-gu/seocho-dong/",
    "data/naver-regional-focus-eighth-100.json",
    552,
    "/sitemap-priority.xml"
  ],
  [
    "taksong|대구광역시 남구 이천동",
    "/taksong/daegu/nam-gu/icheon-dong/",
    "data/naver-regional-focus-sixteenth-taksong-100.json",
    1724,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|대구광역시 북구 검단동",
    "/taksong/daegu/buk-gu/geomdan-dong/",
    "data/naver-regional-focus-sixteenth-taksong-100.json",
    1725,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 북구 국우동",
    "/daeri/daegu/buk-gu/guku-dong/",
    "data/naver-regional-focus-twentieth-daeri-100.json",
    2622,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|서울특별시 서초구 양재동",
    "/daeri/seoul/seocho-gu/yangjae-dong/",
    "data/naver-regional-focus-eighth-100.json",
    553,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|서울특별시 송파구 문정동",
    "/daeri/seoul/songpa-gu/munjeong-dong/",
    "data/naver-regional-focus-eighth-100.json",
    554,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 수성구 가천동",
    "/daeri/daegu/suseong-gu/gacheon-dong/",
    "data/naver-regional-focus-twentieth-daeri-100.json",
    2623,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 달서구 장동",
    "/taksong/daegu/dalseo-gu/jang-dong/",
    "data/naver-regional-focus-twentieth-taksong-100.json",
    2521,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|대구광역시 북구 국우동",
    "/taksong/daegu/buk-gu/guku-dong/",
    "data/naver-regional-focus-twentieth-taksong-100.json",
    2522,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|인천광역시 미추홀구 주안동",
    "/daeri/incheon/michuhol-gu/juan-dong/",
    "data/naver-regional-focus-eighth-100.json",
    575,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 수성구 가천동",
    "/taksong/daegu/suseong-gu/gacheon-dong/",
    "data/naver-regional-focus-twentieth-taksong-100.json",
    2523,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대구광역시 중구 수동",
    "/daeri/daegu/jung-gu/su-dong/",
    "data/naver-regional-focus-fifteenth-daeri-100.json",
    1623,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|대구광역시 중구 수동",
    "/taksong/daegu/jung-gu/su-dong/",
    "data/naver-regional-focus-fifteenth-taksong-100.json",
    1523,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|경기도 고양시 일산서구 대화동",
    "/daeri/gyeonggi/goyang-si/ilsanseo-gu/daehwa-dong/",
    "data/naver-regional-focus-eighth-100.json",
    580,
    "/sitemap-verified-regions.xml"
  ],
  [
    "daeri|경기도 안양시 동안구 평촌동",
    "/daeri/gyeonggi/anyang-si/dongan-gu/pyeongchon-dong/",
    "data/naver-regional-focus-eighth-100.json",
    584,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|경기도 파주시 야당동",
    "/daeri/gyeonggi/paju-si/yadang-dong/",
    "data/naver-regional-focus-eighth-100.json",
    585,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|대전광역시 서구 관저동",
    "/daeri/daejeon/seo-gu/gwanjeo-dong/",
    "data/naver-regional-focus-eighth-100.json",
    591,
    "/sitemap-daeri.xml"
  ],
  [
    "daeri|충청남도 천안시 서북구 두정동",
    "/daeri/chungnam/cheonan-si/seobuk-gu/dujeong-dong/",
    "data/naver-regional-focus-eighth-100.json",
    593,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "daeri|경기도 고양시 일산서구 주엽동",
    "/daeri/gyeonggi/goyang-si/ilsanseo-gu/juyeop-dong/",
    "data/naver-regional-focus-fourteenth-daeri-100.json",
    1444,
    "/sitemap-locality-evidence.xml"
  ],
  [
    "taksong|경기도 고양시 덕양구 지축동",
    "/taksong/gyeonggi/goyang-si/deokyang-gu/jichuk-dong/",
    "data/naver-regional-focus-fourteenth-taksong-100.json",
    1345,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|서울특별시 강남구 청담동",
    "/taksong/seoul/gangnam-gu/cheongdam-dong/",
    "data/naver-regional-focus-ninth-100.json",
    601,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|서울특별시 강남구 신사동",
    "/taksong/seoul/gangnam-gu/sinsa-dong/",
    "data/naver-regional-focus-ninth-100.json",
    602,
    "/sitemap-taksong.xml"
  ],
  [
    "taksong|서울특별시 강남구 대치동",
    "/taksong/seoul/gangnam-gu/daechi-dong/",
    "data/naver-regional-focus-ninth-100.json",
    603,
    "/sitemap-taksong.xml"
  ],
  ["taksong|울산광역시 북구 진장동","/taksong/ulsan/buk-gu/jinjang-dong/","data/naver-regional-focus-twelfth-taksong-100.json",996,"/sitemap-taksong.xml"],
  ["daeri|경상남도 창원시 마산합포구 월영동","/daeri/gyeongnam/changwon-si/masanhappo-gu/wolyeong-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1281,"/sitemap-locality-evidence.xml"],
  ["daeri|경상남도 거제시 연초면","/daeri/gyeongnam/geoje-si/yeoncho-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2695,"/sitemap-daeri.xml"],
  ["taksong|경상남도 거제시 연초면","/taksong/gyeongnam/geoje-si/yeoncho-myeon/","data/naver-regional-focus-twentieth-taksong-100.json",2595,"/sitemap-taksong.xml"],
  ["taksong|충청북도 청주시 흥덕구 복대동","/taksong/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/","data/naver-regional-focus-eighth-100.json",545,"/sitemap-priority.xml"],
  ["daeri|경기도 화성시 동탄구 반송동","/daeri/gyeonggi/hwaseong-si/dongtan-gu/bansong-dong/","data/naver-regional-focus-eighth-100.json",583,"/sitemap-priority.xml"],
  ["daeri|충청북도 청주시 흥덕구 복대동","/daeri/chungbuk/cheongju-si/heungdeok-gu/bokdae-dong/","data/naver-regional-focus-eighth-100.json",595,"/sitemap-priority.xml"],
  ["daeri|인천광역시 연수구 옥련동","/daeri/incheon/yeonsu-gu/okryeon-dong/","data/naver-regional-focus-ninth-100.json",671,"/sitemap-priority.xml"],
  ["daeri|강원특별자치도 평창군 봉평면","/daeri/gangwon/pyeongchang-gun/bongpyeong-myeon/","data/naver-regional-focus-ninth-100.json",692,"/sitemap-priority.xml"],
  ["daeri|전라남도 순천시 조례동","/daeri/jeonnam/suncheon-si/jorye-dong/","data/naver-regional-focus-ninth-100.json",696,"/sitemap-priority.xml"],
  ["taksong|인천광역시 연수구 송도동","/taksong/incheon/yeonsu-gu/songdo-dong/","data/naver-regional-focus-seventh-100.json",415,"/sitemap-priority.xml"],
  ["taksong|인천광역시 영종구 운서동","/taksong/incheon/yeongjong-gu/unseo-dong/","data/naver-regional-focus-seventh-100.json",418,"/sitemap-priority.xml"],
  ["taksong|강원특별자치도 강릉시 주문진읍","/taksong/gangwon/gangreung-si/jumunjin-eup/","data/naver-regional-focus-seventh-100.json",434,"/sitemap-priority.xml"],
  ["taksong|충청북도 진천군 덕산읍","/taksong/chungbuk/jincheon-gun/deoksan-eup/","data/naver-regional-focus-thirteenth-taksong-100.json",1159,"/sitemap-priority.xml"],
  ["daeri|인천광역시 서해구 연희동","/daeri/incheon/seohae-gu/yeonhui-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1434,"/sitemap-priority.xml"],
  ["daeri|강원특별자치도 태백시","/daeri/gangwon/taebaek-si/","data/naver-regional-focus-fifth-daeri-50.json",280,"/sitemap-priority.xml"],
  ["taksong|광주광역시 서구 치평동","/taksong/gwangju/seo-gu/chipyeong-dong/","data/naver-regional-focus-seventh-100.json",419,"/sitemap-priority.xml"],
  ["taksong|대전광역시 유성구 봉명동","/taksong/daejeon/yuseong-gu/bongmyeong-dong/","data/naver-regional-focus-seventh-100.json",421,"/sitemap-priority.xml"],
  ["taksong|충청남도 천안시 서북구 불당동","/taksong/chungnam/cheonan-si/seobuk-gu/buldang-dong/","data/naver-regional-focus-seventh-100.json",439,"/sitemap-priority.xml"],
  ["daeri|인천광역시 연수구 송도동","/daeri/incheon/yeonsu-gu/songdo-dong/","data/naver-regional-focus-seventh-100.json",465,"/sitemap-priority.xml"],
  ["daeri|인천광역시 영종구 운서동","/daeri/incheon/yeongjong-gu/unseo-dong/","data/naver-regional-focus-seventh-100.json",468,"/sitemap-priority.xml"],
  ["daeri|광주광역시 서구 치평동","/daeri/gwangju/seo-gu/chipyeong-dong/","data/naver-regional-focus-seventh-100.json",469,"/sitemap-priority.xml"],
  ["daeri|강원특별자치도 강릉시 주문진읍","/daeri/gangwon/gangreung-si/jumunjin-eup/","data/naver-regional-focus-seventh-100.json",484,"/sitemap-priority.xml"],
  ["daeri|충청남도 천안시 서북구 불당동","/daeri/chungnam/cheonan-si/seobuk-gu/buldang-dong/","data/naver-regional-focus-seventh-100.json",489,"/sitemap-priority.xml"],
  ["daeri|강원특별자치도 영월군","/daeri/gangwon/yeongwol-gun/","data/naver-regional-focus-fifth-daeri-50.json",279,"/sitemap-priority.xml"],
  ["taksong|강원특별자치도 영월군","/taksong/gangwon/yeongwol-gun/","data/naver-regional-focus-fourth-50.json",153,"/sitemap-priority.xml"],
  ["daeri|강원특별자치도 정선군 사북읍","/daeri/gangwon/jeongseon-gun/sabuk-eup/","data/naver-regional-focus-sixteenth-daeri-100.json",1873,"/sitemap-priority.xml"],
  ["taksong|강원특별자치도 정선군 사북읍","/taksong/gangwon/jeongseon-gun/sabuk-eup/","data/naver-regional-focus-sixteenth-taksong-100.json",1773,"/sitemap-priority.xml"],
  ["taksong|전라남도 목포시 산정동","/taksong/jeonnam/mokpo-si/sanjeong-dong/","data/naver-regional-focus-twelfth-taksong-100.json",975,"/sitemap-priority.xml"],
  ["daeri|충청북도 청주시 청원구 율량동","/daeri/chungbuk/cheongju-si/cheongwon-gu/yulryang-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1255,"/sitemap-locality-evidence.xml"],
  ["daeri|충청북도 음성군 맹동면","/daeri/chungbuk/eumseong-gun/maengdong-myeon/","data/naver-regional-focus-thirteenth-daeri-100.json",1258,"/sitemap-daeri.xml"],
  ["daeri|충청북도 제천시 청전동","/daeri/chungbuk/jecheon-si/cheongjeon-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1257,"/sitemap-daeri.xml"],
  ["daeri|충청북도 진천군 덕산읍","/daeri/chungbuk/jincheon-gun/deoksan-eup/","data/naver-regional-focus-thirteenth-daeri-100.json",1259,"/sitemap-daeri.xml"],
  ["daeri|충청남도 아산시 온천동","/daeri/chungnam/asan-si/oncheon-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1069,"/sitemap-daeri.xml"],
  ["daeri|충청남도 아산시 신창면","/daeri/chungnam/asan-si/sinchang-myeon/","data/naver-regional-focus-twelfth-daeri-100.json",1068,"/sitemap-locality-evidence.xml"],
  ["daeri|충청남도 공주시 신관동","/daeri/chungnam/gongju-si/singwan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1262,"/sitemap-daeri.xml"],
  ["daeri|대전광역시 대덕구 송촌동","/daeri/daejeon/daedeok-gu/songchon-dong/","data/naver-regional-focus-tenth-100.json",784,"/sitemap-daeri.xml"],
  ["daeri|대전광역시 동구 용전동","/daeri/daejeon/dong-gu/yongjeon-dong/","data/naver-regional-focus-ninth-100.json",688,"/sitemap-daeri.xml"],
  ["daeri|대전광역시 중구 오류동","/daeri/daejeon/jung-gu/oryu-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1298,"/sitemap-locality-evidence.xml"],
  ["daeri|강원특별자치도 강릉시 홍제동","/daeri/gangwon/gangreung-si/hongje-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1251,"/sitemap-daeri.xml"],
  ["daeri|강원특별자치도 강릉시 포남동","/daeri/gangwon/gangreung-si/ponam-dong/","data/naver-regional-focus-tenth-100.json",788,"/sitemap-daeri.xml"],
  ["daeri|강원특별자치도 강릉시 연곡면","/daeri/gangwon/gangreung-si/yeongok-myeon/","data/naver-regional-focus-twelfth-daeri-100.json",1058,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 북구 용봉동","/daeri/gwangju/buk-gu/yongbong-dong/","data/naver-regional-focus-eighth-100.json",589,"/sitemap-locality-evidence.xml"],
  ["daeri|광주광역시 동구 산수동","/daeri/gwangju/dong-gu/sansu-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1295,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 광산구 신가동","/daeri/gwangju/gwangsan-gu/singa-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1098,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 광산구 우산동","/daeri/gwangju/gwangsan-gu/usan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1293,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 광산구 월곡동","/daeri/gwangju/gwangsan-gu/wolgok-dong/","data/naver-regional-focus-tenth-100.json",782,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 남구 봉선동","/daeri/gwangju/nam-gu/bongseon-dong/","data/naver-regional-focus-ninth-100.json",685,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 서구 쌍촌동","/daeri/gwangju/seo-gu/ssangchon-dong/","data/naver-regional-focus-ninth-100.json",686,"/sitemap-locality-evidence.xml"],
  ["daeri|경상북도 경주시 동천동","/daeri/gyeongbuk/gyeongju-si/dongcheon-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1083,"/sitemap-daeri.xml"],
  ["daeri|경상북도 경주시 용강동","/daeri/gyeongbuk/gyeongju-si/yonggang-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1276,"/sitemap-daeri.xml"],
  ["daeri|경상북도 경산시 중산동","/daeri/gyeongbuk/gyeongsan-si/jungsan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1277,"/sitemap-daeri.xml"],
  ["daeri|경기도 부천시 원미구 중동","/daeri/gyeonggi/bucheon-si/wonmi-gu/jung-dong/","data/naver-regional-focus-ninth-100.json",681,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 김포시 풍무동","/daeri/gyeonggi/gimpo-si/pungmu-dong/","data/naver-regional-focus-tenth-100.json",773,"/sitemap-verified-regions.xml"],
  ["daeri|경기도 고양시 일산동구 풍동","/daeri/gyeonggi/goyang-si/ilsandong-gu/pung-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1239,"/sitemap-daeri.xml"],
  ["daeri|경기도 수원시 팔달구 인계동","/daeri/gyeonggi/suwon-si/paldal-gu/ingye-dong/","data/naver-regional-focus-eighth-100.json",577,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 용인시 기흥구 중동","/daeri/gyeonggi/yongin-si/giheung-gu/jung-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1237,"/sitemap-locality-evidence.xml"],
  ["daeri|경상남도 김해시 진영읍","/daeri/gyeongnam/gimhae-si/jinyeong-eup/","data/naver-regional-focus-twelfth-daeri-100.json",1087,"/sitemap-daeri.xml"],
  ["daeri|경상남도 김해시 삼계동","/daeri/gyeongnam/gimhae-si/samgye-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1283,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 미추홀구 도화동","/daeri/incheon/michuhol-gu/dohwa-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1226,"/sitemap-locality-evidence.xml"],
  ["daeri|인천광역시 미추홀구 용현동","/daeri/incheon/michuhol-gu/yonghyeon-dong/","data/naver-regional-focus-ninth-100.json",673,"/sitemap-verified-regions.xml"],
  ["daeri|제주특별자치도 제주시 노형동","/daeri/jeju/jeju-si/nohyeong-dong/","data/naver-regional-focus-eighth-100.json",600,"/sitemap-daeri.xml"],
  ["daeri|제주특별자치도 제주시 삼도이동","/daeri/jeju/jeju-si/samdoi-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1090,"/sitemap-daeri.xml"],
  ["daeri|제주특별자치도 서귀포시 동홍동","/daeri/jeju/seogwipo-si/donghong-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1288,"/sitemap-daeri.xml"],
  ["daeri|제주특별자치도 서귀포시 성산읍","/daeri/jeju/seogwipo-si/seongsan-eup/","data/naver-regional-focus-twelfth-daeri-100.json",1093,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 군산시 조촌동","/daeri/jeonbuk/gunsan-si/jochon-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1267,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 군산시 수송동","/daeri/jeonbuk/gunsan-si/susong-dong/","data/naver-regional-focus-tenth-100.json",792,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 전주시 덕진구 금암동","/daeri/jeonbuk/jeonju-si/deokjin-gu/geumam-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1073,"/sitemap-verified-regions.xml"],
  ["daeri|전라남도 광양시 광영동","/daeri/jeonnam/gwangyang-si/gwangyeong-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1273,"/sitemap-daeri.xml"],
  ["daeri|전라남도 목포시 상동","/daeri/jeonnam/mokpo-si/sang-dong/","data/naver-regional-focus-eighth-100.json",597,"/sitemap-locality-evidence.xml"],
  ["daeri|전라남도 목포시 산정동","/daeri/jeonnam/mokpo-si/sanjeong-dong/","data/naver-regional-focus-twelfth-daeri-100.json",1075,"/sitemap-daeri.xml"],
  ["daeri|전라남도 목포시 연산동","/daeri/jeonnam/mokpo-si/yeonsan-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1269,"/sitemap-daeri.xml"],
  ["daeri|서울특별시 강남구 대치동","/daeri/seoul/gangnam-gu/daechi-dong/","data/naver-regional-focus-ninth-100.json",653,"/sitemap-daeri.xml"],
  ["daeri|울산광역시 북구 송정동","/daeri/ulsan/buk-gu/songjeong-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1291,"/sitemap-daeri.xml"],
  ["daeri|울산광역시 남구 옥동","/daeri/ulsan/nam-gu/ok-dong/","data/naver-regional-focus-tenth-100.json",779,"/sitemap-daeri.xml"],
  ["daeri|울산광역시 남구 선암동","/daeri/ulsan/nam-gu/seonam-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1290,"/sitemap-daeri.xml"],
  ["taksong|충청남도 천안시 서북구 두정동","/taksong/chungnam/cheonan-si/seobuk-gu/dujeong-dong/","data/naver-regional-focus-eighth-100.json",543,"/sitemap-locality-evidence.xml"],
  ["taksong|충청남도 공주시 신관동","/taksong/chungnam/gongju-si/singwan-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1162,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 대덕구 송촌동","/taksong/daejeon/daedeok-gu/songchon-dong/","data/naver-regional-focus-tenth-100.json",734,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 동구 용전동","/taksong/daejeon/dong-gu/yongjeon-dong/","data/naver-regional-focus-ninth-100.json",638,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 서구 관저동","/taksong/daejeon/seo-gu/gwanjeo-dong/","data/naver-regional-focus-eighth-100.json",541,"/sitemap-taksong.xml"],
  ["taksong|강원특별자치도 동해시 송정동","/taksong/gangwon/donghae-si/songjeong-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1361,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 강릉시 포남동","/taksong/gangwon/gangreung-si/ponam-dong/","data/naver-regional-focus-tenth-100.json",738,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 동구 산수동","/taksong/gwangju/dong-gu/sansu-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1195,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 광산구 월곡동","/taksong/gwangju/gwangsan-gu/wolgok-dong/","data/naver-regional-focus-tenth-100.json",732,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 남구 봉선동","/taksong/gwangju/nam-gu/bongseon-dong/","data/naver-regional-focus-ninth-100.json",635,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 서구 쌍촌동","/taksong/gwangju/seo-gu/ssangchon-dong/","data/naver-regional-focus-ninth-100.json",636,"/sitemap-locality-evidence.xml"],
  ["taksong|경상북도 경주시 충효동","/taksong/gyeongbuk/gyeongju-si/chunghyo-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1384,"/sitemap-taksong.xml"],
  ["taksong|경상북도 경주시 황성동","/taksong/gyeongbuk/gyeongju-si/hwangseong-dong/","data/naver-regional-focus-tenth-100.json",745,"/sitemap-taksong.xml"],
  ["taksong|경상북도 경주시 용강동","/taksong/gyeongbuk/gyeongju-si/yonggang-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1176,"/sitemap-taksong.xml"],
  ["taksong|경상북도 경산시 중산동","/taksong/gyeongbuk/gyeongsan-si/jungsan-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1177,"/sitemap-taksong.xml"],
  ["taksong|경기도 수원시 영통구 하동","/taksong/gyeonggi/suwon-si/yeongtong-gu/ha-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1132,"/sitemap-locality-evidence.xml"],
  ["taksong|경상남도 김해시 삼계동","/taksong/gyeongnam/gimhae-si/samgye-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1183,"/sitemap-taksong.xml"],
  ["taksong|제주특별자치도 제주시 화북일동","/taksong/jeju/jeju-si/hwabukil-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1186,"/sitemap-taksong.xml"],
  ["taksong|울산광역시 남구 선암동","/taksong/ulsan/nam-gu/seonam-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1190,"/sitemap-taksong.xml"],
  ["daeri|제주특별자치도 제주시 화북일동","/daeri/jeju/jeju-si/hwabukil-dong/","data/naver-regional-focus-thirteenth-daeri-100.json",1286,"/sitemap-daeri.xml"],
  ["taksong|경기도 고양시 덕양구 성사동","/taksong/gyeonggi/goyang-si/deokyang-gu/seongsa-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1346,"/sitemap-taksong.xml"],
  ["taksong|전북특별자치도 군산시 미장동","/taksong/jeonbuk/gunsan-si/mijang-dong/","data/naver-regional-focus-fourteenth-taksong-100.json",1375,"/sitemap-taksong.xml"],
  ["daeri|경기도 고양시 덕양구 성사동","/daeri/gyeonggi/goyang-si/deokyang-gu/seongsa-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1446,"/sitemap-daeri.xml"],
  ["daeri|충청남도 아산시 모종동","/daeri/chungnam/asan-si/mojong-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1470,"/sitemap-daeri.xml"],
  ["daeri|경상북도 경주시 충효동","/daeri/gyeongbuk/gyeongju-si/chunghyo-dong/","data/naver-regional-focus-fourteenth-daeri-100.json",1484,"/sitemap-daeri.xml"],
  ["taksong|경기도 안성시 공도읍","/taksong/gyeonggi/anseong-si/gongdo-eup/","data/naver-regional-focus-ninth-100.json",630,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 부천시 원미구 중동","/taksong/gyeonggi/bucheon-si/wonmi-gu/jung-dong/","data/naver-regional-focus-ninth-100.json",631,"/sitemap-verified-regions.xml"],
  ["taksong|경기도 수원시 영통구 망포동","/taksong/gyeonggi/suwon-si/yeongtong-gu/mangpo-dong/","data/naver-regional-focus-ninth-100.json",625,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 용인시 기흥구 동백동","/taksong/gyeonggi/yongin-si/giheung-gu/dongbaek-dong/","data/naver-regional-focus-ninth-100.json",628,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 연수구 옥련동","/taksong/incheon/yeonsu-gu/okryeon-dong/","data/naver-regional-focus-ninth-100.json",621,"/sitemap-verified-regions.xml"],
  ["taksong|경기도 평택시 비전동","/taksong/gyeonggi/pyeongtaek-si/bijeon-dong/","data/naver-regional-focus-eighth-100.json",536,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 성남시 분당구 판교동","/taksong/gyeonggi/seongnam-si/bundang-gu/pangyo-dong/","data/naver-regional-focus-eighth-100.json",531,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 수원시 권선구 금곡동","/taksong/gyeonggi/suwon-si/gwonseon-gu/geumgok-dong/","data/naver-regional-focus-thirteenth-taksong-100.json",1133,"/sitemap-locality-evidence.xml"],
  ["taksong|경상남도 함양군 마천면","/taksong/gyeongnam/hamyang-gun/macheon-myeon/","data/naver-regional-focus-tenth-100.json",749,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 영종구 운남동","/taksong/incheon/yeongjong-gu/unnam-dong/","data/naver-regional-focus-tenth-100.json",718,"/sitemap-locality-evidence.xml"],
  ["taksong|경상북도 구미시","/taksong/gyeongbuk/gumi-si/","data/naver-regional-focus-next-50.json",74,"/sitemap-verified-regions.xml"],
  ["taksong|경상북도 문경시","/taksong/gyeongbuk/mungyeong-si/","data/naver-regional-focus-fifth-taksong-50.json",242,"/sitemap-verified-regions.xml"],
  ["taksong|경상북도 영천시","/taksong/gyeongbuk/yeongcheon-si/","data/naver-regional-focus-fourth-50.json",178,"/sitemap-localities-city.xml"],
  ["taksong|경상북도 영덕군","/taksong/gyeongbuk/yeongdeok-gun/","data/naver-regional-focus-fifth-taksong-50.json",244,"/sitemap-verified-regions.xml"],
  ["taksong|경상북도 영주시","/taksong/gyeongbuk/yeongju-si/","data/naver-regional-focus-fourth-50.json",177,"/sitemap-localities-city.xml"],
  ["taksong|경기도 안산시","/taksong/gyeonggi/ansan-si/","data/naver-regional-focus-third-50.json",110,"/sitemap-verified-regions.xml"],
  ["taksong|강원특별자치도 화천군","/taksong/gangwon/hwacheon-gun/","data/naver-regional-focus-fifth-taksong-50.json",221,"/sitemap-localities-county.xml"],
  ["taksong|경상북도 칠곡군","/taksong/gyeongbuk/chilgok-gun/","data/naver-regional-focus-fifth-taksong-50.json",241,"/sitemap-localities-county.xml"],
  ["taksong|광주광역시 광산구 수완동","/taksong/gwangju/gwangsan-gu/suwan-dong/","data/naver-regional-focus-seventh-100.json",420,"/sitemap-taksong.xml"],
  ["taksong|충청남도 논산시","/taksong/chungnam/nonsan-si/","data/naver-regional-focus-fourth-50.json",161,"/sitemap-chungnam-port-guides.xml"],
  ["taksong|충청남도 홍성군","/taksong/chungnam/hongseong-gun/","data/naver-regional-focus-fourth-50.json",163,"/sitemap-chungnam-port-guides.xml"],
  ["taksong|충청남도 예산군","/taksong/chungnam/yesan-gun/","data/naver-regional-focus-fourth-50.json",164,"/sitemap-chungnam-port-guides.xml"],
  ["taksong|충청남도 금산군","/taksong/chungnam/geumsan-gun/","data/naver-regional-focus-fifth-taksong-50.json",228,"/sitemap-chungnam-port-guides.xml"],
  ["daeri|전라남도 곡성군 곡성읍","/daeri/jeonnam/gokseong-gun/gokseong-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2240,"/sitemap-daeri.xml"],
  ["daeri|전라남도 고흥군 고흥읍","/daeri/jeonnam/goheung-gun/goheung-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2241,"/sitemap-daeri.xml"],
  ["daeri|경상남도 하동군 하동읍","/daeri/gyeongnam/hadong-gun/hadong-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2245,"/sitemap-locality-evidence.xml"],
  ["taksong|전라남도 곡성군 곡성읍","/taksong/jeonnam/gokseong-gun/gokseong-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2140,"/sitemap-taksong.xml"],
  ["taksong|전라남도 고흥군 고흥읍","/taksong/jeonnam/goheung-gun/goheung-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2141,"/sitemap-taksong.xml"],
  ["taksong|경상남도 하동군 하동읍","/taksong/gyeongnam/hadong-gun/hadong-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2145,"/sitemap-locality-evidence.xml"],
  ["daeri|울산광역시 동구 방어동","/daeri/ulsan/dong-gu/bangeo-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1645,"/sitemap-daeri.xml"],
  ["taksong|울산광역시 동구 방어동","/taksong/ulsan/dong-gu/bangeo-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1545,"/sitemap-taksong.xml"],
  ["daeri|울산광역시 북구 염포동","/daeri/ulsan/buk-gu/yeompo-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2441,"/sitemap-daeri.xml"],
  ["daeri|경상남도 김해시 내동","/daeri/gyeongnam/gimhae-si/nae-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1695,"/sitemap-daeri.xml"],
  ["taksong|경상남도 김해시 내동","/taksong/gyeongnam/gimhae-si/nae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1595,"/sitemap-taksong.xml"],
  // Exact existing sitemap owners from deployed PR #995.
  ["daeri|경기도 남양주시 화도읍","/daeri/gyeonggi/namyangju-si/hwado-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2221,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 성남시 수정구 시흥동","/daeri/gyeonggi/seongnam-si/sujeong-gu/siheung-dong/","data/naver-regional-focus-eighteenth-daeri-100.json",2222,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 남양주시 오남읍","/daeri/gyeonggi/namyangju-si/onam-eup/","data/naver-regional-focus-fifteenth-daeri-100.json",1662,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 하남시 선동","/daeri/gyeonggi/hanam-si/seon-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1669,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 이천시 율면","/daeri/gyeonggi/icheon-si/yul-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2456,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 광주시 남종면","/daeri/gyeonggi/gwangju-si/namjong-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2457,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 파주시 탄현면","/daeri/gyeonggi/paju-si/tanhyeon-myeon/","data/naver-regional-focus-sixteenth-daeri-100.json",1849,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 성남시 분당구 구미동","/daeri/gyeonggi/seongnam-si/bundang-gu/gumi-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1852,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 오산시 서동","/daeri/gyeonggi/osan-si/seo-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1866,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 광주시 목동","/daeri/gyeonggi/gwangju-si/mok-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2653,"/sitemap-locality-evidence.xml"],
  // Dec 10 six reviewed Gyeonggi driver booking changes.
  ["daeri|경기도 양평군 서종면","/daeri/gyeonggi/yangpyeong-gun/seojong-myeon/","data/naver-regional-focus-fifteenth-daeri-100.json",1663,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 양평군 강하면","/daeri/gyeonggi/yangpyeong-gun/gangha-myeon/","data/naver-regional-focus-eighteenth-daeri-100.json",2220,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 여주시 강천면","/daeri/gyeonggi/yeoju-si/gangcheon-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2461,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 여주시 교동","/daeri/gyeonggi/yeoju-si/gyo-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2654,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 연천군 중면","/daeri/gyeonggi/yeoncheon-gun/jung-myeon/","data/naver-regional-focus-seventeenth-daeri-100.json",2058,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 연천군 연천읍","/daeri/gyeonggi/yeoncheon-gun/yeoncheon-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2226,"/sitemap-locality-evidence.xml"],
  // Dec 10 six reviewed Gyeongnam driver booking changes.
  ["daeri|경상남도 창원시 의창구 북면","/daeri/gyeongnam/changwon-si/uichang-gu/buk-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2490,"/sitemap-locality-evidence.xml"],
  ["daeri|경상남도 김해시 한림면","/daeri/gyeongnam/gimhae-si/hanrim-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2694,"/sitemap-locality-evidence.xml"],
  ["daeri|경상남도 김해시 이동","/daeri/gyeongnam/gimhae-si/i-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1894,"/sitemap-daeri.xml"],
  ["daeri|경상남도 밀양시 상동면","/daeri/gyeongnam/milyang-si/sangdong-myeon/","data/naver-regional-focus-seventeenth-daeri-100.json",2092,"/sitemap-locality-evidence.xml"],
  ["daeri|경상남도 통영시 중앙동","/daeri/gyeongnam/tongyeong-si/jungang-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1892,"/sitemap-locality-evidence.xml"],
  ["daeri|경상남도 양산시 동면","/daeri/gyeongnam/yangsan-si/dong-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2489,"/sitemap-locality-evidence.xml"],
  // Dec 10 ten reviewed Incheon driver booking changes.
  ["daeri|인천광역시 부평구 일신동","/daeri/incheon/bupyeong-gu/ilsin-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1831,"/sitemap-locality-evidence.xml"],
  ["daeri|인천광역시 검단구 불로동","/daeri/incheon/geomdan-gu/bulro-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2028,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 검단구 오류동","/daeri/incheon/geomdan-gu/oryu-dong/","data/naver-regional-focus-eighteenth-daeri-100.json",2211,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 계양구 박촌동","/daeri/incheon/gyeyang-gu/bakchon-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2425,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 남동구 도림동","/daeri/incheon/namdong-gu/dorim-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2427,"/sitemap-locality-evidence.xml"],
  ["daeri|인천광역시 제물포구 경동","/daeri/incheon/jemulpo-gu/gyeong-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2428,"/sitemap-locality-evidence.xml"],
  ["daeri|인천광역시 미추홀구 문학동","/daeri/incheon/michuhol-gu/munhak-dong/","data/naver-regional-focus-nineteenth-daeri-100.json",2429,"/sitemap-locality-evidence.xml"],
  ["daeri|인천광역시 제물포구 송림동","/daeri/incheon/jemulpo-gu/songrim-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2626,"/sitemap-locality-evidence.xml"],
  ["daeri|인천광역시 계양구 갈현동","/daeri/incheon/gyeyang-gu/galhyeon-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2627,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 남동구 수산동","/daeri/incheon/namdong-gu/susan-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2628,"/sitemap-locality-evidence.xml"],
  // Dec 10 ten reviewed Jeju and Jeonbuk driver booking changes.
  ["daeri|제주특별자치도 제주시 오등동","/daeri/jeju/jeju-si/odeung-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1900,"/sitemap-locality-evidence.xml"],
  ["daeri|제주특별자치도 제주시 영평동","/daeri/jeju/jeju-si/yeongpyeong-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2100,"/sitemap-locality-evidence.xml"],
  ["daeri|제주특별자치도 제주시 용강동","/daeri/jeju/jeju-si/yonggang-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1699,"/sitemap-daeri.xml"],
  ["daeri|제주특별자치도 서귀포시 안덕면","/daeri/jeju/seogwipo-si/andeok-myeon/","data/naver-regional-focus-sixteenth-daeri-100.json",1899,"/sitemap-daeri.xml"],
  ["daeri|제주특별자치도 서귀포시 남원읍","/daeri/jeju/seogwipo-si/namwon-eup/","data/naver-regional-focus-sixteenth-daeri-100.json",1898,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 김제시 검산동","/daeri/jeonbuk/gimje-si/geomsan-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1883,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 고창군 고창읍","/daeri/jeonbuk/gochang-gun/gochang-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2237,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 고창군 무장면","/daeri/jeonbuk/gochang-gun/mujang-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2683,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 임실군 임실읍","/daeri/jeonbuk/imsil-gun/imsil-eup/","data/naver-regional-focus-nineteenth-daeri-100.json",2480,"/sitemap-locality-evidence.xml"],
  ["daeri|전북특별자치도 진안군 주천면","/daeri/jeonbuk/jinan-gun/jucheon-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2482,"/sitemap-locality-evidence.xml"],
  // Dec 10 five already deployed, missed PR #1002 canonical changes.
  ["daeri|경기도 성남시 분당구 금곡동","/daeri/gyeonggi/seongnam-si/bundang-gu/geumgok-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2049,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 오산시 탑동","/daeri/gyeonggi/osan-si/tap-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2059,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 양주시 백석읍","/daeri/gyeonggi/yangju-si/baekseok-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2225,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 양주시 은현면","/daeri/gyeonggi/yangju-si/eunhyeon-myeon/","data/naver-regional-focus-nineteenth-daeri-100.json",2460,"/sitemap-locality-evidence.xml"],
  ["daeri|경기도 시흥시 계수동","/daeri/gyeonggi/siheung-si/gyesu-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2659,"/sitemap-locality-evidence.xml"],
  // Dec 10 ten reviewed southern and Seoul driver booking changes.
  ["daeri|전북특별자치도 남원시 도통동","/daeri/jeonbuk/namwon-si/dotong-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1884,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 남원시 산내면","/daeri/jeonbuk/namwon-si/sannae-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2682,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 남원시 운봉읍","/daeri/jeonbuk/namwon-si/unbong-eup/","data/naver-regional-focus-eighteenth-daeri-100.json",2238,"/sitemap-daeri.xml"],
  ["daeri|전라남도 담양군 담양읍","/daeri/jeonnam/damyang-gun/damyang-eup/","data/naver-regional-focus-seventeenth-daeri-100.json",2087,"/sitemap-daeri.xml"],
  ["daeri|전라남도 목포시 양동","/daeri/jeonnam/mokpo-si/yang-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1887,"/sitemap-locality-evidence.xml"],
  ["daeri|서울특별시 동작구 신대방동","/daeri/seoul/dongjak-gu/sindaebang-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1808,"/sitemap-locality-evidence.xml"],
  ["daeri|서울특별시 은평구 역촌동","/daeri/seoul/eunpyeong-gu/yeokchon-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1807,"/sitemap-locality-evidence.xml"],
  ["daeri|서울특별시 강북구 수유동","/daeri/seoul/gangbuk-gu/suyu-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1804,"/sitemap-daeri.xml"],
  ["daeri|서울특별시 강동구 상일동","/daeri/seoul/gangdong-gu/sangil-dong/","data/naver-regional-focus-twentieth-daeri-100.json",2605,"/sitemap-daeri.xml"],
  ["daeri|서울특별시 구로구 궁동","/daeri/seoul/guro-gu/gung-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2007,"/sitemap-locality-evidence.xml"],
  // Dec 10 six reviewed capital-area transport booking changes.
  ["taksong|서울특별시 양천구 신정동","/taksong/seoul/yangcheon-gu/sinjeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1507,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 강북구 미아동","/taksong/seoul/gangbuk-gu/mia-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1508,"/sitemap-taksong.xml"],
  ["taksong|인천광역시 부평구 부개동","/taksong/incheon/bupyeong-gu/bugae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1530,"/sitemap-verified-regions.xml"],
  ["taksong|서울특별시 용산구 이촌동","/taksong/seoul/yongsan-gu/ichon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1709,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 검단구 마전동","/taksong/incheon/geomdan-gu/majeon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1728,"/sitemap-taksong.xml"],
  ["taksong|인천광역시 남동구 운연동","/taksong/incheon/namdong-gu/unyeon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1730,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed capital-area long distance transport booking changes.
  ["taksong|경기도 양평군 서종면","/taksong/gyeonggi/yangpyeong-gun/seojong-myeon/","data/naver-regional-focus-fifteenth-taksong-100.json",1563,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 광진구 능동","/taksong/seoul/gwangjin-gu/neung-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1510,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 시흥시 화정동","/taksong/gyeonggi/siheung-si/hwajeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1560,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 과천시 관문동","/taksong/gyeonggi/gwacheon-si/gwanmun-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1570,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 안산시 단원구 화정동","/taksong/gyeonggi/ansan-si/danwon-gu/hwajeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1561,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 서대문구 홍제동","/taksong/seoul/seodaemun-gu/hongje-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1706,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 동작구 신대방동","/taksong/seoul/dongjak-gu/sindaebang-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1708,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 중구 초동","/taksong/seoul/jung-gu/cho-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1710,"/sitemap-locality-evidence.xml"],
  // Dec 10 six reviewed Ulsan driver booking changes.
  ["daeri|울산광역시 북구 명촌동","/daeri/ulsan/buk-gu/myeongchon-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2043,"/sitemap-daeri.xml"],
  ["daeri|울산광역시 북구 연암동","/daeri/ulsan/buk-gu/yeonam-dong/","data/naver-regional-focus-sixteenth-daeri-100.json",1843,"/sitemap-daeri.xml"],
  ["daeri|울산광역시 중구 성안동","/daeri/ulsan/jung-gu/seongan-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2042,"/sitemap-locality-evidence.xml"],
  ["daeri|울산광역시 울주군 온양읍","/daeri/ulsan/ulju-gun/onyang-eup/","data/naver-regional-focus-sixteenth-daeri-100.json",1842,"/sitemap-locality-evidence.xml"],
  ["daeri|울산광역시 울주군 삼남읍","/daeri/ulsan/ulju-gun/samnam-eup/","data/naver-regional-focus-seventeenth-daeri-100.json",2041,"/sitemap-locality-evidence.xml"],
  ["daeri|울산광역시 울주군 서생면","/daeri/ulsan/ulju-gun/seosaeng-myeon/","data/naver-regional-focus-twentieth-daeri-100.json",2640,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Chungbuk transport booking changes.
  ["taksong|충청북도 보은군 보은읍","/taksong/chungbuk/boeun-gun/boeun-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2373,"/sitemap-taksong.xml"],
  ["taksong|충청북도 청주시 흥덕구 강내면","/taksong/chungbuk/cheongju-si/heungdeok-gu/gangnae-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2372,"/sitemap-locality-evidence.xml"],
  ["taksong|충청북도 청주시 흥덕구 송정동","/taksong/chungbuk/cheongju-si/heungdeok-gu/songjeong-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1777,"/sitemap-locality-evidence.xml"],
  ["taksong|충청북도 충주시 직동","/taksong/chungbuk/chungju-si/jik-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2572,"/sitemap-locality-evidence.xml"],
  ["taksong|충청북도 충주시 목행동","/taksong/chungbuk/chungju-si/mokhaeng-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1778,"/sitemap-locality-evidence.xml"],
  ["taksong|충청북도 충주시 문화동","/taksong/chungbuk/chungju-si/munhwa-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1977,"/sitemap-locality-evidence.xml"],
  ["taksong|충청북도 음성군 음성읍","/taksong/chungbuk/eumseong-gun/eumseong-eup/","data/naver-regional-focus-fifteenth-taksong-100.json",1580,"/sitemap-taksong.xml"],
  ["taksong|충청북도 음성군 감곡면","/taksong/chungbuk/eumseong-gun/gamgok-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2375,"/sitemap-taksong.xml"],
  // Dec 10 eight reviewed Chungcheong service transport booking changes.
  ["taksong|충청북도 음성군 금왕읍","/taksong/chungbuk/eumseong-gun/geumwang-eup/","data/naver-regional-focus-seventeenth-taksong-100.json",1976,"/sitemap-taksong.xml"],
  ["taksong|충청북도 제천시 교동","/taksong/chungbuk/jecheon-si/gyo-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1978,"/sitemap-locality-evidence.xml"],
  ["taksong|충청북도 진천군 광혜원면","/taksong/chungbuk/jincheon-gun/gwanghyewon-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2374,"/sitemap-locality-evidence.xml"],
  ["taksong|충청북도 영동군 영동읍","/taksong/chungbuk/yeongdong-gun/yeongdong-eup/","data/naver-regional-focus-twentieth-taksong-100.json",2574,"/sitemap-taksong.xml"],
  ["taksong|충청남도 아산시 인주면","/taksong/chungnam/asan-si/inju-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1781,"/sitemap-locality-evidence.xml"],
  ["taksong|충청남도 아산시 남동","/taksong/chungnam/asan-si/nam-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2578,"/sitemap-locality-evidence.xml"],
  ["taksong|충청남도 보령시 대천동","/taksong/chungnam/boryeong-si/daecheon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1780,"/sitemap-taksong.xml"],
  ["taksong|충청남도 천안시 서북구 성거읍","/taksong/chungnam/cheonan-si/seobuk-gu/seonggeo-eup/","data/naver-regional-focus-seventeenth-taksong-100.json",1979,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Chungnam and Daejeon transport booking changes.
  ["taksong|충청남도 금산군 금산읍","/taksong/chungnam/geumsan-gun/geumsan-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2379,"/sitemap-taksong.xml"],
  ["taksong|충청남도 공주시 교동","/taksong/chungnam/gongju-si/gyo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2577,"/sitemap-taksong.xml"],
  ["taksong|충청남도 공주시 유구읍","/taksong/chungnam/gongju-si/yugu-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2378,"/sitemap-taksong.xml"],
  ["taksong|충청남도 계룡시 금암동","/taksong/chungnam/gyeryong-si/geumam-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2579,"/sitemap-taksong.xml"],
  ["taksong|충청남도 논산시 내동","/taksong/chungnam/nonsan-si/nae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1582,"/sitemap-taksong.xml"],
  ["taksong|충청남도 서산시 장동","/taksong/chungnam/seosan-si/jang-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1583,"/sitemap-locality-evidence.xml"],
  ["taksong|충청남도 예산군 예산읍","/taksong/chungnam/yesan-gun/yesan-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2377,"/sitemap-locality-evidence.xml"],
  ["taksong|대전광역시 대덕구 법동","/taksong/daejeon/daedeok-gu/beop-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2115,"/sitemap-taksong.xml"],
  // Dec 10 eight reviewed Daejeon transport booking changes.
  ["taksong|대전광역시 대덕구 대화동","/taksong/daejeon/daedeok-gu/daehwa-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1541,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 대덕구 오정동","/taksong/daejeon/daedeok-gu/ojeong-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1940,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 대덕구 신탄진동","/taksong/daejeon/daedeok-gu/sintanjin-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1740,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 동구 대동","/taksong/daejeon/dong-gu/dae-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2116,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 동구 가오동","/taksong/daejeon/dong-gu/gao-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2337,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 동구 가양동","/taksong/daejeon/dong-gu/gayang-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1939,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 중구 금동","/taksong/daejeon/jung-gu/geum-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2338,"/sitemap-locality-evidence.xml"],
  ["taksong|대전광역시 중구 중촌동","/taksong/daejeon/jung-gu/jungchon-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1739,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Jeonbuk and Mokpo transport booking changes.
  ["taksong|전북특별자치도 김제시 검산동","/taksong/jeonbuk/gimje-si/geomsan-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1783,"/sitemap-taksong.xml"],
  ["taksong|전북특별자치도 고창군 고창읍","/taksong/jeonbuk/gochang-gun/gochang-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2137,"/sitemap-taksong.xml"],
  ["taksong|전북특별자치도 고창군 무장면","/taksong/jeonbuk/gochang-gun/mujang-myeon/","data/naver-regional-focus-twentieth-taksong-100.json",2583,"/sitemap-taksong.xml"],
  ["taksong|전북특별자치도 임실군 임실읍","/taksong/jeonbuk/imsil-gun/imsil-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2380,"/sitemap-locality-evidence.xml"],
  ["taksong|전북특별자치도 진안군 주천면","/taksong/jeonbuk/jinan-gun/jucheon-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2382,"/sitemap-locality-evidence.xml"],
  ["taksong|전북특별자치도 남원시 산내면","/taksong/jeonbuk/namwon-si/sannae-myeon/","data/naver-regional-focus-twentieth-taksong-100.json",2582,"/sitemap-taksong.xml"],
  ["taksong|전북특별자치도 남원시 운봉읍","/taksong/jeonbuk/namwon-si/unbong-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2138,"/sitemap-taksong.xml"],
  ["taksong|전라남도 목포시 달동","/taksong/jeonnam/mokpo-si/dal-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2587,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Incheon and Jeju transport booking changes.
  ["taksong|인천광역시 부평구 일신동","/taksong/incheon/bupyeong-gu/ilsin-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1731,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 미추홀구 문학동","/taksong/incheon/michuhol-gu/munhak-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2329,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 남동구 수산동","/taksong/incheon/namdong-gu/susan-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2528,"/sitemap-locality-evidence.xml"],
  ["taksong|제주특별자치도 제주시 봉개동","/taksong/jeju/jeju-si/bonggae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1598,"/sitemap-taksong.xml"],
  ["taksong|제주특별자치도 제주시 오등동","/taksong/jeju/jeju-si/odeung-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1800,"/sitemap-locality-evidence.xml"],
  ["taksong|제주특별자치도 제주시 영평동","/taksong/jeju/jeju-si/yeongpyeong-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",2000,"/sitemap-locality-evidence.xml"],
  ["taksong|제주특별자치도 서귀포시 안덕면","/taksong/jeju/seogwipo-si/andeok-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1799,"/sitemap-taksong.xml"],
  ["taksong|제주특별자치도 서귀포시 표선면","/taksong/jeju/seogwipo-si/pyoseon-myeon/","data/naver-regional-focus-fifteenth-taksong-100.json",1597,"/sitemap-taksong.xml"],
  // Dec 10 eight reviewed airport, auction and corporate booking changes.
  ["taksong|경상남도 밀양시 상동면","/taksong/gyeongnam/milyang-si/sangdong-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1992,"/sitemap-locality-evidence.xml"],
  ["taksong|경상남도 양산시 동면","/taksong/gyeongnam/yangsan-si/dong-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2389,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 검단구 불로동","/taksong/incheon/geomdan-gu/bulro-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1928,"/sitemap-taksong.xml"],
  ["taksong|인천광역시 계양구 평동","/taksong/incheon/gyeyang-gu/pyeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1528,"/sitemap-taksong.xml"],
  ["taksong|인천광역시 제물포구 경동","/taksong/incheon/jemulpo-gu/gyeong-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2328,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 영종구 무의동","/taksong/incheon/yeongjong-gu/muui-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1932,"/sitemap-locality-evidence.xml"],
  ["daeri|경상북도 경산시 서상동","/daeri/gyeongbuk/gyeongsan-si/seosang-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2882,"/sitemap-daeri.xml"],
  ["daeri|충청북도 괴산군 감물면","/daeri/chungbuk/goesan-gun/gammul-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2898,"/sitemap-daeri.xml"],
  // Dec 10 eight reviewed Gyeonggi and Changwon transport booking changes.
  ["taksong|경기도 양주시 백석읍","/taksong/gyeonggi/yangju-si/baekseok-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2125,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 양주시 은현면","/taksong/gyeonggi/yangju-si/eunhyeon-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2360,"/sitemap-verified-regions.xml"],
  ["taksong|경기도 양평군 강하면","/taksong/gyeonggi/yangpyeong-gun/gangha-myeon/","data/naver-regional-focus-eighteenth-taksong-100.json",2120,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 여주시 교동","/taksong/gyeonggi/yeoju-si/gyo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2554,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 연천군 중면","/taksong/gyeonggi/yeoncheon-gun/jung-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1958,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 연천군 연천읍","/taksong/gyeonggi/yeoncheon-gun/yeoncheon-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2126,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 용인시 처인구 남사읍","/taksong/gyeonggi/yongin-si/cheoin-gu/namsa-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2128,"/sitemap-locality-evidence.xml"],
  ["taksong|경상남도 창원시 의창구 북면","/taksong/gyeongnam/changwon-si/uichang-gu/buk-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2390,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight more reviewed corporate and long-distance designated-driver booking changes.
  ["daeri|강원특별자치도 강릉시 남문동","/daeri/gangwon/gangreung-si/nammun-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2863,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 광산구 신촌동","/daeri/gwangju/gwangsan-gu/sinchon-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2862,"/sitemap-daeri.xml"],
  ["daeri|광주광역시 광산구 도산동","/daeri/gwangju/gwangsan-gu/dosan-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2860,"/sitemap-daeri.xml"],
  ["daeri|경상남도 거제시 장승포동","/daeri/gyeongnam/geoje-si/jangseungpo-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2872,"/sitemap-daeri.xml"],
  ["daeri|경상남도 거제시 두모동","/daeri/gyeongnam/geoje-si/dumo-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2873,"/sitemap-daeri.xml"],
  ["daeri|경상북도 경산시 삼남동","/daeri/gyeongbuk/gyeongsan-si/samnam-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2880,"/sitemap-daeri.xml"],
  ["daeri|경상북도 경산시 신교동","/daeri/gyeongbuk/gyeongsan-si/singyo-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2883,"/sitemap-daeri.xml"],
  ["daeri|전북특별자치도 군산시 해망동","/daeri/jeonbuk/gunsan-si/haemang-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2893,"/sitemap-daeri.xml"],
  // Dec 10 eight reviewed corporate and night designated-driver booking changes.
  ["daeri|대구광역시 달서구 파호동","/daeri/daegu/dalseo-gu/paho-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2843,"/sitemap-daeri.xml"],
  ["daeri|대구광역시 달서구 호림동","/daeri/daegu/dalseo-gu/horim-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2844,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 강화군 불은면","/daeri/incheon/ganghwa-gun/bureun-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2846,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 검단구 시천동","/daeri/incheon/geomdan-gu/sicheon-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2848,"/sitemap-daeri.xml"],
  ["daeri|인천광역시 계양구 서운동","/daeri/incheon/gyeyang-gu/seoun-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2850,"/sitemap-daeri.xml"],
  ["daeri|울산광역시 북구 호계동","/daeri/ulsan/buk-gu/hogye-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2852,"/sitemap-daeri.xml"],
  ["daeri|울산광역시 북구 가대동","/daeri/ulsan/buk-gu/gadae-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2853,"/sitemap-daeri.xml"],
  ["daeri|대전광역시 대덕구 연축동","/daeri/daejeon/daedeok-gu/yeonchuk-dong/","data/naver-regional-focus-twenty-first-daeri-100.json",2858,"/sitemap-daeri.xml"],
  // Dec 10 eight reviewed north and south Gyeonggi transport booking changes.
  ["taksong|경기도 남양주시 화도읍","/taksong/gyeonggi/namyangju-si/hwado-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2121,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 오산시 서동","/taksong/gyeonggi/osan-si/seo-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1766,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 오산시 탑동","/taksong/gyeonggi/osan-si/tap-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1959,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 파주시 탄현면","/taksong/gyeonggi/paju-si/tanhyeon-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1749,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 포천시 소흘읍","/taksong/gyeonggi/pocheon-si/soheul-eup/","data/naver-regional-focus-eighteenth-taksong-100.json",2127,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 성남시 분당구 구미동","/taksong/gyeonggi/seongnam-si/bundang-gu/gumi-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1752,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 성남시 수정구 시흥동","/taksong/gyeonggi/seongnam-si/sujeong-gu/siheung-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2122,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 시흥시 계수동","/taksong/gyeonggi/siheung-si/gyesu-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2559,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Hwaseong, Hanam and Icheon transport booking changes.
  ["taksong|경기도 하남시 미사동","/taksong/gyeonggi/hanam-si/misa-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2549,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 화성시 병점구 송산동","/taksong/gyeonggi/hwaseong-si/byeongjeom-gu/songsan-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1559,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 화성시 동탄구 금곡동","/taksong/gyeonggi/hwaseong-si/dongtan-gu/geumgok-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1950,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 화성시 동탄구 석우동","/taksong/gyeonggi/hwaseong-si/dongtan-gu/seoku-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1758,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 화성시 효행구 배양동","/taksong/gyeonggi/hwaseong-si/hyohaeng-gu/baeyang-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1756,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 화성시 효행구 매송면","/taksong/gyeonggi/hwaseong-si/hyohaeng-gu/maesong-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2362,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 화성시 만세구 향남읍","/taksong/gyeonggi/hwaseong-si/manse-gu/hyangnam-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2348,"/sitemap-verified-regions.xml"],
  ["taksong|경기도 이천시 율면","/taksong/gyeonggi/icheon-si/yul-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2356,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Gyeonggi transport booking changes.
  ["taksong|경기도 가평군 상면","/taksong/gyeonggi/gapyeong-gun/sang-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1956,"/sitemap-taksong.xml"],
  ["taksong|경기도 김포시 감정동","/taksong/gyeonggi/gimpo-si/gamjeong-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2558,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 구리시 갈매동","/taksong/gyeonggi/guri-si/galmae-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1963,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 광주시 직동","/taksong/gyeonggi/gwangju-si/jik-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1762,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 광주시 목동","/taksong/gyeonggi/gwangju-si/mok-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2553,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 광주시 남종면","/taksong/gyeonggi/gwangju-si/namjong-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2357,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 광명시 광명동","/taksong/gyeonggi/gwangmyeong-si/gwangmyeong-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1571,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 하남시 감일동","/taksong/gyeonggi/hanam-si/gamil-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2123,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Gwangju, Gyeongju and Anseong transport booking changes.
  ["taksong|광주광역시 남구 사동","/taksong/gwangju/nam-gu/sa-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1735,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 남구 서동","/taksong/gwangju/nam-gu/seo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2534,"/sitemap-taksong.xml"],
  ["taksong|경상북도 경주시 교동","/taksong/gyeongbuk/gyeongju-si/gyo-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1592,"/sitemap-taksong.xml"],
  ["taksong|경상북도 경주시 내남면","/taksong/gyeongbuk/gyeongju-si/naenam-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1988,"/sitemap-locality-evidence.xml"],
  ["taksong|경상북도 경주시 탑동","/taksong/gyeongbuk/gyeongju-si/tap-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1790,"/sitemap-taksong.xml"],
  ["taksong|경기도 안성시 고삼면","/taksong/gyeonggi/anseong-si/gosam-myeon/","data/naver-regional-focus-nineteenth-taksong-100.json",2359,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 안성시 계동","/taksong/gyeonggi/anseong-si/gye-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1764,"/sitemap-locality-evidence.xml"],
  ["taksong|경기도 안성시 숭인동","/taksong/gyeonggi/anseong-si/sungin-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1967,"/sitemap-locality-evidence.xml"],
  // Dec 10 two reviewed Gunwi designated-driver booking changes.
  ["daeri|대구광역시 군위군 소보면","/daeri/daegu/gunwi-gun/sobo-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2841,"/sitemap-daeri.xml"],
  ["daeri|대구광역시 군위군 효령면","/daeri/daegu/gunwi-gun/hyoryeong-myeon/","data/naver-regional-focus-twenty-first-daeri-100.json",2842,"/sitemap-daeri.xml"],
  // Dec 10 eight reviewed Gwangju transport booking changes.
  ["taksong|광주광역시 북구 오치동","/taksong/gwangju/buk-gu/ochi-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2532,"/sitemap-locality-evidence.xml"],
  ["taksong|광주광역시 동구 금동","/taksong/gwangju/dong-gu/geum-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2333,"/sitemap-locality-evidence.xml"],
  ["taksong|광주광역시 동구 궁동","/taksong/gwangju/dong-gu/gung-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1538,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 동구 장동","/taksong/gwangju/dong-gu/jang-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1736,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 광산구 장덕동","/taksong/gwangju/gwangsan-gu/jangdeok-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2331,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 남구 구동","/taksong/gwangju/nam-gu/gu-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1936,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 남구 진월동","/taksong/gwangju/nam-gu/jinwol-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1537,"/sitemap-taksong.xml"],
  ["taksong|광주광역시 남구 주월동","/taksong/gwangju/nam-gu/juwol-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2332,"/sitemap-taksong.xml"],
  // Dec 10 eight reviewed Gangwon and Gwangju transport booking changes.
  ["taksong|강원특별자치도 삼척시 정상동","/taksong/gangwon/samcheok-si/jeongsang-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1969,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 삼척시 원덕읍","/taksong/gangwon/samcheok-si/wondeok-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2367,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 양구군 동면","/taksong/gangwon/yanggu-gun/dong-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1973,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 양구군 양구읍","/taksong/gangwon/yanggu-gun/yanggu-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2369,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 양양군 서면","/taksong/gangwon/yangyang-gun/seo-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1971,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 영월군 상동읍","/taksong/gangwon/yeongwol-gun/sangdong-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2370,"/sitemap-locality-evidence.xml"],
  ["taksong|광주광역시 북구 북동","/taksong/gwangju/buk-gu/buk-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2334,"/sitemap-locality-evidence.xml"],
  ["taksong|광주광역시 북구 두암동","/taksong/gwangju/buk-gu/duam-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2113,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Gangwon transport booking changes.
  ["taksong|강원특별자치도 강릉시 강문동","/taksong/gangwon/gangreung-si/gangmun-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1968,"/sitemap-taksong.xml"],
  ["taksong|강원특별자치도 강릉시 학동","/taksong/gangwon/gangreung-si/hak-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1774,"/sitemap-taksong.xml"],
  ["taksong|강원특별자치도 강릉시 저동","/taksong/gangwon/gangreung-si/jeo-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2569,"/sitemap-taksong.xml"],
  ["taksong|강원특별자치도 고성군 간성읍","/taksong/gangwon/goseong-gun/ganseong-eup/","data/naver-regional-focus-fifteenth-taksong-100.json",1573,"/sitemap-taksong.xml"],
  ["taksong|강원특별자치도 고성군 거진읍","/taksong/gangwon/goseong-gun/geojin-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2368,"/sitemap-taksong.xml"],
  ["taksong|강원특별자치도 횡성군 횡성읍","/taksong/gangwon/hoengseong-gun/hoengseong-eup/","data/naver-regional-focus-nineteenth-taksong-100.json",2364,"/sitemap-verified-regions.xml"],
  ["taksong|강원특별자치도 정선군 정선읍","/taksong/gangwon/jeongseon-gun/jeongseon-eup/","data/naver-regional-focus-twentieth-taksong-100.json",2564,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 평창군 진부면","/taksong/gangwon/pyeongchang-gun/jinbu-myeon/","data/naver-regional-focus-eighteenth-taksong-100.json",2131,"/sitemap-locality-evidence.xml"],
  // Dec 10 four reviewed Seoul and Yeongam designated-driver booking changes.
  ["daeri|서울특별시 중구 다동","/daeri/seoul/jung-gu/da-dong/","data/naver-regional-focus-fifteenth-daeri-100.json",1609,"/sitemap-locality-evidence.xml"],
  ["daeri|전라남도 영암군 삼호읍","/daeri/jeonnam/yeongam-gun/samho-eup/","data/naver-regional-focus-fifteenth-daeri-100.json",1689,"/sitemap-locality-evidence.xml"],
  ["daeri|서울특별시 중구 정동","/daeri/seoul/jung-gu/jeong-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2005,"/sitemap-locality-evidence.xml"],
  ["daeri|서울특별시 마포구 중동","/daeri/seoul/mapo-gu/jung-dong/","data/naver-regional-focus-seventeenth-daeri-100.json",2010,"/sitemap-locality-evidence.xml"],
  // Dec 10 eight reviewed Daejeon and Gangwon transport booking changes.
  ["taksong|대전광역시 중구 문화동","/taksong/daejeon/jung-gu/munhwa-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2538,"/sitemap-locality-evidence.xml"],
  ["taksong|대전광역시 서구 도안동","/taksong/daejeon/seo-gu/doan-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1938,"/sitemap-taksong.xml"],
  ["taksong|대전광역시 유성구 노은동","/taksong/daejeon/yuseong-gu/noeun-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1540,"/sitemap-locality-evidence.xml"],
  ["taksong|대전광역시 유성구 상대동","/taksong/daejeon/yuseong-gu/sangdae-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1738,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 철원군 서면","/taksong/gangwon/cheolwon-gun/seo-myeon/","data/naver-regional-focus-sixteenth-taksong-100.json",1771,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 춘천시 서면","/taksong/gangwon/chuncheon-si/seo-myeon/","data/naver-regional-focus-seventeenth-taksong-100.json",1972,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 동해시 이도동","/taksong/gangwon/donghae-si/ido-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1970,"/sitemap-locality-evidence.xml"],
  ["taksong|강원특별자치도 동해시 내동","/taksong/gangwon/donghae-si/nae-dong/","data/naver-regional-focus-fifteenth-taksong-100.json",1577,"/sitemap-locality-evidence.xml"],
  // Individually verified Seoul/Incheon canonical transport guides.
  ["taksong|서울특별시 노원구 상계동","/taksong/seoul/nowon-gu/sanggye-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1702,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 강북구 수유동","/taksong/seoul/gangbuk-gu/suyu-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1704,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 도봉구 방학동","/taksong/seoul/dobong-gu/banghak-dong/","data/naver-regional-focus-sixteenth-taksong-100.json",1705,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 구로구 궁동","/taksong/seoul/guro-gu/gung-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1907,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 동작구 본동","/taksong/seoul/dongjak-gu/bon-dong/","data/naver-regional-focus-seventeenth-taksong-100.json",1909,"/sitemap-locality-evidence.xml"],
  ["taksong|서울특별시 강동구 천호동","/taksong/seoul/gangdong-gu/cheonho-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2102,"/sitemap-taksong.xml"],
  ["taksong|서울특별시 도봉구 쌍문동","/taksong/seoul/dobong-gu/ssangmun-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2103,"/sitemap-locality-evidence.xml"],
  ["taksong|인천광역시 검단구 오류동","/taksong/incheon/geomdan-gu/oryu-dong/","data/naver-regional-focus-eighteenth-taksong-100.json",2111,"/sitemap-taksong.xml"],
  ["taksong|인천광역시 계양구 박촌동","/taksong/incheon/gyeyang-gu/bakchon-dong/","data/naver-regional-focus-nineteenth-taksong-100.json",2325,"/sitemap-taksong.xml"],
  ["taksong|서울특별시 마포구 대흥동","/taksong/seoul/mapo-gu/daeheung-dong/","data/naver-regional-focus-twentieth-taksong-100.json",2502,"/sitemap-locality-evidence.xml"]
]);
function extendReviewedLocalities(map,owners){
 for(const [identity,route,,,owner] of reviewedLocalityTargets){
  if(owners[route]!==owner)throw Error('Reviewed locality owner changed: '+route);
  if(map.has(identity)&&map.get(identity)!==route)throw Error('Conflicting reviewed locality canonical: '+identity);
  map.set(identity,route);
 }
 return map;
}
function reviewedLocalityFeedUrls(targets,owners,feed,xml,changedSeoRoutes=[]){
 const reviewedRoutes=new Set([...reviewedLocalityTargets.map(([,route])=>route),...changedSeoRoutes]);
 const selected=targets.filter(route=>reviewedRoutes.has(route)&&owners[route]===feed);
 if(!selected.length)return [];
 if(!['/sitemap-daeri.xml','/sitemap-taksong.xml','/sitemap-localities-district.xml','/sitemap-localities-city.xml','/sitemap-localities-county.xml','/sitemap-chungnam-port-guides.xml','/sitemap-verified-regions.xml','/sitemap-locality-evidence.xml'].includes(feed)||!/<urlset\b/i.test(xml))throw Error('Invalid reviewed locality sitemap');
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).href);
 if(new Set(urls).size!==urls.length||urls.some(url=>{const u=new URL(url);return u.origin!=='https://jeongukdaeri.kr'||u.search||u.hash;}))throw Error('Invalid or duplicate reviewed locality sitemap URL');
 return selected.map(route=>{
  const canonical=new URL(route,'https://jeongukdaeri.kr').href;
  if(!urls.includes(canonical))throw Error('Reviewed locality URL missing from live sitemap: '+canonical);
  return canonical;
 });
}
function assertReviewedLocalityBody(route,html,load){
 const target=reviewedLocalityTargets.find(([,p])=>p===route);
 if(!target)return;
 const [identity,,file,id]=target;
 const row=load(file).priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
 if(!row?.bookingBody?.pickup||!row.bookingBody.handover)throw Error('Missing reviewed booking body: '+route);
 const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 for(const field of ['pickup','handover'])if(!html.includes(escape(row.bookingBody[field])))throw Error('Reviewed locality body not deployed: '+route+' '+field);
}
const fixedPriorityPaths=[
 '/', '/daeri/', '/taksong/', '/route-taksong/', '/설악산탁송/', '/지리산탁송/',
 '/special/cycling-trail-transport/', '/service/long-distance-taksong/', '/fare/',
 '/reviews/history/', '/reviews/taksong/', '/reviews/ride-record-stories/',
 '/reviews/verified/', '/routes/reviewed/', '/region/daegu-daeri-taksong/',
 '/blog/', '/route-taksong/centers/', '/travel/food-map/', '/taksong/jeju/',
 '/recruit/daeri/', '/recruit/taksong/', '/service/daily-driver/', '/service/long-distance-daeri/'
];
// The priority sitemap is intentionally a *curated discovery list*, NOT a
// dump of every 2,900 focus target. Deeper service URLs have separate sitemaps.
// Require the complete core set of editorial/booking entry URLs, rather than
// pretending that every keyword or locality must be indexed separately.
const focusFiles=fs.readdirSync(path.join(root,'data')).filter(name=>
 /^naver-regional-focus.*\.json$/.test(name)&&!name.includes('candidates'));
const focusCount=focusFiles.reduce((total,name)=>{
 const doc=JSON.parse(fs.readFileSync(path.join(root,'data',name),'utf8'));
 if(!Array.isArray(doc.priority))throw Error('Missing live priority list in '+name);
 return total+doc.priority.length;
},0);
// Village guides without confirmed local trips intentionally remain noindex.
// They must not be required for sitemap coverage or IndexNow notification.
const sparseVillageAllowance=focusFiles.reduce((total,name)=>total+JSON.parse(fs.readFileSync(path.join(root,'data',name),'utf8')).priority.filter(entry=>entry.region.endsWith('리')).length,0);
const requiredPaths=[...new Set([...fixedPriorityPaths,...priorityPaths,...blogHashtagPaths])];
const minimumCount=requiredPaths.length;
const maximumCount=focusCount+500;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function batchUrls(urls,size=10){
 if(!Array.isArray(urls))throw Error('URL batches require an array');
 if(!Number.isInteger(size)||size<1||size>10)throw Error('IndexNow batch size must be between one and ten');
 const batches=[];
 for(let i=0;i<urls.length;i+=size)batches.push(urls.slice(i,i+size));
 return batches;
}
// Naver documents GET for one URL and JSON POST for multiple URLs.
function notificationRequest(batch,endpointType='naver'){
 if(!['naver','global'].includes(endpointType))throw Error('Invalid IndexNow endpoint');
 if(!Array.isArray(batch)||batch.length<1||batch.length>10)throw Error('Invalid IndexNow batch');
 for(const value of batch){
  const u=new URL(value);
  if(u.origin!=='https://jeongukdaeri.kr'||u.username||u.password||u.search||u.hash||u.href!==value)
   throw Error('Invalid official canonical URL: '+value);
 }
 const endpoint=new URL(endpointType==='global'?'https://api.indexnow.org/indexnow':'https://searchadvisor.naver.com/indexnow');
 const headers={'user-agent':'Smart24-IndexNow-Notifier/2.0'};
 const options={headers,signal:AbortSignal.timeout(20000),redirect:'manual'};
 if(batch.length===1){
  endpoint.searchParams.set('url',batch[0]);
  endpoint.searchParams.set('key',key);
  return {url:endpoint.href,options:{...options,method:'GET'}};
 }
 return {url:endpoint.href,options:{...options,method:'POST',headers:{...headers,'content-type':'application/json; charset=utf-8'},body:JSON.stringify({host:'jeongukdaeri.kr',key,keyLocation:'https://jeongukdaeri.kr/'+key+'.txt',urlList:batch})}};
}
async function get(rel){
 return fetch(new URL(rel,base),{
  headers:{'user-agent':'Smart24-IndexNow-Notifier/2.0','cache-control':'no-cache'},
  signal:AbortSignal.timeout(10000),redirect:'manual'
 });
}
// A bulk location-reference publication must be recovered in intentional, bounded
// batches. An immutable new manifest links each target to the exact source
// revision that changed it. Never infer a notification from a code-only change.
const locationReferenceFile='data/sitemap-owned-location-references.json';
const locationBatchPattern=/^data\/indexnow-location-reference-batch-\d{8}-\d{2}\.json$/;
function locationReferenceTargets(manifest,before,after,current,paths,owners){
 if(!manifest||!/^[0-9a-f]{40}$/.test(manifest.sourceRevision||'')||
    !Array.isArray(manifest.identities)||manifest.identities.length<1||manifest.identities.length>10||
    new Set(manifest.identities).size!==manifest.identities.length)throw Error('Invalid location-reference batch');
 const fields=p=>JSON.stringify(p?[p.name,p.source,p.address||'',p.date||'']:null);
 const targets=new Map();
 for(const identity of manifest.identities){
  if(typeof identity!=='string'||!/^(daeri|taksong)\|[^|]+$/.test(identity))throw Error('Invalid locality identity');
  const [kind,region]=identity.split('|'),localPath=paths.get(region),place=after[identity];
  if(!localPath||!place||fields(before[identity])===fields(place)||fields(current[identity])!==fields(place))
   throw Error('Location reference is unchanged, unknown or no longer current: '+identity);
  const route='/'+kind+'/'+localPath+'/';
  // Recover priority sitemap targets first. Do not widen the sitemap or opt
  // thin, off-sitemap or unreviewed URLs into search notifications.
  if(owners[route]!=='/sitemap-priority.xml'||targets.has(route))throw Error('Not a unique priority sitemap owner: '+route);
  const source=new URL(place.source);
  if(!place.name||source.protocol!=='https:'||source.username||source.password)throw Error('Invalid reference: '+identity);
  targets.set(route,place);
 }
 return targets;
}
function assertLocationReferenceBody(route,html,place){
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 const blocks=[...html.matchAll(/<p class="booking-location-reference">([\s\S]*?)<\/p>/g)].map(m=>m[1]);
 const expected='<a href="'+esc(place.source)+'">'+esc(place.name)+'</a>';
 if(!blocks.some(block=>block.includes(expected)&&(!place.address||block.includes(esc(place.address)))&&(!place.date||block.includes('자료 기준 '+esc(place.date)))))
  throw Error('Exact changed location reference not deployed: '+route);
}
async function locationReferenceBatchForRevision(files){
 const batches=files.filter(file=>locationBatchPattern.test(file));
 if(!batches.length)return new Map();
 if(batches.length!==1)throw Error('Only one intentional location reference batch per revision');
 const deployed=process.env.INDEXNOW_DEPLOY_SHA||'HEAD';
 const git=(args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:10000}).trim();
 const read=(revision,file,allowMissing=false)=>{
  if(allowMissing&&!git(['ls-tree','--name-only',revision,'--',file]))return {};
  return JSON.parse(git(['show',revision+':'+file]));
 };
 const file=batches[0];
 if(git(['ls-tree','--name-only',deployed+'^','--',file]))throw Error('Location reference batch manifests are immutable; refusing repeat submission');
 const manifest=read(deployed,file);
 if(!/^[0-9a-f]{40}$/.test(manifest.sourceRevision||''))throw Error('Invalid source revision');
 git(['merge-base','--is-ancestor',manifest.sourceRevision,deployed]);
 const before=read(manifest.sourceRevision+'^',locationReferenceFile,true);
 const after=read(manifest.sourceRevision,locationReferenceFile);
 const current=read(deployed,locationReferenceFile);
 const owners=read(deployed,'data/sitemap-url-owners.json');
 const {regionsFromLegal}=await import('./dynamic-url-inventory.mjs');
 const paths=new Map(regionsFromLegal(root).map(r=>[r.full_name,r.path]));
 return locationReferenceTargets(manifest,before,after,current,paths,owners);
}
// Explicit recovery for a previously skipped editorial revision. Never turn
// a notifier-only change into a blanket submission.
const editorialBatchPattern=/^data\/indexnow-editorial-recovery-\d{8}-\d{2}\.json$/;
function editorialRecoveryTargets(manifest,load,owners){
 if(!manifest||!/^[0-9a-f]{40}$/.test(manifest.sourceRevision||'')||
  !Array.isArray(manifest.identities)||manifest.identities.length<1||manifest.identities.length>10||
  new Set(manifest.identities).size!==manifest.identities.length)throw Error('Invalid editorial recovery batch');
 const body=row=>JSON.stringify(row?[row.topic,row.pickup,row.handover,row.related,row.bookingBody?.topic,row.bookingBody?.pickup,row.bookingBody?.handover]:null);
 const targets=new Map();
 for(const identity of manifest.identities){
  const target=reviewedLocalityTargets.find(x=>x[0]===identity);
  if(!target)throw Error('Editorial recovery identity not individually reviewed: '+identity);
  const [,route,file,id,owner]=target;
  if(!['/sitemap-priority.xml',...['/sitemap-daeri.xml','/sitemap-taksong.xml','/sitemap-localities-district.xml','/sitemap-localities-city.xml','/sitemap-localities-county.xml','/sitemap-chungnam-port-guides.xml','/sitemap-verified-regions.xml','/sitemap-locality-evidence.xml']].includes(owner)||owners[route]!==owner||targets.has(route))throw Error('Editorial recovery requires unique reviewed sitemap owner: '+route);
  const row=side=>load(file,side).priority.find(x=>x.id===id&&x.kind+'|'+x.region===identity);
  const before=row('before'),after=row('after'),current=row('current');
  if(!before||!after?.bookingBody?.pickup||!after.bookingBody.handover||body(before)===body(after)||body(current)!==body(after))throw Error('Editorial recovery source unchanged, missing or stale: '+identity);
  targets.set(route,after);
 }
 return targets;
}
function editorialRecoveryForRevision(files){
 const batches=files.filter(file=>editorialBatchPattern.test(file));
 if(!batches.length)return new Map();
 if(batches.length!==1||files.some(file=>locationBatchPattern.test(file)))throw Error('Only one intentional recovery batch per revision');
 const deployed=process.env.INDEXNOW_DEPLOY_SHA||'HEAD';
 const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:10000}).trim();
 const read=(revision,file)=>JSON.parse(git(['show',revision+':'+file]));
 const file=batches[0];
 if(git(['ls-tree','--name-only',deployed+'^','--',file]))throw Error('Editorial recovery manifests are immutable; refusing repeat submission');
 const manifest=read(deployed,file);
 if(!/^[0-9a-f]{40}$/.test(manifest.sourceRevision||''))throw Error('Invalid editorial source revision');
 git(['merge-base','--is-ancestor',manifest.sourceRevision,deployed]);
 const revisions={before:manifest.sourceRevision+'^',after:manifest.sourceRevision,current:deployed};
 return editorialRecoveryTargets(manifest,(file,side)=>read(revisions[side],file),read(deployed,'data/sitemap-url-owners.json'));
}
// A bounded one-time editorial discovery release: compare the actual source
// marker across revisions, not every future change to the shared renderer.
const activityReleaseMarkers=Object.freeze({
 'lodging-booking-20261204':['/activities/stay/','/daeri/activities/stay/','/taksong/activities/stay/'],
 'golf-booking-20261204':['/activities/golf/','/daeri/activities/golf/','/taksong/activities/golf/']
});
function activityReleaseTargets(files,options={}){
 const file='lib/keyword-engine.js';
 if(!files.includes(file))return [];
 const rev=process.env.INDEXNOW_DEPLOY_SHA||'HEAD';
 if(rev!=='HEAD'&&!/^[0-9a-f]{40}$/i.test(rev))throw Error('Invalid deployed revision');
 const read=(side)=>options.activitySource?.[side]??execFileSync('git',['show',rev+(side==='before'?'^':'')+':'+file],{cwd:root,encoding:'utf8',timeout:10000});
 const before=read('before'),after=read('after');
 return Object.entries(activityReleaseMarkers).flatMap(([id,urls])=>!before.includes('id="'+id+'"')&&after.includes('id="'+id+'"')?urls:[]);
}
// Only the introduction of the December booking feature authorizes this bounded
// release. Later renderer-only edits or weekday changes must not re-notify it.
const seasonalBookingPaths=Object.freeze(['/','/daeri/','/service/long-distance-daeri/','/service/corporate/','/special/24-hour-service/','/daeri/seoul/gangnam-gu/','/service/long-distance-taksong/']);
function seasonalBookingTargets(files,options={}){
 const file='lib/year-end-long-distance-20261208.cjs';
 if(!files.includes(file))return [];
 const rev=process.env.INDEXNOW_DEPLOY_SHA||'HEAD';
 if(rev!=='HEAD'&&!/^[0-9a-f]{40}$/i.test(rev))throw Error('Invalid deployed revision');
 const read=side=>options.seasonalSource?.[side]??execFileSync('git',['show',rev+(side==='before'?'^':'')+':'+file],{cwd:root,encoding:'utf8',timeout:10000});
 const marker='function seasonalCallNote(now=new Date()){';
 return !read('before').includes(marker)&&read('after').includes(marker)?[...seasonalBookingPaths]:[];
}
function assertSeasonalBookingBody(route,html){
 if(!seasonalBookingPaths.includes(route))return;
 if(!html.includes('id="year-end-long-distance-20261208"')||!html.includes('href="tel:18114294"'))throw Error('December call guidance not confirmed live: '+route);
 const focusRoutes=['/daeri/seoul/gangnam-gu/','/service/long-distance-daeri/','/service/long-distance-taksong/'];
 if(focusRoutes.includes(route)&&(!html.includes('id="gangnam-national-distance-booking-20261209"')||!html.includes('href="/daeri/seoul/gangnam-gu/"')||!html.includes('href="/service/long-distance-daeri/"')||!html.includes('href="/service/long-distance-taksong/"')))throw Error('Priority Gangnam and national distance guidance not confirmed live: '+route);
 if(route!=='/service/long-distance-taksong/'&&!/12월 (?:수요일 )?송년회·망년회 · 오늘 저녁·심야 대리운전 예약/.test(html))throw Error('December call guidance not confirmed live: '+route);
}
// New verified completed rides improve these existing canonical guides, not the noindex detail URLs.
function dec10CompletedTargets(files,options={}){
 const file='data/owner-completed-rides-20261210.json',renderer='lib/owner-completed-reviews-20261129.cjs';
 if(![file,renderer,'server.js'].every(p=>files.includes(p)))return [];
 const rev=process.env.INDEXNOW_DEPLOY_SHA||'HEAD';
 if(rev!=='HEAD'&&!/^[0-9a-f]{40}$/i.test(rev))throw Error('Invalid deployed revision');
 const newFile=options.dec10NewFile??!execFileSync('git',['ls-tree','--name-only',rev+'^','--',file],{cwd:root,encoding:'utf8',timeout:10000}).trim();
 return newFile?['/daeri/','/taksong/','/taksong/types/','/service/long-distance-taksong/']:[];
}
function assertDec10CompletedBody(route,html){
 const national=route==='/daeri/'||route==='/taksong/';
 const id=national?'owner-completed-'+(route==='/daeri/'?'daeri':'taksong')+'-20261129':'service-completed-examples';
 const section=html.match(new RegExp('<section id="'+id+'"[^>]*>([\\s\\S]*?)<\\/section>'))?.[1]||'';
 const ok=national?section.includes('2026-12-10')&&(route==='/daeri/'||section.includes('1톤탁송 후기')):section.includes('1톤탁송 후기')&&section.includes('5톤탁송 후기')&&(route==='/taksong/types/'||section.includes('466.1km')&&section.includes('147.5km'));
 if(!ok||!html.includes('href="tel:18114294"'))throw Error('Dec 10 completed ride evidence not confirmed live: '+route);
}
function cardDaeriTargets(files,options={}){
 const sources=[['lib/service-keyword-entry.js','national-card-daeri-20261210','/daeri/'],['service/corporate/index.html','corporate-card-daeri-20261210','/service/corporate/']];
 if(!sources.every(([file])=>files.includes(file)))return [];
 const rev=process.env.INDEXNOW_DEPLOY_SHA||'HEAD';
 if(rev!=='HEAD'&&!/^[0-9a-f]{40}$/i.test(rev))throw Error('Invalid deployed revision');
 return sources.filter(([file,marker])=>{
  const read=side=>options.cardSources?.[file]?.[side]??execFileSync('git',['show',rev+(side==='before'?'^':'')+':'+file],{cwd:root,encoding:'utf8',timeout:10000});
  return !read('before').includes(marker)&&read('after').includes(marker);
 }).map(([, ,route])=>route);
}
function assertCardDaeriBody(route,html){
 const id=route==='/daeri/'?'national-card-daeri-20261210':'corporate-card-daeri-20261210';
 const other=route==='/daeri/'?'/service/corporate/#corporate-card-daeri-20261210':'/daeri/#national-card-daeri-20261210';
 if(!html.includes('id="'+id+'"')||!html.includes('href="'+other+'"')||!html.includes('href="tel:18114294"'))throw Error('Card driver payment guide not confirmed live: '+route);
}
function assertNationalDaeriBookingBody(html){
 const nav=html.match(/<nav id="national-daeri-booking-intents-20261210"[\s\S]*?<\/nav>/)?.[0]||'';
 if(!nav||!html.includes('href="tel:18114294"')||!['/daeri/seoul/gangnam-gu/','/daeri/gyeonggi/','/service/long-distance-daeri/','/service/corporate/'].every(route=>nav.includes('href="'+route+'"')))throw Error('National daeri booking discovery not confirmed live');
}
function changedPaths(files,manual='',options={}){
 const explicit=String(manual||'').trim().split(/[\s,]+/).filter(Boolean);
 if(explicit.length){
  if(explicit.length>10)throw Error('Only ten intentional IndexNow URLs per request');
  const chosen=[...new Set(explicit.map(x=>{
   const u=new URL(x,base);
   if(u.hostname!=='jeongukdaeri.kr'&&u.origin!==base.origin)throw Error('Foreign host '+x);
   if(u.search||u.hash||!u.pathname.endsWith('/'))throw Error('Noncanonical manual URL '+x);
   return u.pathname;
  }))];
  return chosen;
 }
 const input=new Set(files);
 // Publishing writes a real /reviews/verified/{id}/index.html as well as a
 // state row. Notify only the saved page URL, never the whole archive/region.
 const caseFiles=files.filter(file=>/^reviews\/verified\/[a-f0-9]{16}\/index\.html$/.test(file));
 if(caseFiles.length){
  if(caseFiles.length>30)throw Error('More than thirty saved cases changed; split the publication update rather than truncating');
  return [...new Set(caseFiles.map(file=>'/'+file.slice(0,-'index.html'.length)))];
 }
 // The manifest alone is not evidence that a new canonical page was saved.
 if(input.has('data/published-ride-case-ids.json'))return [];
 // Match exact modified source records to canonical live pages.
 // Never submit a fixed unrelated group merely because any JSON source changed.
 const reviewedSources=['data/priority-regions.json','data/region-journey-links.json',
  'data/priority-blog-links.json','data/blog-hashtags-priority.json'];
 const selected=new Set();
 const include=paths=>paths.forEach(p=>selected.add(p));
 if(files.some(file=>locationBatchPattern.test(file))){
  if(!(options.locationReferenceBatch instanceof Map)||!options.locationReferenceBatch.size)throw Error('Verified location reference batch required');
  include([...options.locationReferenceBatch.keys()]);
 }
 if(files.some(file=>editorialBatchPattern.test(file))){
  if(!(options.editorialRecovery instanceof Map)||!options.editorialRecovery.size)throw Error('Verified editorial recovery batch required');
  include([...options.editorialRecovery.keys()]);
 }
 const getSnapshot=(filename,side)=>{
  const provided=side==='before'?options.previousDocuments?.[filename]:options.currentDocuments?.[filename];
  if(provided)return provided;
  const deploySha=process.env.INDEXNOW_DEPLOY_SHA;
  if(deploySha&&!/^[0-9a-f]{40}$/i.test(deploySha))throw Error('Invalid INDEXNOW_DEPLOY_SHA; refusing notification');
  if(side==='after'&&!deploySha)return JSON.parse(fs.readFileSync(path.join(root,filename),'utf8'));
  const ref=deploySha
   ? (side==='before'?deploySha+'^:'+filename:deploySha+':'+filename)
   : 'HEAD^:'+filename;
  try{return JSON.parse(execFileSync('git',['show',ref],
   {cwd:root,encoding:'utf8',timeout:10000}))}
  catch(e){throw Error('Cannot inspect '+side+' deployed source records for '+filename+'; refusing unrelated IndexNow notification')}
 };
 // A newly advertised canonical locality is a deliberate discovery change.
 // Select only new priority sitemap owners, not owner transfers, deleted URLs,
 // or old entries. All selected URLs still require the live sitemap and HTML checks.
 const registry='data/sitemap-url-owners.json';
 const newlyAdvertised=[];
 if(input.has(registry)){
  const before=getSnapshot(registry,'before'),after=getSnapshot(registry,'after');
  if(!before||!after||Array.isArray(before)||Array.isArray(after)||typeof before!=='object'||typeof after!=='object')throw Error('Invalid sitemap ownership snapshots');
  for(const [route,owner] of Object.entries(after)){
   if(Object.hasOwn(before,route)||owner!=='/sitemap-priority.xml')continue;
   if(!/^\/(?:daeri|taksong)\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/.test(route))continue;
   if(/\/(?:fare|handover|long-distance)\/$/.test(route))continue;
   newlyAdvertised.push(route);
  }
  if(newlyAdvertised.length>100)throw Error('More than 100 newly advertised priority locality URLs; split reviewed releases');
 }
 const modifiedRows=(filename,keyFn)=>{
  const old=getSnapshot(filename,'before'),now=getSnapshot(filename,'after');
  if(!Array.isArray(old.pages||old.articles)||!Array.isArray(now.pages||now.articles))
   throw Error('Changed source has no reviewed rows: '+filename);
  const older=new Map((old.pages||old.articles).map(row=>[keyFn(row),row]));
  return (now.pages||now.articles).filter(row=>{
   const key=keyFn(row);
   if(!key||key.includes('undefined'))throw Error('Incomplete reviewed row in '+filename);
   return JSON.stringify(older.get(key))!==JSON.stringify(row);
  });
 };
 for(const filename of reviewedSources){
  if(!input.has(filename))continue;
  if(filename==='data/region-journey-links.json'){
   include(modifiedRows(filename,row=>row.path).map(row=>row.path));
  }else if(filename==='data/blog-hashtags-priority.json'){
   include(modifiedRows(filename,row=>row.slug).map(row=>'/blog/daeri-regions/'+row.slug+'/'));
  }else{
   const hrefMap=options.priorityHrefMap;
   if(!(hrefMap instanceof Map))throw Error('Live published priority URL lookup is required for '+filename);
   include(modifiedRows(filename,row=>row.kind+'|'+row.region).map(row=>{
    const route=row.path||hrefMap.get(row.kind+'|'+row.region);
    if(!route||!route.startsWith('/'+row.kind+'/')||!route.endsWith('/'))
     throw Error('Cannot confirm published canonical for '+row.kind+'|'+row.region);
    return route;
   }));
  }
 }
 // A curated regional JSON edit can change an already reviewed public
 // canonical page even though its published priority-regions.json row did not
 // change. Notify ONLY the changed approved locality/service URLs present in
 // the live 59-page priority hubs; most of the 2,900 editorial rows are NOT
 // proactively indexable and must never be bulk-submitted.
 const changedCuratedFiles=files.filter(file=>
  /^data\/naver-regional-focus-[^/]+\.json$/.test(file)&&!file.includes('candidates'));
 if(changedCuratedFiles.length){
  const hrefMap=options.priorityHrefMap;
  if(!(hrefMap instanceof Map))throw Error('Live published priority URL lookup is required for curated regional source changes');
  const editorial=entry=>JSON.stringify([entry.topic,entry.pickup,entry.handover,entry.related,entry.bookingBody?.topic,entry.bookingBody?.pickup,entry.bookingBody?.handover]);
  for(const filename of changedCuratedFiles){
   const before=getSnapshot(filename,'before'),after=getSnapshot(filename,'after');
   if(!Array.isArray(before.priority)||!Array.isArray(after.priority))
    throw Error('Changed curated region source has no priority records: '+filename);
   const oldByKey=new Map(before.priority.map(entry=>[entry.kind+'|'+entry.region,entry]));
   for(const entry of after.priority){
    if(!['daeri','taksong'].includes(entry.kind)||!entry.region)
     throw Error('Invalid curated region/service source row: '+filename);
    const identity=entry.kind+'|'+entry.region;
    const old=oldByKey.get(identity);
    if(old&&editorial(old)===editorial(entry))continue;
    const route=hrefMap.get(identity);
    if(route)include([route]); // Source-only village candidates cannot enter IndexNow.
   }
  }
 }
 include(activityReleaseTargets(files,options));
 include(seasonalBookingTargets(files,options));
 include(dec10CompletedTargets(files,options));
 if(input.has('lib/gangneung-booking-intents-20261210.cjs'))include(require('../lib/gangneung-booking-intents-20261210.cjs').routes);
 const cardTargets=cardDaeriTargets(files,options);
 include(cardTargets);
 const changedBlogs=blogHashtagPaths.filter(url=>input.has(url.slice(1)+'index.html'));
 include(changedBlogs);
 for(const [file,route] of Object.entries(changedServiceHtml))if(input.has(file))include([route]);
 if(input.has('index.html'))include(['/']);
 if(input.has('data/seo-pages.json')){
  const changedSeoPages=modifiedRows('data/seo-pages.json',row=>row.path);
  include(changedSeoPages.map(row=>{
   const route=String(row.path||'');
   if(!route.startsWith('/')||!route.endsWith('/')||route.includes('?')||route.includes('#'))
    throw Error('Changed SEO page is not a canonical path: '+route);
   return route;
  }));
 }
 if(input.has('blog/posts.json'))include(['/blog/','/blog/archive/']);
 if([...input].some(p=>/^(data\/ride-history\.json|data\/public-reviewed-rides-202610\.json)$/.test(p)))include(['/reviews/history/','/reviews/taksong/']);
 // A single immutable recovery manifest may accompany the two new card guides.
 // Keep each independently verified batch at <=10; never widen ordinary targeting.
 if(selected.size>10){
  const recovery=options.editorialRecovery;
  const permitted=input.has('data/indexnow-editorial-recovery-20261210-01.json')&&recovery instanceof Map&&recovery.size===10&&
   cardTargets.length===2&&selected.size===12&&newlyAdvertised.length===0&&
   [...selected].every(p=>recovery.has(p)||cardTargets.includes(p))&&cardTargets.every(p=>!recovery.has(p));
  if(!permitted)throw Error('More than ten genuine changed URLs; batch explicitly after deployment, never truncate');
 }
 return [...new Set([...selected,...newlyAdvertised])];
}
function filesInRevision(){
 const override=process.env.INDEXNOW_CHANGED_FILES;
 if(typeof override==='string')return override.split(/[\s,]+/).filter(Boolean);
 const deploySha=process.env.INDEXNOW_DEPLOY_SHA;
 if(deploySha&&!/^[0-9a-f]{40}$/i.test(deploySha))throw Error('Invalid INDEXNOW_DEPLOY_SHA; refusing notification');
 const range=deploySha?[deploySha+'^',deploySha]:['HEAD^','HEAD'];
 try{return execFileSync('git',['diff','--name-only',...range],{cwd:root,encoding:'utf8',timeout:10000}).split(/\r?\n/).filter(Boolean)}
 catch(e){throw Error('Cannot identify changed files in the deployed revision, refusing a blanket URL resubmission: '+e.message)}
}
async function livePriorityHrefMap(){
 const map=new Map();
 for(const kind of ['daeri','taksong']){
  const response=await get('/'+kind+'/');
  if(response.status!==200)throw Error('Cannot inspect published priority hub '+kind+' HTTP '+response.status);
  const html=await response.text();
  const section=html.match(/<section id="priority-regions">([\s\S]*?)<\/section>/)?.[1];
  if(!section)throw Error('Published priority hub source links unavailable: '+kind);
  for(const match of section.matchAll(/<a href="([^"]+)" data-region="([^"]+)"/g)){
   const [_,href,region]=match;
   const key=kind+'|'+region;
   if(map.has(key))throw Error('Duplicate published region/service target: '+key);
   if(!href.startsWith('/'+kind+'/')||!href.endsWith('/')||href.includes('?')||href.includes('#'))
    throw Error('Invalid published region URL '+href);
   map.set(key,href);
  }
 }
 const all=require('../data/priority-regions.json').pages;
 for(const entry of all)if(!map.has(entry.kind+'|'+entry.region))
  throw Error('Missing published priority region URL: '+entry.kind+'|'+entry.region);
 return map;
}
async function verify(){
 const verification=await get('/'+key+'.txt');
 if(verification.status!==200)throw Error('Key HTTP '+verification.status);
 if((await verification.text()).trim()!==key)throw Error('Key content mismatch');
 const xmlResponse=await get('/sitemap-priority.xml');
 if(xmlResponse.status!==200)throw Error('Priority sitemap HTTP '+xmlResponse.status);
 const xml=await xmlResponse.text();
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
 const normalizedUrls=urls.map(value=>new URL(value).href);
 if(urls.length<minimumCount||urls.length>maximumCount||new Set(normalizedUrls).size!==urls.length)
  throw Error('Unexpected priority sitemap coverage or duplicates: '+urls.length);
 for(const url of urls){
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||parsed.hostname!=='jeongukdaeri.kr'||parsed.search||parsed.hash)
   throw Error('Invalid canonical URL in sitemap: '+url);
 }
 for(const route of [...fixedPriorityPaths,...priorityPaths,...blogHashtagPaths]){
  const canonical=new URL(route,'https://jeongukdaeri.kr').href;
  if(!normalizedUrls.includes(canonical))throw Error('Missing priority route: '+canonical);
 }
 // 24-hour taksong is owned by sitemap.xml, not the priority feed.
 // Confirm only that explicitly curated URL; do not turn the whole root
 // sitemap into an unrestricted IndexNow target set.
 const mainResponse=await get('/sitemap.xml');
 if(mainResponse.status!==200)throw Error('Main sitemap HTTP '+mainResponse.status);
 const mainXml=await mainResponse.text();
 if(!/<urlset\b/i.test(mainXml))throw Error('Invalid main sitemap');
 const mainUrls=[...mainXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).href);
 const nightUrl=new URL('/special/24-hour-service/','https://jeongukdaeri.kr').href;
 if(mainUrls.filter(url=>url===nightUrl).length!==1||normalizedUrls.includes(nightUrl))
  throw Error('24-hour taksong sitemap owner missing or duplicated');
 const busan=await get('/taksong/busan/');
 if(busan.status!==200)throw Error('Busan taksong HTTP '+busan.status);
 const body=await busan.text();
 if(!body.includes('id="priority-region-guide"'))throw Error('Busan priority source not deployed');
 const publishedMap=await get('/sitemap-published.xml');
 if(publishedMap.status!==200)throw Error('Published case sitemap HTTP '+publishedMap.status);
 const publishedXml=await publishedMap.text();
 if(!/<urlset\b/i.test(publishedXml))throw Error('Invalid published case sitemap');
 const publishedUrls=[...publishedXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).href);
 if(publishedUrls.some(url=>!/^https:\/\/jeongukdaeri\.kr\/reviews\/verified\/[a-f0-9]{16}\/$/.test(url))||
    new Set(publishedUrls).size!==publishedUrls.length)
  throw Error('Noncanonical or duplicated published case URLs');
 console.log('Verified '+urls.length+' priority URLs, '+publishedUrls.length+' saved case URLs and IndexNow key at '+base.origin);
 return new Set([...normalizedUrls,...publishedUrls,nightUrl]);
}
// Explicit, bounded manual notifications may also target the existing evidence
// sitemap. Never submit the entire feed or accept a source-only/noindex route.
function manualEvidenceUrls(targets,owners,xml){
 const feed='/sitemap-locality-evidence.xml';
 const selected=targets.filter(route=>owners[route]===feed);
 if(!selected.length)return [];
 if(targets.length>10)throw Error('Only ten intentional IndexNow URLs per request');
 if(!/<urlset\b/i.test(xml))throw Error('Invalid locality evidence sitemap');
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).href);
 if(new Set(urls).size!==urls.length||urls.some(url=>!/^https:\/\/jeongukdaeri\.kr\/(?:daeri|taksong)\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/.test(url)))throw Error('Invalid or duplicate locality evidence sitemap URL');
 return selected.map(route=>{
  const canonical=new URL(route,'https://jeongukdaeri.kr').href;
  if(!urls.includes(canonical))throw Error('Manual evidence URL missing from live sitemap: '+canonical);
  return canonical;
 });
}
// Individually reviewed recovery targets outside the priority/published feeds.
// This explicit map is not a blanket manual sitemap authorization.
const extraManualOwners=Object.freeze({
 '/service/taksong-purpose/':'/sitemap-taksong.xml',
 '/daeri/gangwon/hoengseong-gun/hoengseong-eup/':'/sitemap-verified-regions.xml'
});
function manualReviewedRecoveryUrls(targets,owners,feed,xml){
 if(targets.length>10)throw Error('Only ten intentional IndexNow URLs per request');
 const selected=targets.filter(route=>Object.hasOwn(extraManualOwners,route)&&extraManualOwners[route]===feed);
 for(const route of selected)if(owners[route]!==feed)throw Error('Reviewed manual recovery owner changed: '+route);
 if(!selected.length)return [];
 return reviewedLocalityFeedUrls(selected,owners,feed,xml,selected);
}
// Internationalized paths can appear as Unicode in HTML and percent-encoded in URLs.
function matchesPublishedCanonical(html,url){
 const tags=[...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)].map(x=>x[0]);
 if(tags.length!==1)return false;
 const href=tags[0].match(/\bhref=["']([^"']+)["']/i)?.[1];
 if(!href)return false;
 try{return new URL(href).href===new URL(url).href}catch{return false}
}
async function main(){
 // Dry-run is a read-only sitemap/key health test. It must not require HEAD^:
 // scheduled workflow checkouts and pull request merges may be shallow.
 // Real notifications still demand an explicit changed-file list and fail closed.
 const files=dryRun?[]:filesInRevision();
 const manual=process.env.INDEXNOW_URLS||'';
 console.log('Changed repository files: '+(files.join(', ')||'(none)'));
 const needsPublishedMap=!dryRun&&!manual.trim()&&files.some(file=>
  ['data/priority-regions.json','data/priority-blog-links.json'].includes(file)||
  (/^data\/naver-regional-focus-[^/]+\.json$/.test(file)&&!file.includes('candidates')));
 // Derive exact changed region IDs from source and resolve their canonical
 // URLs from the published service hubs. Do not equate data source filenames
 // with one unrelated fixed set of ten links.
 const locationReferenceBatch=(!dryRun&&!manual.trim())?await locationReferenceBatchForRevision(files):new Map();
 if(files.includes(locationReferenceFile)&&!locationReferenceBatch.size)console.log('Location references changed; use exact bounded recovery batches after checking live content. No blanket submission.');
 const editorialRecovery=(!dryRun&&!manual.trim())?editorialRecoveryForRevision(files):new Map();
 let targets,accepted;
 if(needsPublishedMap){
  for(let attempt=0;attempt<16;attempt++){
   try{accepted=await verify();break}catch(e){
    if(attempt===15)throw e;
    console.log('Cloudtype not yet confirmed ('+(attempt+1)+'/16): '+e.message);
    await pause(10000);
   }
  }
  targets=changedPaths(files,manual,{priorityHrefMap:extendReviewedLocalities(await livePriorityHrefMap(),require('../data/sitemap-url-owners.json')),locationReferenceBatch,editorialRecovery});
 }else targets=changedPaths(files,manual,{locationReferenceBatch,editorialRecovery});
 if(!dryRun&&!targets.length){console.log('No genuinely modified published URLs; skipping repeat IndexNow submission');return}
 if(!accepted){
  for(let attempt=0;attempt<(dryRun?1:16);attempt++){
   try{accepted=await verify();break}catch(e){
    if(dryRun||attempt===15)throw e;
    console.log('Cloudtype not yet confirmed ('+(attempt+1)+'/16): '+e.message);
    await pause(10000);
   }
  }
 }
 if(dryRun){console.log('Dry run: target paths '+targets.join(', ')+'; no IndexNow submission');return}
 if(manual.trim()){
  const owners=require('../data/sitemap-url-owners.json');
  for(const feed of new Set(Object.values(extraManualOwners))){
   if(!targets.some(route=>Object.hasOwn(extraManualOwners,route)&&extraManualOwners[route]===feed))continue;
   const response=await get(feed);
   if(response.status!==200)throw Error('Reviewed manual recovery sitemap HTTP '+response.status);
   for(const url of manualReviewedRecoveryUrls(targets,owners,feed,await response.text()))accepted.add(url);
  }
  if(targets.some(route=>owners[route]==='/sitemap-locality-evidence.xml')){
   const response=await get('/sitemap-locality-evidence.xml');
   if(response.status!==200)throw Error('Locality evidence sitemap HTTP '+response.status);
   for(const url of manualEvidenceUrls(targets,owners,await response.text()))accepted.add(url);
  }
 }
 // The purpose guide already has an explicitly reviewed non-priority owner.
 // Auto-notify it only when its own HTML changed and the live owner agrees.
 if(!manual.trim()&&files.includes('service/taksong-purpose/index.html')&&targets.includes('/service/taksong-purpose/')){
  const feed='/sitemap-taksong.xml',owners=require('../data/sitemap-url-owners.json');
  const response=await get(feed);
  if(response.status!==200)throw Error('Changed service purpose sitemap HTTP '+response.status);
  for(const url of manualReviewedRecoveryUrls(['/service/taksong-purpose/'],owners,feed,await response.text()))accepted.add(url);
 }
 if(!manual.trim()){
  const owners=require('../data/sitemap-url-owners.json');
  const changedSeoRoutes=files.includes('data/seo-pages.json')?changedPaths(['data/seo-pages.json'],''):[];
  const reviewedRoutes=new Set([...reviewedLocalityTargets.map(([,route])=>route),...changedSeoRoutes]);
  for(const feed of ['/sitemap-daeri.xml','/sitemap-taksong.xml','/sitemap-localities-district.xml','/sitemap-localities-city.xml','/sitemap-localities-county.xml','/sitemap-chungnam-port-guides.xml','/sitemap-verified-regions.xml','/sitemap-locality-evidence.xml']){
   if(!targets.some(route=>reviewedRoutes.has(route)&&owners[route]===feed))continue;
   const response=await get(feed);
   if(response.status!==200)throw Error('Reviewed locality sitemap HTTP '+response.status);
   for(const url of reviewedLocalityFeedUrls(targets,owners,feed,await response.text(),changedSeoRoutes))accepted.add(url);
  }
 }
 const activityTargets=manual.trim()?[]:activityReleaseTargets(files);
 const seasonalTargets=manual.trim()?[]:seasonalBookingTargets(files);
 const cardTargets=manual.trim()?[]:cardDaeriTargets(files);
 const dec10Targets=manual.trim()?[]:dec10CompletedTargets(files);
 if(activityTargets.length){
  const owners=require('../data/sitemap-url-owners.json');
  const feed='/sitemap-regional-guides.xml';
  const regional=activityTargets.filter(route=>owners[route]===feed);
  if(activityTargets.some(route=>![feed,'/sitemap-priority.xml'].includes(owners[route])))throw Error('Unexpected activity sitemap owner');
  const response=await get(feed);
  if(response.status!==200)throw Error('Activity sitemap HTTP '+response.status);
  const xml=await response.text();
  if(!/<urlset\b/i.test(xml))throw Error('Invalid activity sitemap');
  const listed=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).href);
  if(new Set(listed).size!==listed.length||listed.some(url=>new URL(url).origin!=='https://jeongukdaeri.kr'))throw Error('Invalid activity sitemap URLs');
  for(const route of regional){
   const url=new URL(route,base).href;
   if(!listed.includes(url))throw Error('Changed activity URL missing from sitemap: '+url);
   accepted.add(url);
  }
 }
 const urls=targets.map(route=>new URL(route,'https://jeongukdaeri.kr').href);
 for(const url of urls){
  if(!accepted.has(url))throw Error('Changed URL not in verified published or curated sitemap: '+url);
  const u=new URL(url);
  const page=await get(u.pathname);
  if(page.status!==200||!/^text\/html/i.test(page.headers.get('content-type')||'')){
   await page.body?.cancel();
   throw Error('Not a published HTTP 200 HTML URL: '+url+' status='+page.status);
  }
  if(/(?:^|[\s,;])noindex(?:$|[\s,;])/i.test(page.headers.get('x-robots-tag')||'')){
   await page.body?.cancel();throw Error('Page is X-Robots-Tag noindex: '+url);
  }
  const html=await page.text();
  for(const [marker,routes] of Object.entries(activityReleaseMarkers))if(activityTargets.includes(u.pathname)&&routes.includes(u.pathname)&&!html.includes('id="'+marker+'"'))throw Error('Updated activity guide not deployed: '+u.pathname);
  if(seasonalTargets.includes(u.pathname))assertSeasonalBookingBody(u.pathname,html);
  if(cardTargets.includes(u.pathname))assertCardDaeriBody(u.pathname,html);
  if(dec10Targets.includes(u.pathname))assertDec10CompletedBody(u.pathname,html);
  if(!manual.trim()&&files.includes('lib/gangneung-booking-intents-20261210.cjs')&&require('../lib/gangneung-booking-intents-20261210.cjs').routes.includes(u.pathname)){
   if(!html.includes('id="gangneung-booking-intents-20261210"')||!html.includes('href="tel:18114294"'))throw Error('Gangneung booking content not deployed: '+u.pathname);
  }
  if(!manual.trim()&&u.pathname==='/daeri/'&&files.includes('lib/service-keyword-entry.js')&&files.includes('data/seo-pages.json'))assertNationalDaeriBookingBody(html);
  if(locationReferenceBatch.has(u.pathname))assertLocationReferenceBody(u.pathname,html,locationReferenceBatch.get(u.pathname));
  if(!manual.trim())assertReviewedLocalityBody(u.pathname,html,file=>{
   const revision=process.env.INDEXNOW_DEPLOY_SHA;
   return revision?JSON.parse(execFileSync('git',['show',revision+':'+file],{cwd:root,encoding:'utf8',timeout:10000})):require(path.join(root,file));
  });
  if(!matchesPublishedCanonical(html,url)||
    /<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*\bnoindex\b/i.test(html))
   throw Error('Published page canonical or robots mismatch: '+url);
 }
 const batches=batchUrls(urls,10);
 for(let i=0;i<batches.length;i++){
  const batch=batches[i];
  const request=notificationRequest(batch);
  let response=await fetch(request.url,request.options);
  let message=(await response.text()).slice(0,300);
  console.log('Naver IndexNow response HTTP '+response.status+'; batch '+(i+1)+'/'+batches.length+' submitted '+batch.length+' changed URLs: '+batch.join(' ')+(message?' ; '+message:''));
  // A definitive rejection is not a successful submission. Only in this case
  // use the documented shared IndexNow endpoint once, after the same live checks.
  // Never retry a successful, pending, rate-limited or ambiguous request.
  if(response.status===403){
   const fallback=notificationRequest(batch,'global');
   response=await fetch(fallback.url,fallback.options);
   message=(await response.text()).slice(0,300);
   console.log('Global IndexNow response HTTP '+response.status+'; previously rejected batch '+(i+1)+'/'+batches.length+'; '+batch.length+' changed URLs: '+batch.join(' ')+(message?' ; '+message:''));
  }
  if(![200,202].includes(response.status))throw Error('IndexNow refused batch '+(i+1)+' of '+batches.length);
  if(i+1<batches.length)await pause(1500);
 }
 console.log('Submission acknowledgement only; '+urls.length+' URLs sent in '+batches.length+' batches. Real crawler requests, URL indexing and ranking are unconfirmed.');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={matchesPublishedCanonical,dec10CompletedTargets,assertDec10CompletedBody,cardDaeriTargets,assertCardDaeriBody,assertNationalDaeriBookingBody,seasonalBookingTargets,assertSeasonalBookingBody,activityReleaseTargets,editorialRecoveryTargets,locationReferenceTargets,assertLocationReferenceBody,priorityPaths,blogHashtagPaths,changedPaths,filesInRevision,verify,batchUrls,notificationRequest,manualEvidenceUrls,manualReviewedRecoveryUrls,reviewedLocalityTargets,extendReviewedLocalities,reviewedLocalityFeedUrls,assertReviewedLocalityBody,sitemapWindow:{focusCount,sparseVillageAllowance,minimumCount,maximumCount,requiredPaths}};
