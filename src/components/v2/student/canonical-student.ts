// Type-only dependency on Agent 1's frozen V2.1 contract. The integration
// branch owns this dependency; no dispatcher or network request is mounted here.
import type {Reply,StudentDashboard,Command,MutationInputs,Rank,MutationResult} from "../../../lib/v2/contracts.mjs";
import type {TimedOffer} from "../../../lib/v2/read-contracts.mjs";
import type {StudentView} from "./StudentExperience";
import {safeNotices} from "./account-ui.mjs";
const version=(x:unknown):x is string=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const stamp=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0;
const own=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0;
type BookingOperation="booking/create"|"booking/cancel"|"booking/waitlist/join"|"booking/waitlist/accept";
export function mapDashboard(reply:Reply<StudentDashboard>,principal:string):StudentView|null{
 if(!reply.ok||!own(principal)||reply.value.studentId!==principal||!version(reply.version)||!stamp(reply.serverNow)||reply.value.serverNow!==reply.serverNow)return null;
 const v=reply.value;
 if(!Array.isArray(v.bookings)||!Array.isArray(v.waitlist)||!Array.isArray(v.achievements))return null;
 const notices=safeNotices(v.notices);if(!notices)return null;
 if(!own(v.nickname)||!["verified","fixture"].includes(reply.source)||!["ready","pending"].includes(v.bookingPolicy)||!["none","authorized","active","expired","other-device","policy-pending"].includes(v.grantStatus)||!Array.isArray(v.levels)||v.levels.length!==6||new Set(v.levels.map(l=>l.level)).size!==6||!v.levels.every(l=>Number.isInteger(l.level)&&l.level>=1&&l.level<=6&&own(l.title)&&["locked","unlocked","complete"].includes(l.status)&&Number.isSafeInteger(l.completed)&&Number.isSafeInteger(l.required)&&l.required>=0&&l.completed>=0&&l.completed<=l.required)||!v.levels.some(l=>l.level===v.currentLevel))return null;
 const m=v.membership;
 if(m&&(!version(m.id)||!version(m.version)||m.currency!=="MYR"||!stamp(m.startAt)||!stamp(m.endAtExclusive)||m.endAtExclusive<=m.startAt||!Number.isSafeInteger(m.paidPriceMinor)||m.paidPriceMinor<0||!["active","expired","suspended","pending","unavailable"].includes(m.status)))return null;
 const membership=m?.status==="active"&&(reply.serverNow<m.startAt||reply.serverNow>=m.endAtExclusive)?"expired":m?.status??"unavailable";
 // The dashboard does not contain a safe grant id/deadline. Keep the action
 // locked until the supplemental server-owned projection is available.
 const grant=v.grantStatus==="active"||v.grantStatus==="authorized"?"policy-pending":v.grantStatus;
 return {studentId:principal,nickname:v.nickname,source:reply.source,membership,grant,bookingPolicy:v.bookingPolicy,serverNow:reply.serverNow,currentLevel:v.currentLevel,
 levels:v.levels.map(l=>({level:l.level,title:l.title,status:l.status,completed:l.completed,required:l.required})),
 bookings:v.bookings.map(b=>({id:b.id,label:b.activity==="robotics"?"Robotics":"Drone",startAt:b.startAt,status:b.status,canCancel:b.canCancel,version:b.version})),
 waitlist:v.waitlist.filter(w=>w.status!=="accepted").map(w=>({id:w.id,studentId:principal,label:(w as TimedOffer).activity==="robotics"?"Robotics":(w as TimedOffer).activity==="drone"?"Drone":"Session "+w.slotId,status:w.status as "waiting"|"offered"|"expired",expiresAt:w.expiresAt,version:w.version})),
 notices:notices.map(n=>n.text),noticeRows:notices,achievements:v.achievements.map(a=>a.label),membershipEndAt:m?.endAtExclusive??null,slots:[],grantProjection:null};
}
const operationKey={ "booking/create":"slotId","booking/cancel":"bookingId","booking/waitlist/join":"slotId","booking/waitlist/accept":"offerId"} as const;
export function bookingEnvelope<K extends BookingOperation>(operation:K,id:string,expectedVersion:string,requestId:string):Command<MutationInputs[K]>|null{
 if(!Object.hasOwn(operationKey,operation)||!version(id)||!version(expectedVersion)||expectedVersion==="absent"||!version(requestId))return null;
 return {requestId,expectedVersion,input:{[operationKey[operation]]:id} as MutationInputs[K]};
}
export function safeRanks(rows:Rank[]):Rank[]{
 return rows.filter(r=>own(r.nickname)&&Number.isSafeInteger(r.rank)&&r.rank>0&&Number.isSafeInteger(r.points)&&r.points>=0).map(r=>({nickname:r.nickname,rank:r.rank,points:r.points}));
}
export function resultState(result:MutationResult|undefined):"committed"|"conflict"|"reconcile"{
 if(result?.status==="committed"&&version(result.version)&&version(result.auditRef))return "committed";
 return result?.status==="conflict"?"conflict":"reconcile";
}
