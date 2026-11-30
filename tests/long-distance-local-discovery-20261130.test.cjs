'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const groups=[
  {
    "label": "부산·울산·경남",
    "links": [
      [
        "해운대",
        "busan/haeundae-gu"
      ],
      [
        "기장",
        "busan/gijang-gun"
      ],
      [
        "울산 남구",
        "ulsan/nam-gu"
      ],
      [
        "창원",
        "gyeongnam/changwon-si"
      ],
      [
        "진주",
        "gyeongnam/jinju-si"
      ]
    ]
  },
  {
    "label": "대구·경북·강원",
    "links": [
      [
        "대구 수성구",
        "daegu/suseong-gu"
      ],
      [
        "김천 혁신도시",
        "gyeongbuk/gimcheon-si"
      ],
      [
        "원주 혁신도시",
        "gangwon/wonju-si"
      ]
    ]
  },
  {
    "label": "수도권·충청",
    "links": [
      [
        "송도·연수구",
        "incheon/yeonsu-gu"
      ],
      [
        "성남·판교",
        "gyeonggi/seongnam-si"
      ],
      [
        "청주",
        "chungbuk/cheongju-si"
      ],
      [
        "천안",
        "chungnam/cheonan-si"
      ]
    ]
  },
  {
    "label": "광주·전라",
    "links": [
      [
        "광주 서구·상무지구",
        "gwangju/seo-gu"
      ],
      [
        "나주 혁신도시",
        "jeonnam/naju-si"
      ],
      [
        "익산",
        "jeonbuk/iksan-si"
      ]
    ]
  }
];
test('both long-distance services link directly to 15 existing sitemap-owned local guides each',()=>{
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 for(const kind of ['daeri','taksong']){
  const html=read('service/long-distance-'+kind+'/index.html');
  const block=html.match(/<div id="long-distance-local-departures-20261130">[^]*?<\/div>/g);
  assert.equal(block?.length,1);
  assert.equal((html.match(/<meta name="robots" content="index,follow,max-image-preview:large">/g)||[]).length,1);
  assert.equal((html.match(/<meta name="robots"/g)||[]).length,1);
  let count=0;
  for(const group of groups)for(const [label,slug] of group.links){
   const url='/'+kind+'/'+slug+'/';
   assert.ok(owners[url],url);
   assert.ok(block[0].includes('href="'+url+'">'+label+' 장거리'+(kind==='daeri'?'대리운전':'자동차탁송')+' 안내</a>'),url);
   count++;
  }
  assert.equal(count,15);
  assert.equal((block[0].match(/href="/g)||[]).length,15);
  assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr/service/long-distance-'+kind+'/"'));
 }
});
