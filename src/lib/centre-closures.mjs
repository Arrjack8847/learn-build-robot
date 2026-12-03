import {ALLOWED_HOURS} from "./centre-hours.mjs";
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const rev=x=>x===null||typeof x==="string"&&/^[-a-zA-Z0-9_]{16,128}$/.test(x);
export function validClosureDay(x){if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const t=Date.parse(x+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===x;}
export const validClosedHours=x=>Array.isArray(x)&&x.length>0&&x.length<=ALLOWED_HOURS.length&&x.every((h,i)=>ALLOWED_HOURS.includes(h)&&(i===0||h>x[i-1]));
const reason=x=>typeof x==="string"&&x.length>=3&&x.length<=80&&x.trim()===x&&!/[\x00-\x1f\x7f]/.test(x);
export function validAvailabilityClosures(rows,days){return Array.isArray(rows)&&rows.length<=8&&rows.every((x,i)=>exact(x,["day","hours"])&&validClosureDay(x.day)&&days.some(d=>d.day===x.day)&&validClosedHours(x.hours)&&(i===0||x.day>rows[i-1].day));}
export function validCentreClosureCommand(c){return c?.action==="centre-closures"?exact(c,["action"]):c?.action==="centre-closure-save"?exact(c,["action","revision","day","hours","reason"])&&rev(c.revision)&&validClosureDay(c.day)&&validClosedHours(c.hours)&&reason(c.reason):c?.action==="centre-closure-remove"&&exact(c,["action","revision","day"])&&rev(c.revision)&&validClosureDay(c.day);}
export function validCentreClosureResponse(c,r){const x=r?.closures;
 if(!validCentreClosureCommand(c)||!exact(r,["ok","status","closures"])||r.ok!==true||r.status!=="CENTRE_CLOSURES"||!exact(x,["policy","timeZone","allowedHours","entries","revision","observedAt","canEdit"])||x.policy!=="centre-date-closures-v1"||x.timeZone!=="Asia/Kuala_Lumpur"||JSON.stringify(x.allowedHours)!==JSON.stringify(ALLOWED_HOURS)||!rev(x.revision)||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||x.observedAt>8640000000000000-28800000||typeof x.canEdit!=="boolean"||!Array.isArray(x.entries)||x.entries.length>120)return false;
 const today=new Date(x.observedAt+28800000).toISOString().slice(0,10);
 if(!x.entries.every((e,i)=>exact(e,["day","hours","reason"])&&validClosureDay(e.day)&&e.day>=today&&validClosedHours(e.hours)&&reason(e.reason)&&(i===0||e.day>x.entries[i-1].day)))return false;
 if(c.action==="centre-closure-save")return x.canEdit&&x.entries.some(e=>e.day===c.day&&e.reason===c.reason&&JSON.stringify(e.hours)===JSON.stringify(c.hours));
 if(c.action==="centre-closure-remove")return x.canEdit&&!x.entries.some(e=>e.day===c.day);
 return true;
}
export async function centreClosures(c,request=fetch,signal){if(!validCentreClosureCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validCentreClosureResponse(c,x)?x:{ok:false,status:typeof x?.status==="string"?x.status:"CLOSURES_UNAVAILABLE"};}catch{return {ok:false,status:"CLOSURES_UNAVAILABLE"};}}
