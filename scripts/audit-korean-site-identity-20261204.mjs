import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const NAME='전국대리운전';
const ROOT='https://jeongukdaeri.kr/';
const attr=(tag,key)=>{const m=tag.match(new RegExp('(?:^|\\s)'+key+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'));return m?.[1]??m?.[2]??m?.[3]??''};
function identity(html){
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]??'';
 const tags=head.match(/<meta\b[^>]*>/gi)??[];
 const meta=(key,value)=>tags.filter(t=>attr(t,key).toLowerCase()===value).map(t=>attr(t,'content'));
 const sites=[];
 for(const m of head.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{const data=JSON.parse(m[1]);const walk=x=>{if(!x||typeof x!=='object')return;if([x['@type']].flat().includes('WebSite'))sites.push({name:x.name??null,url:x.url??null});for(const v of Object.values(x))walk(v)};walk(data)}catch{}
 }
 return {title:head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]??'',ogSiteName:meta('property','og:site_name'),applicationName:meta('name','application-name'),canonical:(head.match(/<link\b[^>]*>/gi)??[]).filter(t=>attr(t,'rel')==='canonical').map(t=>attr(t,'href')),webSites:sites};
}
const local=readFileSync('index.html','utf8');
const x=identity(local);
assert.deepEqual(x.ogSiteName,[NAME]);assert.deepEqual(x.applicationName,[NAME]);assert.deepEqual(x.canonical,[ROOT]);
assert.deepEqual(x.webSites,[{name:NAME,url:ROOT}]);
assert.ok(local.includes('>전국대리운전 공식 홈페이지</a>'));
assert.ok(local.includes('title="전국대리운전 실제 운행사례 새 글"'));
assert.ok(local.includes('href="tel:18114294"'));
console.log('KOREAN_IDENTITY_SOURCE_PASS',JSON.stringify(x));
if(process.argv.includes('--compare-live')){
 for(const url of [ROOT,'https://kdaeri.co.kr/','https://k-daeri.com/','https://goldtaksong.kr/','https://golddaeri.kr/']){
  try{const response=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'Mozilla/5.0 (compatible; public site metadata comparison)','Cache-Control':'no-cache'}});const html=await response.text();console.log('PUBLIC_SITE_IDENTITY',JSON.stringify({requested:url,status:response.status,finalUrl:response.url,...identity(html)}))}
  catch(e){console.log('PUBLIC_SITE_IDENTITY_UNAVAILABLE',JSON.stringify({requested:url,error:String(e.message)}))}
 }
 console.log('SCOPE: read-only public HTML, not actual Naver SERP display, crawl/index or traffic; production may precede this PR.');
}
