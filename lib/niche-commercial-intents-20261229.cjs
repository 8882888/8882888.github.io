'use strict';
// Exact commercial/service search intents. These are not partnerships, completed rides or new locality pages.
const groups=[
  {"target":"/service/corporate/","kind":"daeri","bases":["산업단지회식","공장회식","산단회식","산업단지","국가산업단지","공업단지","법인카드","법인카드결제","기업회식","직원회식","반월산업단지","시화산업단지","남동산업단지","포승산업단지","양촌산업단지","학운산업단지","향남산업단지"]},
  {
    "target": "/places/병원/",
    "kind": "daeri",
    "bases": [
      "병원",
      "대학병원",
      "종합병원",
      "병원주차장",
      "병원귀가",
      "병원퇴원",
      "퇴원",
      "통원진료후",
      "검진후",
      "건강검진후",
      "병원장거리",
      "병원야간",
      "병원심야",
      "병원새벽",
      "병원보호자",
      "병원직원퇴근",
      "퇴원후",
      "병원퇴원후",
      "병원검진후",
      "병원진료후",
      "병원장거리귀가",
      "이왕병원",
      "주안이왕병원"
    ]
  },
  {
    "target": "/places/병원/",
    "kind": "taksong",
    "bases": [
      "병원",
      "대학병원",
      "종합병원",
      "병원주차장",
      "병원차량회수",
      "퇴원차량",
      "퇴원후차량",
      "병원주차차량",
      "병원차량인계"
    ]
  },
  {
    "target": "/business/#industrial-logistics",
    "kind": "taksong",
    "bases": [
      "산업단지",
      "국가산업단지",
      "공업단지",
      "공장",
      "특장공장",
      "특장차제작업체",
      "물류센터",
      "복합물류센터",
      "물류단지",
      "차량출고센터",
      "차량보관소",
      "산업단지화물차",
      "물류센터화물차",
      "공장화물차",
      "특장차출고",
      "특장업체",
      "특장차제작공장",
      "자동차부품공장",
      "완성차출고센터",
      "물류센터차량회송",
      "반월산업단지",
      "시화산업단지",
      "남동산업단지",
      "포승산업단지",
      "양촌산업단지",
      "학운산업단지",
      "향남산업단지"
    ]
  },
  {
    "target": "/business/export-port/",
    "kind": "taksong",
    "bases": [
      "수출단지",
      "중고차수출단지",
      "수출업체",
      "중고차수출업체",
      "수출차량",
      "송도수출단지",
      "송도중고차수출단지",
      "인천수출단지",
      "인천중고차수출단지",
      "평택항수출차량",
      "수출단지입고",
      "수출차량반입",
      "수출단지다대수",
      "수출업체정기",
      "수출차량보관장",
      "수출단지반입",
      "수출용중고차",
      "수출업체매입차량"
    ]
  },
  {
    "target": "/business/used-car/",
    "kind": "taksong",
    "bases": [
      "중고차매매단지",
      "자동차매매단지",
      "매매단지",
      "중고차매매상사",
      "중고차딜러",
      "가좌엠파크",
      "엠파크",
      "도이치오토월드",
      "엠월드",
      "중고화물차매매단지",
      "중고차매입차량",
      "중고차딜러정기",
      "중고화물차매매상사",
      "매매단지출고",
      "매매상사정기"
    ]
  },
  {
    "target": "/business/auction/",
    "kind": "taksong",
    "bases": [
      "자동차경매장",
      "중고차경매장",
      "경매장",
      "경매장출고",
      "경매장입고",
      "낙찰차량",
      "자동차공매장",
      "경매장다대수"
    ]
  },
  {
    "target": "/service/heavy-truck-taksong/",
    "kind": "taksong",
    "bases": [
      "화물차",
      "특장차",
      "법인화물차",
      "화물차정기",
      "특장차정기"
    ]
  }
];
const focus=Object.freeze([
  "병원대리운전",
  "대학병원대리운전",
  "종합병원대리운전",
  "병원퇴원대리운전",
  "병원장거리대리운전",
  "건강검진후대리운전",
  "병원주차장탁송",
  "병원차량회수탁송",
  "산업단지화물차탁송",
  "물류센터화물차탁송",
  "특장차출고탁송",
  "산업단지탁송",
  "송도수출단지탁송",
  "인천수출단지탁송",
  "수출업체정기탁송",
  "수출단지탁송세금계산서",
  "중고차매매단지탁송",
  "가좌엠파크탁송",
  "중고화물차매매단지탁송",
  "중고차딜러정기탁송",
  "매매단지탁송세금계산서",
  "경매장출고탁송",
  "낙찰차량탁송",
  "경매장탁송세금계산서"
]);
const normalize=q=>String(q||'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const targets=new Map();
for(const {target,kind,bases} of groups){
 const services=kind==='daeri'?['대리운전','대리']:['탁송','자동차탁송','차량탁송'];
 const suffixes=kind==='daeri'?['','예약','요금','비용','전화','전화번호','금액']:['','예약','비용','견적','세금계산서','전자세금계산서','법인거래','정기거래','전화번호','금액','요금'];
 for(const base of bases){
  for(const service of services)for(const suffix of suffixes){const q=base+service+suffix;if(targets.has(q)&&targets.get(q)!==target)throw Error('Ambiguous niche query: '+q);targets.set(q,target);}
  if(kind==='daeri')for(const suffix of ['대리비','대리비조회']){const q=base+suffix;if(targets.has(q)&&targets.get(q)!==target)throw Error('Ambiguous niche query: '+q);targets.set(q,target);}
 }
}
// Verified editorial pages, not new doorway URLs or invented locality matches.
const editorialPlaces={
 '장흥유원지':'jangheung-valley','양주장흥유원지':'jangheung-valley','일영유원지':'ilyeong-valley',
 '산정호수':'sanjeong-lake','백운계곡':'baegun-valley','남한산성':'namhansanseong',
 '가평현리':'gapyeong-hyeonri','가평설악':'gapyeong-seorak','북한산유원지':'bukhansan-valley'
};
const editorialQueries=[];
for(const [base,slug] of Object.entries(editorialPlaces)){
 for(const suffix of ['대리운전전화번호','대리전화번호','대리비','대리비조회','대리운전비용','대리운전요금','대리운전금액']){
  const q=base+suffix;
  const target='/blog/daeri-regions/'+slug+'/';
  if(targets.has(q)&&targets.get(q)!==target)throw Error('Ambiguous editorial query: '+q);
  targets.set(q,target);editorialQueries.push(q);
 }
}
// A small audited list for monitoring, with the wider exact resolver kept available for onsite search.
const queries=Object.freeze([...new Set([...groups.flatMap(({kind,bases})=>bases.flatMap(base=>kind==='daeri'?[base+'대리운전',base+'대리운전예약',base+'대리운전전화번호',base+'대리비']:[base+'탁송',base+'탁송비용',base+'탁송세금계산서',base+'탁송전화번호',base+'탁송금액'])),...editorialQueries,...focus])]);
function resolve(q){return targets.get(normalize(q).replace(/^전국/,''))||null;}
module.exports={resolve,queries,focus};
