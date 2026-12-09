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
 let reported=false;
 const report=completion=>{
  if(reported)return;
  reported=true;
  const contentType=String(res.getHeader?.('content-type')||'').split(';')[0].toLowerCase();
  const size=res.getHeader?.('content-length');
  const declaredBytes=size!=null&&/^\d+$/.test(String(size))&&Number.isSafeInteger(Number(size))?Number(size):null;
  const robotsHeader=String(res.getHeader?.('x-robots-tag')||'');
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
   encoding:String(res.getHeader?.('content-encoding')||'').toLowerCase()==='gzip'?'gzip':'other-or-identity',
   declaredBytes
  }));
 };
 res.once('finish',()=>report('finished'));
 res.once('close',()=>report(res.writableFinished?'finished':'closed-before-finish'));
 return true;
}
module.exports={observeCrawlerRequest};
