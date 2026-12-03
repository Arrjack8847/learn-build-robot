import {BADGES} from "./achievement-badges.mjs";
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<8640000000000000,level=x=>typeof x==="string"&&/^[1-6]$/.test(x),project=x=>typeof x==="string"&&/^[a-z0-9-]{1,128}$/.test(x);
export function validNotificationCentre(r){
 if(!exact(r,["policy","observedAt","preferences","total","unread","items"])||r.policy!=="student-notification-centre-v1"||!stamp(r.observedAt)||!exact(r.preferences,["academic","reminder"])||typeof r.preferences.academic!=="boolean"||typeof r.preferences.reminder!=="boolean"||!Number.isSafeInteger(r.total)||r.total<0||!Array.isArray(r.items)||r.items.length!==Math.min(100,r.total))return false;
 const ids=new Set();let prev=Infinity;
 for(const n of r.items){
  if(!exact(n,["id","category","kind","at","subject","targetAt","amountMinor","xp","read"])||typeof n.id!=="string"||!/^[a-f0-9]{64}$/.test(n.id)||ids.has(n.id)||!stamp(n.at)||n.at>r.observedAt||n.at>prev||typeof n.read!=="boolean")return false;
  const ordinary=n.subject===null&&n.xp===0&&n.amountMinor===0&&stamp(n.targetAt);
  let ok=false;
  if(n.category==="booking")ok=ordinary&&["booking-confirmed","booking-rescheduled","booking-cancelled","waitlist-accepted"].includes(n.kind);
  else if(n.category==="reminder")ok=r.preferences.reminder&&ordinary&&n.kind==="session-upcoming"&&n.targetAt>r.observedAt&&n.targetAt-r.observedAt<=86400000&&n.at>=n.targetAt-86400000;
  else if(n.category==="membership"){const d=n.targetAt-r.observedAt;ok=ordinary&&n.kind===(d<=0?"membership-expired":d<=86400000?"membership-urgent":d<=7*86400000?"membership-expiring":"");}
  else if(n.category==="payment")ok=n.subject===null&&n.xp===0&&n.amountMinor===36000&&stamp(n.targetAt)&&n.targetAt>n.at&&["payment-initial","payment-renewal"].includes(n.kind);
  else if(n.category==="academic"&&r.preferences.academic&&n.targetAt===null&&n.amountMinor===0){
   if(n.kind==="quiz"||n.kind==="practical")ok=project(n.subject)&&n.xp===(n.kind==="quiz"?10:30);
   else if(n.kind==="final")ok=level(n.subject)&&n.xp===100;
   else if(n.kind==="badge")ok=BADGES.some(b=>b.id===n.subject)&&n.xp===0;
   else if(n.kind==="level")ok=level(n.subject)&&n.xp===0;
   else if(n.kind==="course")ok=n.subject===null&&n.xp===0;
  }
  if(!ok)return false;ids.add(n.id);prev=n.at;
 }
 return r.unread===r.items.filter(n=>!n.read).length;
}
