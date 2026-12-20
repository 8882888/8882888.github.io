'use strict';
// Search visibility audit only: no clicks, index submissions, or generated pages.
const fs = require('node:fs');
const path = require('node:path');
const {inspect, QUERIES, FOCUS_150, COMPARISONS, TARGET_LANDINGS} = require('./naver-web-monitor');
const ROOT = path.resolve(__dirname, '..');
const SUFFIXES = ['대리운전','탁송','자동차탁송','24시대리운전','24시탁송','카드대리운전','화물차탁송'];
const PRIORITY = ['강원랜드대리운전','전국대리운전','전국자동차탁송','전국화물차탁송','카드대리운전','24시대리운전','자동차탁송 비용 조회','화물차탁송비용'];
const EXTRA = ['법인카드대리운전','법인대리운전','야간대리운전','새벽대리운전','장거리대리운전','대리운전요금','대리비조회','차량 탁송 비용 조회','자동차탁송비용','장거리탁송','화물차탁송요금','화물차대리운전','장거리화물차탁송','법인화물차탁송','화물차탁송 세금계산서','특수차탁송','대형차탁송','탱크로리탁송','암롯탁송','25톤암롤탁송','25톤카고탁송','25톤탱크로리탁송','5톤탁송','5톤무진동탁송','무진동화물차탁송','군포복합물류센터탁송','군포복합물류센터 5톤탁송','캠핑카탁송','트레일러탁송','자동차검사대행','구조변경검사대행','강원랜드새벽대리운전','정선카지노대리운전','사북대리운전','고한대리운전','하이원대리운전','설악산탁송','지리산탁송','덕유산탁송','낙동강자전거길종주','섬진강자전거길종주','섬진강자전거길 완벽정리','국토종주자전거길 완벽정리','동해안자전거길종주탁송완벽정리','인천공항탁송','수출차량탁송','경매장탁송','폐차장탁송','서비스센터탁송','골프장대리운전','일일기사','프리미엄대리운전','렌터카탁송','사고대차탁송'];
const COMPETITORS = [...new Set([...COMPARISONS,'kdaeri.co.kr','66mobility.kr','carbd.co.kr','gooddelivery.co.kr'])];
const unique = a => [...new Set(a.map(q=>String(q).trim()).filter(Boolean))];
function inventory(root=ROOT) {
  const dir=path.join(root,'data/legal-regions');
  const regions=unique(fs.readdirSync(dir).filter(f=>/^\d\d\.json$/.test(f)).sort().flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')).full_names));
  const byLast=new Map();
  for(const region of regions){const last=region.split(' ').at(-1);byLast.set(last,(byLast.get(last)||0)+1);}
  const names=unique(regions.flatMap(r=>{const last=r.split(' ').at(-1);return byLast.get(last)===1?[r,last]:[r];}));
  const truck=fs.readFileSync(path.join(root,'service/heavy-truck-taksong/index.html'),'utf8');
  const types=unique([...truck.matchAll(/<option value="\d+">([^<]+탁송)<\/option>/g)].map(m=>m[1]));
  const tons=unique([...truck.matchAll(/(\d+(?:\.\d+)?톤)화물차탁송/g)].map(m=>m[1]));
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/keywords/catalog.json'),'utf8'));
  const destinationTerms=(catalog.items||[]).filter(x=>x.state==='linked' && x.term).flatMap(x=>/자전거|종주|산행|설악산|지리산|덕유산/.test(x.term)?[x.term+'탁송']:[x.term+'대리운전',x.term+'탁송']);
  const structuredKeywords=[];
  for(const f of fs.readdirSync(path.join(root,'data')).filter(f=>/^naver-regional-focus-.*\.json$/.test(f)||/^(seo-keywords|blog-priority-regional-keywords|blog-regional-keywords|blog-regional-work-100|cycling-search-keywords-20261106|service-center-keywords-20261117)\.json$/.test(f))){
    const data=JSON.parse(fs.readFileSync(path.join(root,'data',f),'utf8'));
    const collect=(x)=>{if(!x||typeof x!=='object')return;for(const [k,v] of Object.entries(x)){if(k==='keyword'&&typeof v==='string')structuredKeywords.push(v);else if(k==='keywords'&&Array.isArray(v))structuredKeywords.push(...v.filter(t=>typeof t==='string'));if(typeof v==='object')collect(v);}};
    collect(data);
    if(f==='cycling-search-keywords-20261106.json')for(const group of Object.values(data.groups||{}))if(Array.isArray(group))structuredKeywords.push(...group.filter(t=>typeof t==='string'));
  }
  const curated=unique([...structuredKeywords,...QUERIES,...FOCUS_150,...Object.keys(TARGET_LANDINGS),...PRIORITY,...EXTRA,...types,...tons.flatMap(t=>[t+'탁송',t+'화물차탁송']),...destinationTerms]);
  const exclude=new Set(curated);
  const regional=unique(names.flatMap(n=>SUFFIXES.map(s=>n+s))).filter(q=>!exclude.has(q));
  return {regions, curated, regional, types, tons};
}
function rotation(items, slot, count) {
  if(!items.length)return [];
  return Array.from({length:Math.min(count,items.length)},(_,i)=>items[((slot*count+i)%items.length+items.length)%items.length]);
}
function plan(inv, now=new Date()) {
  const slot=Math.floor(now.getTime()/3600000);
  const curated=inv.curated.filter(q=>!PRIORITY.includes(q));
  return {slot,queries:unique([...PRIORITY,...rotation(curated,slot,24),...rotation(inv.regional,slot,60)]),
    coverage:{regions:inv.regions.length,curated:inv.curated.length,regional:inv.regional.length,truckTypes:inv.types.length,truckTonnages:inv.tons.length,
      curatedCycleHours:Math.ceil(curated.length/24),regionalCycleHours:Math.ceil(inv.regional.length/60)}};
}
async function main(){
  const selected=plan(inventory());
  const report={...selected,checkedAt:new Date().toISOString(),source:'Naver web-document API top 100, not integrated search or URL indexing',results:[]};
  const id=process.env.NAVER_SEARCH_CLIENT_ID, secret=process.env.NAVER_SEARCH_CLIENT_SECRET;
  const save=()=>fs.writeFileSync('naver-all-keyword-result.json',JSON.stringify(report,null,2)+'\n');
  if(!id||!secret){report.error='Missing Naver Search API credentials';save();throw Error(report.error);}
  let failures=0;
  for(const query of selected.queries){
    try{
      const endpoint=new URL('https://naverapihub.apigw.ntruss.com/search/v1/webkr');
      endpoint.search=new URLSearchParams({query,display:'100',start:'1'}).toString();
      const res=await fetch(endpoint,{headers:{'X-NCP-APIGW-API-KEY-ID':id,'X-NCP-APIGW-API-KEY':secret},signal:AbortSignal.timeout(12000)});
      if(!res.ok)throw Error('HTTP '+res.status);
      const data=await res.json();if(!Array.isArray(data.items))throw Error('Invalid response');
      report.results.push({query,inspected:data.items.length,matches:inspect(data.items),comparisons:Object.fromEntries(COMPETITORS.map(d=>[d,inspect(data.items,d)])),targetPath:TARGET_LANDINGS[query]||null});
    }catch(e){failures++;report.results.push({query,error:e.message});if(/HTTP (401|403|429)/.test(e.message)||failures>=5)break;}
  }
  report.unattempted=selected.queries.length-report.results.length;
  report.checked=report.results.filter(r=>!r.error).length;
  report.siteObserved=report.results.filter(r=>r.matches?.length).length;
  report.failed=failures;save();
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'# 전국 전체 키워드 순환 검색 점검\n\n'+Object.entries(report.coverage).map(([k,v])=>'- '+k+': '+v).join('\n')+'\n\n- 정상 조회: '+report.checked+'\n- 사이트 발견: '+report.siteObserved+'\n- 실패: '+failures+'\n- 미시도: '+report.unattempted+'\n\n웹문서 API 결과이며 통합검색 순위나 색인 확정이 아닙니다. 순환 기간은 모든 예약 실행이 정상 수행될 때의 이론값입니다.\n');
  if(failures||report.unattempted)throw Error('Partial search monitoring; inspect artifact');
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={inventory,plan,rotation,PRIORITY,SUFFIXES};
