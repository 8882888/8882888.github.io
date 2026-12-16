
(function(){
 const endpoint=document.currentScript.dataset.endpoint;
 const form=document.getElementById('nationwide-live-locality-form-20261107');
 const input=document.getElementById('nationwide-live-query-20261107');
 const select=document.getElementById('nationwide-live-kind-20261107');
 const output=document.getElementById('nationwide-live-results-20261107');
 if(!form||!input||!select||!output)return;
 let sequence=0,timer=0;
 function clear(){output.replaceChildren();output.hidden=true}
 function link(text,url,primary){
  const a=document.createElement('a');a.textContent=text;a.href=url;
  a.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 11px;border-radius:8px;text-decoration:none;font-weight:800;border:1px solid #b5cce5;'+(primary?'background:#e9f3ff;color:#104d82':'background:#fff;color:#164c78');
  return a;
 }
 async function update(){
  const q=input.value.trim(),kind=select.value,id=++sequence;
  if(q.replace(/\s/g,'').length<2){clear();return}
  try{
   const params=new URLSearchParams({q,service:kind});
   const response=await fetch(endpoint+params.toString(),{cache:'no-store'});
   if(!response.ok)throw Error('not available');
   const data=await response.json();if(id!==sequence)return;
   output.replaceChildren();output.hidden=false;
   const found=Array.isArray(data.items)?data.items:[];
   if(!found.length){const note=document.createElement('p');note.textContent='일치하는 등록 지역을 찾지 못했습니다. 시·도와 시·군·구를 함께 입력하거나 지역 검색 버튼을 이용하세요.';output.append(note);return}
   const intro=document.createElement('p');intro.style.cssText='font-size:14px;font-weight:800;margin:9px 0 6px';intro.textContent='등록된 지역 후보 '+found.length+'곳 · 상세 안내 또는 출발지 견적 선택';output.append(intro);
   for(const item of found){
    if(!item||!/^\/(?:daeri|taksong)\/[a-z0-9/\-]+\/$/.test(item.service_url||'')||!/^\/fare\/\?service=(?:daeri|taksong)&from=/.test(item.quote_url||''))continue;
    const line=document.createElement('div');line.style.cssText='display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid #d8e5f2';
    const place=document.createElement('strong');place.textContent=String(item.full_name||'').replace(/(?:^|\s)(?:\(직할\)|직할)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();place.style.cssText='flex:1 1 170px;font-size:15px';
    line.append(place,link('지역 안내',item.service_url,true),link(item.service_url.startsWith('/daeri/')?'대리비견적':'탁송비견적',item.quote_url,false));
    output.append(line);
   }
  }catch(_){
   if(id!==sequence)return;clear();
   output.hidden=false;const note=document.createElement('p');note.textContent='자동추천에 연결할 수 없습니다. 지역 검색 버튼으로 계속 찾을 수 있습니다.';output.append(note);
  }
 }
 function schedule(){++sequence;clear();window.clearTimeout(timer);timer=window.setTimeout(update,180)}
 input.addEventListener('input',schedule);select.addEventListener('change',schedule);
})();
