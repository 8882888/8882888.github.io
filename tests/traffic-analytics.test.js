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
    phone_sources:[{source:'기존 클릭 · 유입 경로 미확인',page:'',day:'',clicks:4}]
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
 assert.equal(el('phone-source-list').children.length,1);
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
 // Jeju has a distinct consultation line. Count it without recording digits.
 loc.href='https://jeongukdaeri.kr/taksong/jeju/';
 loc.pathname='/taksong/jeju/';
 const clickPhone=(href)=>listeners.click({target:{closest:()=>({getAttribute:()=>href})}});
 const events=()=>requests.filter(r=>r.name==='site_phone_event');
 clickPhone('tel:1877-5245');await tick();await tick();
 assert.equal(events().length,2);
 assert.equal(events()[1].body.p_page,'/taksong/jeju/line-jeju');
 assert.equal(events()[1].body.p_source,'네이버 경유(검색 여부 미확인)');
 assert.ok(!JSON.stringify(events()).includes('18775245'),'Do not store phone number');
 clickPhone('tel:01012345678');await tick();
 assert.equal(events().length,2,'Unrelated number must not be tracked');
 local.set('local:smart24_exclude_own_visits_v1','1');
 clickPhone('tel:1877-5245');await tick();
 assert.equal(events().length,2,'Owner taps must not count');
 local.delete('local:smart24_exclude_own_visits_v1');
 env.navigator.webdriver=true;clickPhone('tel:1877-5245');await tick();
 assert.equal(events().length,2,'Automated taps must not count');
 assert.equal(requests.filter(r=>r.name==='site_click_stats').length,0);
 console.log('PASS: referral preserved, click counter and expander work, old clicks explicit, no duplicate write');
})().catch(error=>{console.error(error);process.exitCode=1});
