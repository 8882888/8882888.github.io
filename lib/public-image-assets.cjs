'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {isSafeVisual} = require('./visual-policy');
const approvedSvg = [
 'kakao-consult-icon.svg','seoraksan-taksong-fares.svg','jirisan-taksong-fares.svg',
 'service-taksong-visual.svg','service-daeri-visual.svg','service-golf-visual.svg',
 'cycling/east-coast-certification-centers.svg',
 ...["cycling-routes/visual-national-20261217.svg","cycling-routes/visual-hangang-20261217.svg","cycling-routes/visual-namhangang-20261217.svg","cycling-routes/visual-saejae-20261217.svg","cycling-routes/visual-nakdonggang-20261217.svg","cycling-routes/visual-bukhangang-20261217.svg","cycling-routes/visual-geumgang-20261217.svg","cycling-routes/visual-ocheon-20261217.svg","cycling-routes/visual-yeongsan-20261217.svg","cycling-routes/visual-seomjin-20261217.svg","cycling-routes/visual-east-gangwon-20261217.svg","cycling-routes/visual-east-gyeongbuk-20261217.svg","cycling-routes/visual-jeju-20261217.svg","cycling-routes/visual-baekdu-20261217.svg","cycling-routes/vehicle-handover-20261217.svg"],
 ...['nationwide','eastcoast','yeongsan','seomjin','geumgang','ocheon','nakdonggang'].map(x=>'cycling-routes/'+x+'-taksong.svg')
];
const publicImages = new Map([
 ['/favicon.ico', {file:'favicon.ico',type:'image/x-icon'}],
 ['/public-assets/favicon.ico', {file:'favicon.ico',type:'image/x-icon'}],
 ...approvedSvg.map(x=>['/public-assets/'+x,{file:'assets/'+x,type:'image/svg+xml'}])
]);
function handlePublicImage(req,res,pathname,root){
 if(pathname!=='/favicon.ico' && !pathname.startsWith('/public-assets/')) return false;
 if(!['GET','HEAD'].includes(req.method)){
  res.writeHead(405,{'allow':'GET, HEAD','cache-control':'no-store'});res.end();return true;
 }
 const asset=publicImages.get(pathname)||require('./regional-vehicle-photos.cjs').assets.get(pathname);
 if(!asset || (asset.type==='image/svg+xml' && !isSafeVisual('/'+asset.file))){
  res.writeHead(404,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});res.end('Not found');return true;
 }
 try{
  const bytes=fs.readFileSync(path.join(root,asset.file));
  if(!bytes.length || (asset.type==='image/x-icon' && (bytes.length<6 || bytes.readUInt16LE(0)!==0 || bytes.readUInt16LE(2)!==1 || bytes.readUInt16LE(4)<1))) throw new Error('Invalid image');
  if(asset.type==='image/svg+xml' && !/<svg(?:\s|>)/i.test(bytes.toString('utf8'))) throw new Error('Invalid SVG');
  res.writeHead(200,{'content-type':asset.type,'content-length':bytes.length,
   'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'});
  res.end(req.method==='HEAD'?undefined:bytes);
 }catch(err){
  console.error('Public image delivery failed:',asset.file,err.message);
  res.writeHead(503,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});res.end('Image unavailable');
 }
 return true;
}
module.exports={handlePublicImage,publicImages};
