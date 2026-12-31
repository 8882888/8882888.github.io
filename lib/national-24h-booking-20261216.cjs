'use strict';
// Exact national booking or price intent only. Keep localities and other service searches in the existing resolver.
const terms=Object.freeze({
 "대리운전예약": ["daeri", "/daeri/"],
 "대리예약": ["daeri", "/daeri/"],
 "대리운전전화예약": ["daeri", "/daeri/"],
 "대리운전사전예약": ["daeri", "/daeri/"],
 "자동차탁송예약": ["taksong", "/taksong/"],
 "차량탁송예약": ["taksong", "/taksong/"],
 "탁송예약": ["taksong", "/taksong/"],
 "탁송전화예약": ["taksong", "/taksong/"],
 "자동차탁송전화예약": ["taksong", "/taksong/"],
 "차량탁송전화예약": ["taksong", "/taksong/"],
 "자동차탁송사전예약": ["taksong", "/taksong/"],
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
// Explicit national/card booking only; leave regional searches to regional resolver.
const cardTerms=Object.freeze({
 "카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "카드대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "카드대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "24시카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "장거리카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "장거리카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "신용카드대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "신용카드대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "24시신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "장거리신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "장거리신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "체크카드대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "체크카드대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "24시체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "장거리체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "장거리체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "카드결제대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "카드결제대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "24시카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "24시간카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "야간카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "심야카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "새벽카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "장거리카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "장거리카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "법인카드대리운전전화예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "법인카드대리운전요금조회": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "24시법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "24시법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "24시간법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "24시간법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "야간법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "야간법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "심야법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "심야법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "새벽법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "새벽법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "장거리법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "장거리법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국카드대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국카드대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국24시카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국장거리카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국장거리카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국신용카드대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국신용카드대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국24시신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국장거리신용카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국장거리신용카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국체크카드대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국체크카드대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국24시체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국장거리체크카드대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국장거리체크카드대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국카드결제대리운전전화예약": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국카드결제대리운전요금조회": [
  "daeri",
  "/service/card-daeri/#card-daeri-phone-booking-20261214"
 ],
 "전국24시카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국24시간카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국야간카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국심야카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국새벽카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-night-booking-20261216"
 ],
 "전국장거리카드결제대리운전": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국장거리카드결제대리운전예약": [
  "daeri",
  "/service/card-daeri/#card-long-booking-20261216"
 ],
 "전국법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국법인카드대리운전전화예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국법인카드대리운전요금조회": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국24시법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국24시법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국24시간법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국24시간법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국야간법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국야간법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국심야법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국심야법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국새벽법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국새벽법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국장거리법인카드대리운전": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ],
 "전국장거리법인카드대리운전예약": [
  "daeri",
  "/service/corporate/#corporate-card-daeri-20261210"
 ]
});
function resolve(q,service){const key=String(q||'').normalize('NFKC').replace(/\s+/g,'');const match=Object.hasOwn(cardTerms,key)?cardTerms[key]:Object.hasOwn(terms,key)?terms[key]:null;if(!match)return null;const [kind,target]=match;return service&&service!==kind?null:target;}
module.exports={terms,cardTerms,resolve};
