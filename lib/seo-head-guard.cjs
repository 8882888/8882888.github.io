'use strict';
// Shared SEO metadata guard; canonical, robots/noindex and visible content are unchanged.
const MAX=80;
const attribute=(tag,key)=>{const m=String(tag).match(new RegExp('(?:\\s|<)'+key+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));return m?(m[1]??m[2]??m[3]??''):''};
const decode=s=>String(s||'').replace(/&(#(?:x[0-9a-f]+|\d+)|amp|lt|gt|quot|apos|nbsp);/gi,(w,k)=>{if(k[0]==='#'){const n=/^#x/i.test(k)?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):w}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[k.toLowerCase()]||w});
const encode=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function briefDescription(value){
 const valueClean=decode(value).replace(/\s+/g,' ').trim();
 if([...valueClean].length<=MAX)return valueClean;
 const hotline=valueClean.match(/\b(?:1811-4294|1877-5245)\b/)?.[0]||'';
 const suffix=hotline?' · 상담 '+hotline:'';
 const budget=MAX-[...suffix].length;
 let text='';
 for(const word of valueClean.split(' ')){const next=text?text+' '+word:word;if([...next].length>budget)break;text=next}
 const prefix=(text||[...valueClean].slice(0,budget).join('')).replace(/[,:;·\s]+$/u,'').trim();
 return hotline&&!prefix.includes(hotline)?prefix+suffix:prefix;
}
function withContent(tag,value){
 const replacement='"'+encode(value)+'"';
 return /\bcontent\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i.test(tag)
  ?tag.replace(/(\bcontent\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s>]+)/i,(_,prefix)=>prefix+replacement)
  :tag.replace(/\/?>$/,x=>' content='+replacement+x);
}

// Apply the contact/price intent only to existing canonical regional pages
// which already render the matching phone and quote in their visible HTML.
// Never generate a second page, change canonical/noindex, or overwrite reviewed snippets.
let regionalContactRegistry;
function regionalContactDescription(head,tail,description,preferredDescription){
 if(preferredDescription||!description)return null;
 const marker=tail.match(/<p\b[^>]*\bid="regional-contact-price-20261230"[^>]*>\s*<strong>([^<]+)\s+전화번호<\/strong>\s*<a\b[^>]*\bhref="tel:(18114294|18775245)"[^>]*>([^<]+)<\/a>/i);
 if(!marker)return null;
 const keyword=decode(marker[1]).trim(),phone=marker[2]==='18775245'?'1877-5245':'1811-4294';
 if(decode(marker[3]).trim()!==phone||!/(탁송|대리운전)$/.test(keyword))return null;
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(links.length!==1)return null;
 let url;try{url=new URL(decode(attribute(links[0],'href')))}catch{return null}
 if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash||!/^\/(?:daeri|taksong)\/(?:seoul|busan|daegu|incheon|gwangju|daejeon|ulsan|sejong|gyeonggi|gangwon|chungbuk|chungnam|jeonbuk|jeonnam|gyeongbuk|gyeongnam|jeju)\/(?:[a-z0-9-]+\/)*$/.test(url.pathname))return null;
 if(!regionalContactRegistry){
  regionalContactRegistry={owners:require('../data/sitemap-url-owners.json'),protected:new Set([...require('../data/seo-pages.json').pages,...require('../data/naver-priority-meta-80-20261116.json').pages].map(x=>x.path))};
 }
 if(!Object.hasOwn(regionalContactRegistry.owners,url.pathname)||regionalContactRegistry.protected.has(url.pathname))return null;
 const kind=url.pathname.startsWith('/taksong/')?'taksong':'daeri';
 if((kind==='taksong'&&!keyword.endsWith('탁송'))||(kind==='daeri'&&!keyword.endsWith('대리운전')))return null;
 if(description.includes('전화번호')&&description.includes(phone)&&/(비용|대리비|요금|금액)/.test(description))return null;
 if((description.includes('1811-4294')&&phone!=='1811-4294')||(description.includes('1877-5245')&&phone!=='1877-5245'))return null;
 const prefix=keyword+' '+(kind==='taksong'?'비용':'대리비')+'·전화번호 '+phone+'. ';
 if([...prefix].length>MAX-12)return null;
 // Keep useful local wording from the original; only remove the duplicated
 // initial keyword and national phone boilerplate, then shorten at word boundaries.
 let context=description.trim();
 if(context.startsWith(keyword))context=context.slice(keyword.length).replace(/^[\s·:|.]+/,'');
 context=context.replace(/(?:예약\s*상담|전화\s*상담|상담|전화|문의)?\s*(?:1811-4294|1877-5245)\.?\s*$/,'').trim().replace(/[·,;:\s]+$/,'');
 if(!context)return null;
 const budget=MAX-[...prefix].length;
 let local='';for(const word of context.split(/\s+/)){const next=local?local+' '+word:word;if([...next].length>budget)break;local=next;}
 if(local.length<8)return null;
 return (prefix+local.replace(/[·,;:\s]+$/,'')).trim();
}

function coastalContactDescription(head,tail,description,preferredDescription){
 if(preferredDescription||!description)return null;
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(links.length!==1)return null;
 let url;try{url=new URL(decode(attribute(links[0],'href')))}catch{return null}
 const path=url.pathname,match=path.match(/^\/(daeri|taksong)\/coast\/[a-f0-9]{20}\/$/);
 if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash||!match)return null;
 if(!regionalContactRegistry)regionalContactRegistry={owners:require('../data/sitemap-url-owners.json'),protected:new Set([...require('../data/seo-pages.json').pages,...require('../data/naver-priority-meta-80-20261116.json').pages].map(x=>x.path))};
 if(!Object.hasOwn(regionalContactRegistry.owners,path)||regionalContactRegistry.protected.has(path))return null;
 // Match only the existing coastline renderer's generic snippet, not reviewed/local custom copy.
 const daeri=match[1]==='daeri',service=daeri?'대리운전':'탁송';
 const originalSuffix=daeri?' 대리운전. 관광 후 차량 동승 귀가 요금상담 1811-4294.':' 탁송. 차량 이동·회수 요금상담 1811-4294.';
 if(!description.endsWith(originalSuffix)||!/<a\b[^>]*\bhref=["']tel:18114294["']/i.test(tail))return null;
 const location=description.slice(0,-originalSuffix.length).trim();
 const title=decode(head.match(/<title\b[^>]*>([^<]+)<\/title>/i)?.[1]||'');
 const titleMatch=title.match(/^(.+?)\s+\|\s+(.+?)\s+\|\s+전국대리운전$/);
 if(!titleMatch||!titleMatch[1].endsWith(service)||location!==titleMatch[2]+' '+titleMatch[1].slice(0,-service.length))return null;
 const prefix=location+service+' '+(daeri?'대리비':'비용')+'·전화번호 1811-4294.';
 const detail=daeri?' 관광 후 차량 동승 귀가 요금상담.':' 차량 이동·회수 요금상담.';
 return [...prefix+detail].length<=MAX?prefix+detail:[...prefix].length<=MAX?prefix:null;
}

function normalizeSeoHead(html,{xRobotsTag='',preferredDescription='',allowVerifiedRoute=false,includeExcludedWebPage=false,includeUnverifiedRouteWebPage=false}={}){
 if(typeof html!=='string')return html;
 const close=html.search(/<\/head\s*>/i);if(close<0)return html;
 let head=html.slice(0,close),tail=html.slice(close);
 const metas=[...head.matchAll(/<meta\b[^>]*>/gi)].map(x=>x[0]);
 const descriptions=metas.filter(x=>attribute(x,'name').toLowerCase()==='description');
 const ogs=metas.filter(x=>attribute(x,'property').toLowerCase()==='og:description');
 const original=decode(attribute(descriptions[0]||'','content')),og=decode(attribute(ogs[0]||'','content'));
 const over=[...original].length>MAX,ogOver=[...og].length>MAX;
 let short=over?briefDescription(preferredDescription||original):original;
 if(over||ogOver)head=head.replace(/<meta\b[^>]*>/gi,tag=>{
  if(over&&attribute(tag,'name').toLowerCase()==='description')return withContent(tag,short);
  if((over||ogOver)&&attribute(tag,'property').toLowerCase()==='og:description')return withContent(tag,short||briefDescription(og));
  return tag;
 });
 const excluded=/\bnoindex\b/i.test(String(xRobotsTag))||[...head.matchAll(/<meta\b[^>]*>/gi)].some(m=>
  ['robots','yeti'].includes(attribute(m[0],'name').toLowerCase())&&/\bnoindex\b/i.test(attribute(m[0],'content')));
 // The visible contact marker is already on every ordinary regional service page.
 if(!excluded){
  const contact=regionalContactDescription(head,tail,original,preferredDescription)||coastalContactDescription(head,tail,original,preferredDescription);
  if(contact){short=contact;head=head.replace(/<meta\b[^>]*>/gi,tag=>attribute(tag,'name').toLowerCase()==='description'||attribute(tag,'property').toLowerCase()==='og:description'?withContent(tag,short):tag);}
 }
 const pageTypes=new Set(['WebPage','CollectionPage','Article','BlogPosting','ItemPage','ProfilePage','FAQPage']);
 let hasPageSchema=false;
 function visit(node){if(Array.isArray(node)){node.forEach(visit);return}if(!node||typeof node!=='object')return;
  if([node['@type']].flat().some(t=>pageTypes.has(t)))hasPageSchema=true;
  if(node['@graph'])visit(node['@graph']);
 }
 for(const script of (head+tail).matchAll(/<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi)){
  try{visit(JSON.parse(script[1]))}catch{ /* preserve malformed source for audit */ }
 }
 // The opted-in WebPage annotation is descriptive only. It never changes robots,
 // canonical, sitemap inclusion, or whether a route has a verified ride.
 if((!excluded||includeExcludedWebPage)&&!hasPageSchema){
  const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
  const address=links.length===1?decode(attribute(links[0],'href')):'';
  const title=decode((head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||'').trim();
  try{const url=new URL(address);
   if(url.protocol==='https:'&&url.hostname==='jeongukdaeri.kr'&&!url.search&&!url.hash&&title
     && (!/^\/routes\/(?:daeri|taksong)\/[^/]+\/[^/]+\/$/.test(url.pathname) || allowVerifiedRoute || includeUnverifiedRouteWebPage)){
    // Never promote unverified route combinations; allow only actual completed-ride paths.
    // Keep combinatorial route pairs out of blanket schema promotion.
    const schema={'@context':'https://schema.org','@type':'WebPage','@id':url.href+'#webpage',url:url.href,name:title,description:briefDescription(original||og||title),isPartOf:{'@id':'https://jeongukdaeri.kr/#website'}};
    head+='<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>';
   }
  }catch{ /* invalid or noncanonical page: no synthetic schema */ }
 }
 // Keep the existing source-backed WebPage JSON-LD consistent with the final
 // visible meta description, without touching Service, BreadcrumbList or the
 // page body. This is required after shortening a long regional snippet.
 const result=synchronizeWebPageDescription(head+tail,short);
 // Link existing canonical WebPage nodes to the one Korean root WebSite.
 // Preserve explicit relationships, off-site nodes, noindex and all visible text.
 if(excluded)return result;
 const canonicalLinks=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(tag=>attribute(tag,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(canonicalLinks.length!==1)return result;
 const address=decode(attribute(canonicalLinks[0],'href'));
 try{
  const url=new URL(address);
  if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash)return result;
  return connectCanonicalWebSite(result,url.href);
 }catch{return result;}
}
function connectCanonicalWebSite(html,canonical){
 return html.replace(/(<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>)([\s\S]*?)(<\/script>)/gi,(whole,open,source,close)=>{
  try{
   const parsed=JSON.parse(source);let changed=false;
   const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node!=='object')return;
    const types=[node['@type']].flat();
    const matches=node.url===canonical||(!node.url&&(node['@id']===canonical||node['@id']===canonical+'#webpage'));
    if(types.includes('WebPage')&&matches&&!Object.prototype.hasOwnProperty.call(node,'isPartOf')){
     node.isPartOf={'@id':'https://jeongukdaeri.kr/#website'};changed=true;
    }
    if(node['@graph'])visit(node['@graph']);
   };
   visit(parsed);
   return changed?open+JSON.stringify(parsed).replace(/</g,'\\u003c')+close:whole;
  }catch{return whole;}
 });
}
function synchronizeWebPageDescription(html,description){
 if(!description)return html;
 return html.replace(/(<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>)([\s\S]*?)(<\/script>)/gi,
 (whole,open,source,close)=>{
  try{
   const parsed=JSON.parse(source);let changed=false;
   const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node!=='object')return;
    if([node['@type']].flat().includes('WebPage') && Object.prototype.hasOwnProperty.call(node,'description') && node.description!==description){
     node.description=description;changed=true;
    }
    if(node['@graph'])visit(node['@graph']);
   };
   visit(parsed);
   return changed?open+JSON.stringify(parsed).replace(/</g,'\\u003c')+close:whole;
  }catch{ return whole; }
 });
}

// Final reviewed snippet is applied only to the exact canonical document.
// Neither aliases, robots directives, nor the visible page body are rewritten.
function applyReviewedSearchSnippet(html,rule){
 if(typeof html!=='string'||!rule?.path||!rule.title||!rule.description||[...rule.description].length>MAX)return html;
 const close=html.search(/<\/head\s*>/i);if(close<0)return html;
 let head=html.slice(0,close),tail=html.slice(close);
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(tag=>attribute(tag,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 const canonical='https://jeongukdaeri.kr'+rule.path;
 if(links.length!==1||decode(attribute(links[0],'href'))!==canonical)return html;
 const title='<title>'+encode(rule.title)+'</title>';
 let titleSeen=false;
 head=head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,()=>{if(titleSeen)return '';titleSeen=true;return title;});
 if(!titleSeen)head+=title;
 const fields=[
  ['name','description',rule.description],
  ['property','og:title',rule.title],
  ['property','og:description',rule.description]
 ];
 for(const [attr,key,value] of fields){
  let seen=false;const tag='<meta '+attr+'="'+key+'" content="'+encode(value)+'">';
  head=head.replace(/<meta\b[^>]*>/gi,original=>{
   if(attribute(original,attr).toLowerCase()!==key)return original;
   if(seen)return '';seen=true;return tag;
  });
  if(!seen)head+=tag;
 }
 const result=head+tail;
 return result.replace(/(<script\b(?=[^>]*\btype=["']application\/ld\+json["'])[^>]*>)([\s\S]*?)(<\/script>)/gi,(whole,open,source,end)=>{
  try{const doc=JSON.parse(source);let changed=false;
   const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node!=='object')return;
    const own=node.url===canonical||(!node.url&&(node['@id']===canonical||node['@id']===canonical+'#webpage'));
    if(own&&[node['@type']].flat().includes('WebPage')&&(node.name!==rule.title||node.description!==rule.description)){
     node.name=rule.title;node.description=rule.description;changed=true;
    }
    if(node['@graph'])visit(node['@graph']);
   };visit(doc);
   return changed?open+JSON.stringify(doc).replace(/</g,'\\u003c')+end:whole;
  }catch{return whole;}
 });
}
module.exports={normalizeSeoHead,briefDescription,MAX,applyReviewedSearchSnippet};
