'use strict';
// Exact national booking or price intent only. Keep localities and other service searches in the existing resolver.
const terms=Object.freeze({
 "전국대리운전예약": [
  "daeri",
  "/daeri/"
 ],
 "전국대리운전전화예약": [
  "daeri",
  "/daeri/"
 ],
 "전국대리운전전화번호": [
  "daeri",
  "/daeri/"
 ],
 "전국대리운전호출": [
  "daeri",
  "/daeri/"
 ],
 "전국24시대리운전": [
  "daeri",
  "/daeri/"
 ],
 "전국24시간대리운전예약": [
  "daeri",
  "/daeri/"
 ],
 "전국24시대리운전예약": [
  "daeri",
  "/daeri/"
 ],
 "전국심야대리운전": [
  "daeri",
  "/daeri/"
 ],
 "전국야간대리운전": [
  "daeri",
  "/daeri/"
 ],
 "전국새벽대리운전": [
  "daeri",
  "/daeri/"
 ],
 "전국24시탁송예약": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "24시탁송예약": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "24시간탁송예약": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국24시간탁송예약": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국24시자동차탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국24시간자동차탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국새벽탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국야간탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국심야탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국24시차량탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "24시차량탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "24시간차량탁송": [
  "taksong",
  "/special/24-hour-service/"
 ],
 "전국24시탁송요금": [
  "taksong",
  "/special/24-hour-service/#overnight-route-quote-20261216"
 ],
 "24시탁송요금": [
  "taksong",
  "/special/24-hour-service/#overnight-route-quote-20261216"
 ],
 "24시간탁송요금": [
  "taksong",
  "/special/24-hour-service/#overnight-route-quote-20261216"
 ],
 "전국24시탁송비용": [
  "taksong",
  "/special/24-hour-service/#overnight-route-quote-20261216"
 ],
 "24시탁송비용": [
  "taksong",
  "/special/24-hour-service/#overnight-route-quote-20261216"
 ],
 "24시탁송견적": [
  "taksong",
  "/special/24-hour-service/#overnight-route-quote-20261216"
 ],
 "전국24시간탁송비용": [
  "taksong",
  "/special/24-hour-service/#overnight-route-quote-20261216"
 ],
 "전국대리운전요금": [
  "daeri",
  "/fare/?service=daeri"
 ],
 "전국대리운전요금조회": [
  "daeri",
  "/fare/?service=daeri"
 ],
 "전국대리운전비용": [
  "daeri",
  "/fare/?service=daeri"
 ],
 "전국대리운전견적": [
  "daeri",
  "/fare/?service=daeri"
 ],
 "전국24시대리운전요금": [
  "daeri",
  "/fare/?service=daeri"
 ]
});
function resolve(q,service){const key=String(q||'').normalize('NFKC').replace(/\s+/g,'');if(!Object.hasOwn(terms,key))return null;const [kind,target]=terms[key];return service&&service!==kind?null:target;}
module.exports={terms,resolve};
