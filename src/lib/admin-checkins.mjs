import {validAdminBookingCommand} from "./admin-bookings.mjs";
const exact=(x,ks)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>0&&x<=8640000000000000;
export function validAdminCheckinCommand(c){return c?.action==="checkins"?exact(c,["action","day","page"])&&validAdminBookingCommand({...c,action:"bookings",filter:"all"}):["issue-checkin","revoke-checkin"].includes(c?.action)&&exact(c,["action","bookingId","revision"])&&id(c.bookingId)&&id(c.revision);}
export function validAdminCheckinResponse(c,x){
 if(!validAdminCheckinCommand(c)||x?.ok!==true)return false;
 if(c.action==="issue-checkin")return exact(x,["ok","status","code","expiresAt"])&&x.status==="ISSUED"&&typeof x.code==="string"&&/^\d{6}$/.test(x.code)&&time(x.expiresAt);
 if(c.action==="revoke-checkin")return exact(x,["ok","status","bookingId"])&&x.status==="CHECKIN_REVOKED"&&x.bookingId===c.bookingId;
 if(!exact(x,["ok","status","day","page","total","observedAt","canIssue","items"])||x.status!=="ADMIN_CHECKINS"||x.day!==c.day||x.page!==c.page||!time(x.observedAt)||typeof x.canIssue!=="boolean"||!Number.isSafeInteger(x.total)||x.total<0||x.total>1000||!Array.isArray(x.items)||x.items.length!==Math.min(10,Math.max(0,x.total-(c.page-1)*10)))return false;
 const base=Date.parse(c.day+"T00:00:00+08:00"),hours=[10,11,13,14,15,16,17,19,20,21];
 return new Set(x.items.map(b=>b?.bookingId)).size===x.items.length&&x.items.every(b=>exact(b,["bookingId","revision","studentId","startAt","endAt","status","codeStatus","expiresAt"])&&id(b.bookingId)&&id(b.revision)&&typeof b.studentId==="string"&&/^qa-j2-[a-f0-9]{64}$/.test(b.studentId)&&hours.some(h=>b.startAt===base+h*3600000)&&b.endAt===b.startAt+3600000&&["booked","attended","checked-out","no-show","excused","held-unpaid"].includes(b.status)&&["issued","checking","locked","redeemed","expired",null].includes(b.codeStatus)&&(b.codeStatus===null?b.expiresAt===null:time(b.expiresAt)&&b.expiresAt<=b.endAt&&b.expiresAt>b.startAt));
}
export async function adminCheckins(c,request=fetch,signal){if(!validAdminCheckinCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminCheckinResponse(c,x)?x:{ok:false,status:["ADMIN_ACCESS_REQUIRED","ADMIN_CONNECTION_REQUIRED","CHECKINS_CHANGED","CHECKIN_REFUSED","COMMIT_UNCONFIRMED"].includes(x?.status)?x.status:"CHECKINS_UNAVAILABLE"};}catch{return {ok:false,status:"CHECKINS_UNAVAILABLE"};}}

 // Display-only eligibility; Wix remains the authority for issuance.
export function checkinIssueState(row,snapshot){
 if(!snapshot?.canIssue)return {enabled:false,reason:"Staff permission required."};
 if(!["booked","attended"].includes(row.status))return {enabled:false,reason:"This reservation is not eligible for check-in."};
 if(snapshot.observedAt<row.startAt)return {enabled:false,reason:"Available when the booked session begins."};
 if(snapshot.observedAt>=row.endAt)return {enabled:false,reason:"This booked session has ended."};
 return {enabled:true,reason:"Wix will verify membership and reservation eligibility when issuing."};
}
export function nextCheckinRefreshMs(snapshot){
 const next=Math.min(...snapshot.items.flatMap(b=>[b.startAt,b.endAt,b.expiresAt]).filter(t=>typeof t==="number"&&t>snapshot.observedAt));
 return Math.min(30000,Math.max(1000,next-snapshot.observedAt));
}
