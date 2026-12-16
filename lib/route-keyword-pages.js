'use strict';
module.exports=({regions,esc,layout,servicePath,label,host,historicalRides=[]})=>{
 const byId=new Map(regions.map(r=>[r.slug,r]));
 const daegu=regions.find(r=>r.full_name==='대구광역시');
 const provinces=regions.filter(r=>r.level==='시도');
 const nationalHubNames=['서울특별시','부산광역시','대구광역시','인천광역시','대전광역시','광주광역시'];
 const nationalHubs=nationalHubNames.map(n=>regions.find(r=>r.full_name===n)).filter(Boolean);
 const airport={name:'김해공항',full_name:'부산광역시 강서구 공항진입로 108 (김해국제공항)',slug:'airport-gimhae',level:'공항',address:'부산광역시 강서구 공항진입로 108',kind:'airport'};
 byId.set(airport.slug,airport);
 const originAliases=new Set(['김해공항','김해국제공항','부산김해공항','부산김해국제공항']);
 const resolveOrigin=name=>originAliases.has(String(name||'').replace(/\s+/g,''))?airport:null;
 const safeLink=(r,k)=>servicePath(r.kind==='airport'?regions.find(x=>x.full_name==='부산광역시 강서구'):r,k);
 const formatPlace=r=>r.kind==='airport'?'김해공항':label(r);
 const sitemapCache=new Map();
 const reviewed=require('./verified-route-index')({regions,historicalRides});
 const path=(a,b,k)=>'/routes/'+k+'/'+a.slug+'/'+b.slug+'/';
 const title=(a,b,k)=>(a.level==='군'?a.name:formatPlace(a))+'에서 '+(b.level==='군'?b.name:formatPlace(b))+' '+(k==='daeri'?'대리운전':'탁송');
 const eligible=(a,b)=>a&&b&&a.slug!==b.slug;
 const links=(a,k)=>'<section><h2>'+esc(formatPlace(a))+' 출발 전국 주요 구간</h2><ul>'+[...new Map([...provinces.filter(b=>eligible(a,b)&&indexableRoute(a,b,k)),...regions.filter(b=>eligible(a,b)&&['시','군','구'].includes(b.level)&&priorityIndexablePaths.has(path(a,b,k)))].map(b=>[b.slug,b])).values()].map(b=>'<li><a href="'+path(a,b,k)+'">'+esc(title(a,b,k))+'</a></li>').join('')+'</ul><p><a href="/routes/'+k+'/'+a.slug+'/">전국 시·군·구·읍·면·동·리 도착지 전체 조회</a> · <a href="/routes/reviewed/">실제 완료 운행구간·요금 후기</a></p>'+(a.full_name==='부산광역시'||a.full_name==='부산광역시 강서구'?'<p><a href="/routes/gimhae-airport/">김해국제공항 출발·도착 대리운전·자동차탁송 구간</a></p>':'')+'</section>';
 function directory(a,k,page){
  const targets=regions.filter(b=>eligible(a,b)),total=Math.ceil(targets.length/100);
  if(!Number.isInteger(page)||page<1||page>total)return null;
  const base='/routes/'+k+'/'+a.slug+'/',url=base+(page===1?'':'?page='+page);
  const nav='<p>'+page+' / '+total+' 페이지 '+(page>1?'<a href="'+base+(page===2?'':'?page='+(page-1))+'">이전</a> ':'')+(page<total?'<a href="'+base+'?page='+(page+1)+'">다음</a>':'')+'</p>';
  const html=layout(label(a)+'에서 전국 '+(k==='daeri'?'대리운전':'탁송')+' 구간 '+page+'페이지',a.full_name+' 출발 전국 도착지별 요금조회와 예약 안내.',nav+'<ul>'+targets.slice((page-1)*100,page*100).map(b=>'<li><a href="'+path(a,b,k)+'">'+esc(title(a,b,k))+'</a> · '+esc(b.full_name)+'</li>').join('')+'</ul>'+nav,'https://'+host+url);
  // A nationwide directory is useful for customers but could expose hundreds of millions of similar URLs to crawlers.
  // Restrict crawling to the selected canonical route URLs advertised through the route sitemaps.
  return html.replace('content="index,follow,max-image-preview:large"','content="noindex,nofollow"');
 }
 // Distinct, factual planning guidance for selected high-intent corridors.
 // These are NOT invented trips, quotes, or promised driver dispatches.
 const priorityAdvice=new Map([
  ['부산광역시|인천광역시|taksong',[
   '부산에서 인천 탁송: 인수 지역에 따라 준비할 내용',
   '부산 내 인수지 주소를 구·동과 건물명까지 확인해야 기사 접근과 실제 이동 거리를 판단할 수 있습니다. 항만·산업단지·상가 주차장은 출입 방식과 인수 담당자가 다를 수 있으므로 출입 가능 시간도 함께 알려주세요.',
   '인천 도착지는 송도·서구·공항 주변 등 실제 주소에 따라 인계 장소와 복귀 교통편을 다시 확인합니다. 출발일, 차량 종류, 연료 상태와 유료도로 비용 부담 주체를 상담 전에 정하는 것이 좋습니다.'
  ]],
  ['서울특별시|부산광역시|taksong',[
   '서울에서 부산 탁송: 장거리 인계 준비',
   '서울 출발 장소가 지하주차장이라면 층·동·출차 방법과 차량 키 수령자를 알려주세요. 장거리 이동이므로 출발 시각보다 먼저 차량 인수 가능 시간대와 도착지 인계 가능 시간대를 정하는 것이 도움이 됩니다.',
   '부산의 최종 도착 주소와 담당자 연락 방식, 주유·통행료·대기 비용 포함 여부를 확정 상담에서 확인하세요. 기사 복귀 여건에 따라 견적과 배차 가능 여부가 달라질 수 있습니다.'
  ]],
  ['부산광역시 기장군|대구광역시|taksong',[
   '기장군에서 대구 탁송: 읍별 인수 위치와 기사 접근',
   '기장읍·정관읍·일광읍처럼 기장군 안에서도 인수 위치가 다릅니다. 주차장 진입로와 담당자, 차량이 운행 가능한 상태인지 확인해 주시면 실제 출발지를 기준으로 상담할 수 있습니다.',
   '대구광역시 도착 구·동 및 주차장 인계 장소를 구체적으로 정해 주세요. 대구 시내 진입 시각과 기사 복귀 이동 조건에 따라 최종 배차 조건이 달라지므로 단순 직선거리만으로 요금을 확정하지 않습니다.'
  ]],
  ['김해공항|인천광역시|taksong',[
   '김해공항에서 인천 탁송: 공항 차량 인수 안내',
   '김해국제공항의 국내선·국제선 구역과 실제 주차장, 주차 위치 및 차량 열쇠 인계 방법을 확인해 주세요. 터미널 명칭만으로는 차량을 인수할 위치가 특정되지 않을 수 있습니다.',
   '인천 도착지의 구체적인 주소와 차량을 받을 담당자를 정하고, 주차비·통행료와 차량 인수 시각을 상담에서 확인하세요. 공항 탁송은 공항 출입 절차와 기사 접근 가능 여부부터 검토해야 합니다.'
  ]]
 ]);
 // Explicit search landing boundary: verified completed routes and individually
 // authored corridor guidance only. Arbitrary legal region cross-products remain
 // available to customers for fare lookup, but are not search landing pages.
 for(const [key,...advice] of [["대구광역시|부산광역시|taksong","대구에서 부산 탁송: 차량 인수와 도착 주차장","대구에서 차량을 맡길 때 실제 구·동과 차량 보관 장소, 운행 가능 상태를 확인하세요. 매매단지나 서비스센터에서 출고하는 경우 출고 담당자와 열쇠 수령 가능 시각을 먼저 맞춥니다.","부산 도착지는 해운대·강서 등 실제 주소와 인계 가능 시간대를 알려주세요. 인수·인계 시각과 기사 복귀 조건에 따라 최종 견적이 달라집니다."],["부산광역시|대구광역시|taksong","부산에서 대구 탁송: 출차 및 인계 시간 확인","부산의 항만 주변이나 지하주차장 등에서 차량을 인수하는 경우 출입 승인과 주차 위치를 확인합니다. 차량이 보관된 실제 주소를 기준으로 출발 조건을 협의하세요.","대구 도착지의 수령 담당자와 주차 가능 장소를 정하고 차량 상태와 연료, 통행료 부담 조건을 확인합니다. 반대 방향의 운행요금과 동일하다고 단정하지 않습니다."],["대구광역시|부산광역시|daeri","대구에서 부산 대리운전: 고객 동승 장거리 예약","대구에서 업무나 모임을 마치고 고객 차량으로 부산까지 이동할 때 출발 예정 시각과 실제 승차 장소, 탑승 인원 및 경유 여부를 알려주세요.","부산의 최종 하차 장소가 숙소인지 자택인지, 중간 대기가 필요한지 확인합니다. 늦은 시간에는 기사 복귀 조건을 별도로 협의하며 차량만 보내는 탁송과 구분합니다."],["부산광역시|대구광역시|daeri","부산에서 대구 대리운전: 심야 출발과 하차 장소","부산에서 회식·모임 종료 후 대구로 이동할 경우 차량 주차장과 고객이 만날 장소가 같은지 확인하세요. 자정이 지난 예약은 실제 출발 날짜까지 알려주세요.","대구 도착 구·동과 중간 경유지, 동승 인원에 따라 예약 조건이 달라집니다. 대리운전은 고객 동승을 전제로 하며 차량만 이동하는 요청은 탁송으로 상담합니다."],["서울특별시 강서구|부산광역시|taksong","서울 강서구에서 부산 탁송: 강서 지역 출발 확인","서울 강서구의 마곡·화곡 등에서 차량을 맡기는 경우 실제 주차 건물과 차량 출입 방법을 확인합니다. 부산 강서구와 혼동하지 않도록 출발지 시·구를 명시하세요.","부산 도착 주소 및 인계 담당자의 수령 가능 시간과 장거리 운행 조건을 협의합니다. 공항 주변 차량이라면 별도의 주차비와 출차 가능 여부도 확인합니다."],["부산광역시|서울특별시 강서구|taksong","부산에서 서울 강서구 탁송: 수도권 인계 일정","부산에서 차량을 인수하는 실제 구·동과 인수 가능 시각, 차종을 알려주세요. 서울 강서구로 보내는 차량인지 부산 강서구 내부 이동인지 먼저 구분합니다.","마곡 업무시설이나 화곡 주거지 등 서울 강서구의 실제 주차 위치와 수령 일정을 확인합니다. 장거리 운행 후 기사 복귀 여건과 통행료 포함 여부도 상담에서 확인합니다."],["서울특별시 강서구|부산광역시|daeri","서울 강서구에서 부산 대리운전: 장거리 고객 동승","서울 강서구에서 고객 차량으로 부산까지 이동할 때 실제 출발 주소와 탑승 인원, 경유·대기 일정을 알려주세요. 같은 강서구 명칭이라도 부산 강서구 출발과 구분합니다.","부산 내 하차 장소와 도착 희망 시각을 확인하고 장거리 이동 및 기사 복귀 조건을 협의합니다. 예정 시각만으로 즉시 배차를 보장하지 않습니다."],["부산광역시|서울특별시 강서구|daeri","부산에서 서울 강서구 대리운전: 도착지와 출발 시각","부산에서 서울 강서구로 귀가하거나 업무 일정 후 이동할 경우 실제 승차 위치와 희망 출발 시간을 확인합니다. 차량만 보내는 예약과 고객 동승 대리운전은 구분합니다.","서울 강서구의 최종 하차 주소와 중간 경유 여부, 목적지 도착 희망 시간을 알려주세요. 야간 장거리 운행의 배차 및 복귀 조건은 상담 후 확정합니다."]])priorityAdvice.set(key,advice);
 const priorityIndexablePaths=new Set();
 for(const key of priorityAdvice.keys()){
  const [fromName,toName,k]=key.split('|');
  const a=fromName==='김해공항'?airport:regions.find(r=>r.full_name===fromName);
  const b=regions.find(r=>r.full_name===toName);
  if(a&&b&&eligible(a,b))priorityIndexablePaths.add(path(a,b,k));
 }
 const indexablePaths=new Set([...reviewed.entries.map(reviewed.routePath),...priorityIndexablePaths]);
 const indexableRoute=(a,b,k)=>indexablePaths.has(path(a,b,k));
 function page(a,b,k){
  const service=k==='daeri'?'대리운전':'자동차탁송',t=title(a,b,k);
  const compactTerm=(formatPlace(a)+formatPlace(b)+(k==='daeri'?'대리운전':'탁송')).replace(/\s+/g,'');
  const adjacentTerm=(formatPlace(a)+formatPlace(b)+(k==='daeri'?'대리':'자동차탁송')).replace(/\s+/g,'');
  const shortRoute=formatPlace(a)+' → '+formatPlace(b);
  const fromLocation=a.address||a.full_name,toLocation=b.address||b.full_name;
  const fare='/fare/?'+new URLSearchParams({from:fromLocation,to:toLocation,service:k,auto:'1'});
  const detail=r=>r.kind==='airport'?'김해국제공항은 부산 강서구에 있습니다. 국내선·국제선 구분, 주차장, 만나는 장소, 공항 차량 동선을 미리 확인합니다.':['읍','면','리'].includes(r.level)?'읍·면·리의 정확한 주소, 주차 위치와 기사 접근·복귀 교통편을 확인합니다.':'건물명과 주차장 층·구역, 출차 방법을 확인합니다.';
  const evidence=reviewed.forRoute(a,b,k);
  const adviceKey=(a.kind==='airport'?'김해공항':a.full_name)+'|'+b.full_name+'|'+k;
  const advice=priorityAdvice.get(adviceKey);
  const adviceSection=advice?'<section><h2>'+esc(advice[0])+'</h2><p>'+esc(advice[1])+'</p><p>'+esc(advice[2])+'</p><p><a href="/routes/reviewed/">실제 완료 운행 자료와 구분해서 확인하기</a> · <a href="'+esc(fare)+'">해당 출발·도착 주소로 예상요금 확인하기</a></p></section>':'';
  const reviewedSection=evidence?'<section><h2>'+esc(shortRoute)+' 실제 운행완료 후기</h2><p>다음은 완료된 운행내역에서 출발 지역과 도착 지역의 방향이 확인된 '+service+' 사례입니다. 당시 기록된 배차요금으로, 현재 요금이나 새 예약 확정금액을 뜻하지 않습니다.</p><ul>'+evidence.rides.slice(0,5).map(x=>'<li><a href="/reviews/history/'+x.id+'/">'+esc(x.date+' '+formatPlace(a)+' → '+formatPlace(b)+' '+service+' 완료')+'</a> · 당시 운행요금 <strong>'+esc(x.fare)+'</strong></li>').join('')+'</ul><p>실제 출발·도착 상세주소와 고객정보는 공개하지 않으며, 예약 여부·기사 이동 수단·할증을 기록 없이 추정하지 않습니다.</p></section>':'';
  const desc=shortRoute+' '+service+' '+(evidence?'실제 운행완료 '+evidence.rides.length+'건 후기·당시 요금 및 ':'')+'예상요금·예약 안내. 출발 '+fromLocation+' / 도착 '+toLocation+'. 차종, 시간대, 경유·대기 조건을 확인하세요. 1811-4294.';
  const body='<section><h2>'+esc(t)+' 요금·예약</h2><p>'+esc(desc)+'</p><p>검색 조합: <strong>'+esc(compactTerm)+'</strong>, '+esc(adjacentTerm)+', <strong>'+esc(t)+'</strong>, '+esc(shortRoute+' '+service+' 요금')+'. 출발지와 도착지를 바꾸면 서로 다른 방향 구간입니다.</p><p><a href="'+esc(fare)+'">이 구간 도로거리·예상요금 계산</a> · <a href="tel:18114294">1811-4294 상담</a></p><p>구간별 이용 안내이며 실제 운행 완료 기록은 아닙니다. 정확한 주소와 이용 시각에 따라 요금과 배차 가능 여부가 달라집니다.</p></section>'+reviewedSection+adviceSection+'<section><h2>출발·도착 장소 확인</h2><dl><dt>출발: '+esc(a.full_name)+'</dt><dd>'+detail(a)+' <a href="'+safeLink(a,k)+'">출발 지역 안내</a></dd><dt>도착: '+esc(b.full_name)+'</dt><dd>'+detail(b)+' <a href="'+safeLink(b,k)+'">도착 지역 안내</a></dd></dl></section><section><h2>'+esc(service)+' 예약 준비</h2><p>'+(k==='daeri'?'고객 동승 인원, 차종, 경유지와 대기 시간을 알려주세요. 목적지 도착 후 기사 복귀 여건을 함께 확인합니다.':'차량 운행 가능 상태, 차종, 키 전달 방법과 양쪽 인수·인계 담당자를 확인합니다. 차량 외관·주행거리·연료 상태와 추가 비용 부담을 출발 전에 협의하세요.')+'</p><p>통행료·주차비·경유·대기 비용의 포함 여부와 최종 금액은 상담으로 확인합니다.</p></section><section><h2>반대 방향·다른 서비스</h2><p><a href="'+path(b,a,k)+'">'+esc(title(b,a,k))+'</a> · <a href="'+path(a,b,k==='daeri'?'taksong':'daeri')+'">'+esc(title(a,b,k==='daeri'?'taksong':'daeri'))+'</a></p></section>'+links(a,k);
  const html=layout(t+' 요금·예약',desc,body,'https://'+host+path(a,b,k));
  // A valid route calculator result is not necessarily original searchable
  // content. Preserve the canonical and customer content; suppress only
  // search indexing of unevidenced, unedited permutations.
  return indexableRoute(a,b,k)?html:html.replace('content="index,follow,max-image-preview:large"','content="noindex,nofollow"');
 }
 function sitemap(k){
  if(sitemapCache.has(k))return sitemapCache.get(k);
  const urls=new Set();
  // Never advertise unverified formulaic routes in route XML maps.
  for(const url of indexablePaths)if(url.startsWith('/routes/'+k+'/'))urls.add(url);
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...urls].map(p=>'<url><loc>'+esc('https://'+host+p)+'</loc></url>').join('')+'</urlset>';
  sitemapCache.set(k,xml);
  return xml;
 }
 // Nationwide SEO discovery: every legal district has selected major-city routes in both directions.
 // Additional origin/destination pairs remain available on demand without an unbounded sitemap.
 const homeRegions=provinces.map(home=>[home,regions.filter(r=>r.full_name===home.full_name||r.full_name.startsWith(home.full_name+' '))]);
 function nationwideRoutes(k,number){
  const entry=homeRegions[number-1];if(!entry)return null;
  const [home,locals]=entry,urls=new Set();
  for(const region of locals){
   for(const hub of nationalHubs){
    if(eligible(region,hub))urls.add(path(region,hub,k));
    if(eligible(hub,region))urls.add(path(hub,region,k));
   }
   if(eligible(region,home))urls.add(path(region,home,k));
  }
  if(home.full_name==='부산광역시'){
   for(const dest of provinces){
    urls.add(path(airport,dest,k));
    urls.add(path(dest,airport,k));
   }
   for(const name of ['부산광역시 기장군','부산광역시 강서구','경상남도 김해시']){
    const r=regions.find(x=>x.full_name===name);
    if(r){urls.add(path(airport,r,k));urls.add(path(r,airport,k))}
   }
  }
  // Province-sharded legacy route maps must agree with page-level robots.
  const locs=[...urls].filter(url=>indexablePaths.has(url));
  if(locs.length>=50000)throw Error('Nationwide sitemap exceeds 50,000 URL limit: '+home.full_name+' '+locs.length);
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+locs.map(p=>'<url><loc>'+esc('https://'+host+p)+'</loc></url>').join('')+'</urlset>';
  if(Buffer.byteLength(xml,'utf8')>=10000000)throw Error('Nationwide sitemap exceeds Naver 10 MB limit: '+home.full_name);
  return xml;
 }
 function nationwideSitemap(k,number){
  const key=k+':'+(number||'index');
  if(sitemapCache.has(key))return sitemapCache.get(key);
  const xml=number?nationwideRoutes(k,number):'<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+homeRegions.map((x,i)=>'<sitemap><loc>https://'+host+'/sitemap-nationwide-route-'+k+'-'+String(i+1).padStart(2,'0')+'.xml</loc></sitemap>').join('')+'</sitemapindex>';
  sitemapCache.set(key,xml);
  return xml;
 }
 function reviewedSitemap(){
  const key='reviewed-routes';
  if(sitemapCache.has(key))return sitemapCache.get(key);
  const paths=['/reviews/taksong/','/reviews/verified/','/reviews/ride-record-stories/','/routes/reviewed/',...reviewed.entries.map(e=>reviewed.routePath(e))];
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...new Set(paths)].map(p=>'<url><loc>'+esc('https://'+host+p)+'</loc></url>').join('')+'</urlset>';
  sitemapCache.set(key,xml);
  return xml;
 }
 function reviewedHub(){
  const groups=[['taksong','자동차탁송'],['daeri','대리운전']].map(([kind,label])=>({
   kind,label,entries:reviewed.entries.filter(entry=>entry.k===kind)
  })).filter(group=>group.entries.length);
  const menu='<nav aria-label="서비스별 운행 구간">'+groups.map(({kind,label,entries})=>
   '<a href="#reviewed-'+kind+'">'+label+' '+entries.length+'개 구간</a>').join(' · ')+'</nav>';
  const lists=groups.map(({kind,label,entries})=>
   '<h3 id="reviewed-'+kind+'">'+label+' 운행 구간</h3><ol>'+entries.map(e=>'<li><a href="'+reviewed.routePath(e)+'">'+esc(formatPlace(e.from)+'에서 '+formatPlace(e.to)+' '+(e.k==='taksong'?'자동차탁송':'대리운전'))+'</a> · 확인된 기록 '+e.rides.length+'건 · <a href="/reviews/history/'+e.rides[0].id+'/">실제 후기 보기</a></li>').join('')+'</ol>').join('');
  const content='<section><h2>실제 운행완료 내역으로 확인된 전국 출발·도착 구간</h2><p>기존 '+reviewed.summary.sourceRecords.toLocaleString('ko-KR')+'건 운행기록을 대조해, 출발지와 도착지의 지역명을 각각 식별할 수 있는 구간만 모았습니다. 단순 지역 키워드 조합이나 요금 추정이 아니라 기록된 운행날짜와 요금을 확인할 수 있는 자료입니다.</p><p>개인정보나 위치 정보가 불완전한 기록은 무리하게 특정 시·군에 배정하지 않았습니다. 같은 지역의 반대 방향은 별도 운행내역이 있을 때에만 실제 완료 사례로 표시합니다.</p>' +menu+lists+ '<p><a href="/reviews/history/">전국 전체 운행기록 2,591건</a> · <a href="/route-search/">전국 출발지·도착지 검색</a></p></section>';
  return layout('전국 실제 운행완료 출발지·도착지 탁송·대리운전 후기','전국 자동차탁송·대리운전 운행기록에서 확인된 출발지와 도착지별 실제 완료 구간을 찾아보세요. 방향별 운행일과 당시 요금을 확인하고 현재 예상요금과 예약 조건은 별도로 상담할 수 있습니다.',content,'https://'+host+'/routes/reviewed/');
 }
 function airportHub(){
  const paths=provinces.map(r=>'<li><a href="'+path(airport,r,'taksong')+'">김해공항에서 '+esc(formatPlace(r))+' 탁송</a> · <a href="'+path(airport,r,'daeri')+'">김해공항에서 '+esc(formatPlace(r))+' 대리운전</a></li>').join('');
  const text='<section><h2>김해국제공항 차량 이동·대리운전</h2><p>주소: 부산광역시 강서구 공항진입로 108. 김해시가 아닌 부산광역시 강서구에 위치합니다. 국내선·국제선, 주차장 위치, 차량 인수·인계 방법을 예약 전 확인합니다.</p><ul>'+paths+'</ul><p><a href="/routes/taksong/airport-gimhae/">김해공항 출발 전국 20,562개 행정지역 자동차탁송 조회</a> · <a href="/routes/daeri/airport-gimhae/">김해공항 출발 전국 대리운전 조회</a></p></section>';
  return layout('김해공항 전국 대리운전·자동차탁송 출발·도착 안내','부산 강서구 김해국제공항에서 전국 시·군·구·읍·면·동·리로 이동하는 대리운전과 자동차탁송 구간 안내.',text,'https://'+host+'/routes/gimhae-airport/');
 }
 return {path,links,resolveOrigin,reviewed,handle(p,u){
  if(p==='/sitemap-reviewed-routes.xml')return {status:200,body:reviewedSitemap(),type:'application/xml; charset=utf-8'};
  if(p==='/routes/reviewed/')return {status:200,body:reviewedHub()};
  const sm=p.match(/^\/sitemap-route-(daeri|taksong)\.xml$/);if(sm)return {status:200,body:sitemap(sm[1]),type:'application/xml; charset=utf-8'};
  const ns=p.match(/^\/sitemap-nationwide-route-(daeri|taksong)(?:-(0[1-9]|1[0-7]))?\.xml$/);
  if(ns)return {status:200,body:nationwideSitemap(ns[1],ns[2]?Number(ns[2]):null),type:'application/xml; charset=utf-8'};
  if(p==='/routes/gimhae-airport/')return {status:200,body:airportHub()};

  const m=p.match(/^\/routes\/(daeri|taksong)\/(area-\d+|airport-gimhae)\/(?:(area-\d+|airport-gimhae)\/?)?$/);if(!m)return null;
  const [,k,x,y]=m,a=byId.get(x),b=byId.get(y);if(!a||(y&&!eligible(a,b)))return {status:404,body:'구간을 찾을 수 없습니다.'};
  const canonical=y?path(a,b,k):'/routes/'+k+'/'+a.slug+'/';
  if(p!==canonical)return {status:301,location:canonical+u.search};
  const body=y?page(a,b,k):directory(a,k,Number(u.searchParams.get('page')||1));
  return {status:body?200:404,body:body||'페이지를 찾을 수 없습니다.'};
 }};
};
