const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v)),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{16,128}$/.test(x),nick=x=>typeof x==="string"&&/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(x),reason=x=>typeof x==="string"&&x.trim()===x&&x.length>=3&&x.length<=200&&!/[\x00-\x1f\x7f]/.test(x),stamp=x=>Number.isSafeInteger(x)&&x>0&&x<8640000000000000-28800000;
export const HOURS=[10,11,13,14,15,16,17,19,20,21];
const qaNoon=(day,hour)=>day==="2026-12-04"&&hour===12;
function dayStart(d){if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d))return NaN;const t=Date.parse(d+"T00:00:00+08:00");return Number.isFinite(t)&&t>=0&&new Date(t+28800000).toISOString().slice(0,10)===d?t:NaN;}
export function validManualBookingCommand(c){
 if(!nick(c?.nickname))return false;
 if(c.action==="manual-booking-context")return exact(c,["action","nickname"]);
 const move=c.action==="manual-booking-reschedule";
 return (move||c.action==="manual-booking-create")&&exact(c,["action","nickname","day","hour","requestId","reason",...(move?["bookingId","revision"]:[])])&&Number.isFinite(dayStart(c.day))&&(HOURS.includes(c.hour)||!move&&qaNoon(c.day,c.hour))&&id(c.requestId)&&reason(c.reason)&&(!move||id(c.bookingId)&&id(c.revision));
}
const validSlot=b=>Number.isFinite(dayStart(b.day))&&stamp(b.startAt)&&(HOURS.includes((b.startAt-dayStart(b.day))/3600000)||qaNoon(b.day,(b.startAt-dayStart(b.day))/3600000))&&b.endAt===b.startAt+3600000;
export function validManualBookingResponse(c,r){
 if(!validManualBookingCommand(c)||r?.ok!==true)return false;
 if(c.action==="manual-booking-context"){
 const s=r.student;
 return exact(r,["ok","status","student","membershipStatus","expiresAt","observedAt","bookings"])&&r.status==="MANUAL_BOOKING_CONTEXT"&&exact(s,["accountId","nickname","registeredAt"])&&/^s1-[a-f0-9]{64}$/.test(s.accountId)&&nick(s.nickname)&&s.nickname.toLowerCase()===c.nickname.toLowerCase()&&stamp(s.registeredAt)&&stamp(r.observedAt)&&s.registeredAt<=r.observedAt&&["active","expired","not_enrolled"].includes(r.membershipStatus)&&(r.membershipStatus==="not_enrolled"?r.expiresAt===null:stamp(r.expiresAt)&&(r.membershipStatus==="active"?r.expiresAt>r.observedAt:r.expiresAt<=r.observedAt))&&Array.isArray(r.bookings)&&r.bookings.length<=7&&new Set(r.bookings.map(b=>b.bookingId)).size===r.bookings.length&&r.bookings.every(b=>exact(b,["bookingId","revision","day","startAt","endAt","canReschedule"])&&id(b.bookingId)&&id(b.revision)&&validSlot(b)&&b.startAt>r.observedAt&&b.canReschedule===(b.startAt-r.observedAt>=7200000));
 }
 const b=r.booking;
 return exact(r,["ok","status","booking"])&&r.status==="ALREADY_COMMITTED"&&exact(b,["bookingId","day","startAt","endAt","activity","bookingStatus"])&&id(b.bookingId)&&b.activity==="robotics"&&b.day===c.day&&b.startAt===dayStart(c.day)+c.hour*3600000&&validSlot(b)&&["booked","cancelled","attended","checked-out","no-show","excused","held-unpaid"].includes(b.bookingStatus)&&(c.action!=="manual-booking-reschedule"||b.bookingId!==c.bookingId);
}
export async function manualBooking(c,request=fetch,signal){if(!validManualBookingCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validManualBookingResponse(c,x)?x:{ok:false,status:typeof x?.status==="string"&&!x.ok?x.status:"MANUAL_BOOKING_UNAVAILABLE"};}catch{return {ok:false,status:"MANUAL_BOOKING_UNAVAILABLE"};}}
