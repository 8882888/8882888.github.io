'use strict';
// A single delayed retry only for transient transport or upstream gateway failure.
// Do not turn 4xx, rate limiting, malformed JSON or content assertions into a pass.
const retryableStatus=new Set([502,503,504]);
const retryableTransport=error=>/socket hang up|ECONNRESET|ETIMEDOUT|ECONNREFUSED|TimeoutError|Timeout .* exceeded/i.test(String(error?.message||error));
async function lookupWithRetry(request,url,{delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 for(let attempt=1;attempt<=2;attempt++){
  let response;
  try{
   response=await request.get(url,{timeout:20000});
  }catch(error){
   if(attempt===2||!retryableTransport(error))throw error;
   await delay(1500);
   continue;
  }
  if(attempt===1&&retryableStatus.has(response.status())){
   await response.dispose();
   await delay(1500);
   continue;
  }
  return {response,attempts:attempt};
 }
 throw new Error('Unreachable retry state');
}
module.exports={lookupWithRetry};
