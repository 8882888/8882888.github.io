'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const groups={
  "busan": [
    [
      "해운대·센텀",
      "busan/haeundae-gu"
    ],
    [
      "서면·부산진구",
      "busan/busanjin-gu"
    ]
  ],
  "daegu": [
    [
      "수성구·범어동",
      "daegu/suseong-gu"
    ]
  ],
  "incheon": [
    [
      "연수구·송도",
      "incheon/yeonsu-gu"
    ]
  ],
  "gwangju": [
    [
      "광주 서구·상무지구",
      "gwangju/seo-gu"
    ]
  ],
  "daejeon": [
    [
      "유성구",
      "daejeon/yuseong-gu"
    ]
  ],
  "ulsan": [
    [
      "울산 남구·삼산",
      "ulsan/nam-gu"
    ]
  ],
  "gyeonggi": [
    [
      "성남·판교",
      "gyeonggi/seongnam-si"
    ]
  ],
  "gangwon": [
    [
      "강릉 행사·숙박시설",
      "gangwon/gangreung-si"
    ],
    [
      "원주 혁신도시",
      "gangwon/wonju-si"
    ],
    [
      "춘천 출장",
      "gangwon/chuncheon-si"
    ]
  ],
  "chungbuk": [
    [
      "청주·오송",
      "chungbuk/cheongju-si"
    ]
  ],
  "chungnam": [
    [
      "천안",
      "chungnam/cheonan-si"
    ]
  ],
  "jeonbuk": [
    [
      "익산·부송동",
      "jeonbuk/iksan-si"
    ]
  ],
  "jeonnam": [
    [
      "나주 혁신도시",
      "jeonnam/naju-si"
    ],
    [
      "여수",
      "jeonnam/yeosu-si"
    ]
  ],
  "gyeongbuk": [
    [
      "김천 혁신도시",
      "gyeongbuk/gimcheon-si"
    ]
  ],
  "gyeongnam": [
    [
      "진주 혁신도시",
      "gyeongnam/jinju-si"
    ]
  ],
  "jeju": [
    [
      "서귀포·중문",
      "jeju/seogwipo-si"
    ]
  ]
};
test('corporate local discovery links remain canonical and uniquely owned in the source sitemap registry',()=>{
 const html=read('service/corporate/index.html');
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 let count=0;
 for(const [region,links] of Object.entries(groups)){
  const article=html.match(new RegExp('<article id="corporate-area-'+region+'"[^]*?</article>'))?.[0];
  assert.ok(article,region);
  const block=article.match(/<p class="corporate-local-reservation-links">[^]*?<\/p>/g);
  assert.equal(block?.length,1,region);
  for(const [label,slug] of links){
   const url='/daeri/'+slug+'/';
   assert.ok(owners[url],url);
   assert.ok(block[0].includes('href="'+url+'">'+label+' 대리운전 예약·요금 안내</a>'),url);
   count++;
  }
 }
 assert.equal(count,19);
 assert.equal((html.match(/rel="canonical" href="https:\/\/jeongukdaeri\.kr\/service\/corporate\//g)||[]).length,1);
 assert.ok(html.includes('영수증이 필요한 건은 운행 전 결제수단과 발급·전달 방법'));
});
