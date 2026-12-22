'use strict';
// Diagnostic only: Yeti in User-Agent is NOT proof that Naver sent the request.
// Never log source IP, query strings, cookies, referrers, or other personal data.
function observeCrawlerRequest(req,res,log=console.info){
 const ua=String(req?.headers?.['user-agent']||'');
 if(!/\bYeti\/[0-9]+(?:\.[0-9]+)*/i.test(ua))return false;
 // Exclude our own GitHub simulated-Yeti check from crawler observations.
 if(String(req.headers['x-smart24-monitor']||'')==='github-health-probe')return false;
 const started=process.hrtime.bigint();
 let pathname='/invalid-url';
 try{pathname=new URL(String(req.url||'/'),'http://localhost').pathname.slice(0,180)}
 catch{}
 // Node writeHead may send headers without retaining them in getHeader.
 const sentHeaders=Object.create(null);
 const originalWriteHead=res.writeHead;
 if(typeof originalWriteHead==='function')res.writeHead=function(...args){
  const supplied=typeof args[1]==='string'?args[2]:args[1];
  const capture=(name,value)=>{const key=String(name).toLowerCase();if(['content-type','content-length','content-encoding','x-robots-tag'].includes(key))sentHeaders[key]=value;};
  if(Array.isArray(supplied)){for(let i=0;i+1<supplied.length;i+=2)capture(supplied[i],supplied[i+1]);}
  else if(supplied&&typeof supplied==='object')for(const [name,value] of Object.entries(supplied))capture(name,value);
  return originalWriteHead.apply(this,args);
 };
 const observedHeader=name=>sentHeaders[name]??res.getHeader?.(name);
 let reported=false;
 const report=completion=>{
  if(reported)return;
  reported=true;
  const contentType=String(observedHeader('content-type')||'').split(';')[0].toLowerCase();
  const size=observedHeader('content-length');
  const declaredBytes=size!=null&&/^\d+$/.test(String(size))&&Number.isSafeInteger(Number(size))?Number(size):null;
  const robotsHeader=String(observedHeader('x-robots-tag')||'');
  // Header-only observation: HTML meta directives are checked separately.
  const robotsHeaderPolicy=/\bnoindex\b/i.test(robotsHeader)?'contains-noindex':robotsHeader?'present-without-noindex':'absent';
  log('SEO_YETI_UA '+JSON.stringify({
   at:new Date().toISOString(),
   identity:'unverified-User-Agent',
   method:['GET','HEAD'].includes(req.method)?req.method:'other',
   path:pathname,
   status:res.statusCode,
   completion,
   robotsHeaderPolicy,
   responseMs:Math.round(Number(process.hrtime.bigint()-started)/1e6),
   responseType:['text/html','application/xml','text/xml','text/plain','application/rss+xml'].includes(contentType)?contentType:'other',
   encoding:String(observedHeader('content-encoding')||'').toLowerCase()==='gzip'?'gzip':'other-or-identity',
   declaredBytes
  }));
 };
 res.once('finish',()=>report('finished'));
 res.once('close',()=>report(res.writableFinished?'finished':'closed-before-finish'));
 return true;
}
module.exports={observeCrawlerRequest};
