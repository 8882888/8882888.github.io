'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../assets/traffic-analytics.js'),'utf8');
assert.ok(script.includes("quoteLine?rpc('site_quote_summary'):Promise.resolve(null)"),
 'The nationwide location pages must not fetch homepage-only quote metrics');
const pending={};
function el(id){
 if(pending[id])return pending[id];
 const callbacks={};
 pending[id]={
  id,textContent:'',hidden:true,children:[],attributes:{},
  addEventListener:(type,callback)=>{callbacks[type]=callback},
  setAttribute:(key,value)=>{pending[id].attributes[key]=value},
  replaceChildren(){this.children=[]},
  appendChild(item){this.children.push(item)},
  click(){if(callbacks.click)callbacks.click()},
  dispatch(type,event){if(callbacks[type])callbacks[type](event)}
 };
 return pending[id];
}
const requests=[];
const local=new Map();
const listeners={};
const loc={href:'https://jeongukdaeri.kr/',hostname:'jeongukdaeri.kr',pathname:'/'};
const doc={
 referrer:'https://search.naver.com/search.naver?query=%ED%83%81%EC%86%A1',
 visibilityState:'visible',
 getElementById:el,
 createElement:()=>({textContent:''}),
 addEventListener:(name,callback)=>{listeners[name]=callback}
};
const fake=(payload,status=200)=>({
 ok:true,status,text:async()=>status===204?'':JSON.stringify([payload])
});
const fetchMock=async(url,options)=>{
 const name=url.split('/').pop();
 const body=JSON.parse(options.body);
 requests.push({name,body});
 switch(name){
  case 'site_visit_stats': return fake({today_visits:5,total_visits:9});
  case 'site_traffic_dashboard':return fake({
    today_visits:5,total_visits:9,total_phone_clicks:4,today_phone_clicks:2,
    phone_sources:[{source:'기존 클릭 · 유입 경로 미확인',page:'',day:'',clicks:2},{source:'외부사이트',page:'/recruit/taksong/',day:'2026-12-14',clicks:1},{source:'네이버 경유(검색 여부 미확인)',page:'/fare/quote-success',day:'2026-12-14',clicks:1}]
  });
  case 'site_phone_event':return fake(null,204);
  case 'site_funnel_event':return fake(null,204);
  case 'site_quote_summary':return fake({total_attempts:10,success_attempts:8,failed_attempts:2,success_rate_pct:80});
  case 'site_click_stats':return fake({total_clicks:4});
  default:throw Error('unexpected API '+name);
 }
};
const env={
 fetch:fetchMock,document:doc,window:{addEventListener:()=>{}},
 navigator:{userAgent:'Mozilla/5.0',webdriver:false},localStorage:{getItem:k=>local.get('local:'+k)||null,setItem:(k,v)=>local.set('local:'+k,v)},
 location:loc,sessionStorage:{
  getItem:k=>local.get(k)||null,
  setItem:(k,v)=>local.set(k,v)
 },Intl,Date,URL,URLSearchParams,console
};
vm.runInNewContext(script,env,{filename:'traffic-analytics.js',timeout:1500});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 await tick();await tick();
 assert.equal(el('today-visit-number').textContent,'5회');
 assert.equal(el('total-visit-number').textContent,'9회');
 assert.equal(el('phone-click-number').textContent,'4회');
 assert.equal(el('today-phone-click-number').textContent,'2회');
 assert.equal(requests.filter(r=>r.name==='site_funnel_event'&&r.body.p_stage==='region_search').length,0,'No search recorded before explicit action');
 el('nationwide-live-query-20261107').value='';
 el('nationwide-live-locality-form-20261107').dispatch('submit',{});
 assert.equal(requests.filter(r=>r.name==='site_funnel_event'&&r.body.p_stage==='region_search').length,0,'Empty query must not count');
 el('nationwide-live-query-20261107').value='서울 강남구';
 el('nationwide-live-locality-form-20261107').dispatch('submit',{});
 await tick();
 el('nationwide-live-results-20261107').dispatch('click',{target:{closest:()=>({getAttribute:()=>'/daeri/seoul/gangnam-gu/'})}});
 assert.equal(requests.filter(r=>r.name==='site_funnel_event'&&r.body.p_stage==='region_search').length,1,'Search then selection must count once per tab/day');
 assert.ok(!JSON.stringify(requests).includes('서울 강남구'),'No typed location stored in analytics');
 assert.ok(el('quote-success-summary-20261107').textContent.includes('성공률 80.0%'),'Real quote success rate shows measured completed attempts');
 assert.equal(el('traffic-sources-detail').hidden,true);
 assert.equal(el('phone-source-list').children.length,3);
 assert.ok(el('phone-source-list').children[0].textContent.includes('발생 페이지 미확인'));
 assert.ok(el('phone-source-list').children[1].textContent.includes('기사모집 페이지'));
 assert.ok(el('phone-source-list').children[2].textContent.includes('일반 페이지(예약 여부 미확인)'));
 assert.ok(el('traffic-stats-panel').title.includes('기사모집'));
 assert.ok(el('traffic-stats-panel').title.includes('실제 통화·예약 건수가 아닙니다'));
 assert.ok(el('phone-source-list').children[0].textContent.includes('유입 경로 미확인'),
   'old clicks must be visible without inventing source');
 el('traffic-call-trigger').click();
 assert.equal(el('traffic-sources-detail').hidden,false);
 assert.equal(el('traffic-call-trigger').attributes['aria-expanded'],'true');
 el('traffic-call-trigger').click();
 assert.equal(el('traffic-sources-detail').hidden,true);
 // The user navigates inside Smart24 before clicking. The first Naver
 // landing source must still be remembered, never overwritten as internal.
 doc.referrer='https://jeongukdaeri.kr/';
 loc.href='https://jeongukdaeri.kr/taksong/';
 loc.pathname='/taksong/';
 listeners.click({
   target:{closest:()=>({getAttribute:()=> 'tel:18114294'})}
 });
 await tick();await tick();
 const event=requests.find(r=>r.name==='site_phone_event');
 assert.ok(event,'click sends one attribution event');
 assert.equal(event.body.p_source,'네이버 경유(검색 여부 미확인)',
   'Naver referral is not automatically proven to be a Naver search click');
 assert.equal(event.body.p_page,'/taksong/');
 assert.ok(requests.some(r=>r.name==='site_quote_summary'),'Aggregated quote outcomes must be fetched without private route input');
 assert.equal(requests.filter(r=>r.name==='site_click_stats').length,0,
   '204 No Content from successful source logging must not double-count');
 // Verify a video watch-page visit persists across navigation, without replacing acquisition.
 loc.href='https://jeongukdaeri.kr/generated/business-clips/truck-01.html';
 loc.pathname='/generated/business-clips/truck-01.html';
 vm.runInNewContext(script,env,{filename:'traffic-analytics.js',timeout:1500});
 loc.href='https://jeongukdaeri.kr/fare/?service=taksong';
 loc.pathname='/fare/';
 vm.runInNewContext(script,env,{filename:'traffic-analytics.js',timeout:1500});
 listeners.click({target:{closest:()=>({getAttribute:()=> 'tel:18114294'})}});
 await tick();await tick();
 const events=requests.filter(r=>r.name==='site_phone_event');
 assert.equal(events.at(-1).body.p_page,'/fare/clip/truck-01');
 assert.equal(events.at(-1).body.p_source,'네이버 경유(검색 여부 미확인)');
 local.set('smart24_recent_business_clip_v1',JSON.stringify({id:'truck-01',at:Date.now()-31*60*1000}));
 listeners.click({target:{closest:()=>({getAttribute:()=> 'tel:18114294'})}});
 assert.equal(requests.filter(r=>r.name==='site_phone_event').at(-1).body.p_page,'/fare/');
 local.set('smart24_recent_business_clip_v1',JSON.stringify({id:'unapproved',at:Date.now()}));
 listeners.click({target:{closest:()=>({getAttribute:()=> 'tel:18114294'})}});
 assert.equal(requests.filter(r=>r.name==='site_phone_event').at(-1).body.p_page,'/fare/');
 console.log('PASS: video page attribution, expiry and allowlist');
 console.log('PASS: referral preserved, click counter and expander work, old clicks explicit, no duplicate write');
})().catch(error=>{console.error(error);process.exitCode=1});
