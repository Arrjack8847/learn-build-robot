export const ALLOWED_HOURS=Object.freeze([10,11,13,14,15,16,17,19,20,21]);
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const rev=x=>x===null||typeof x==="string"&&/^[-a-zA-Z0-9_]{16,128}$/.test(x);
export const validOperatingWeek=w=>Array.isArray(w)&&w.length===7&&w.every(a=>Array.isArray(a)&&a.length<=ALLOWED_HOURS.length&&a.every((h,i)=>ALLOWED_HOURS.includes(h)&&(i===0||h>a[i-1])));
export function validCentreHoursCommand(c){return c?.action==="centre-hours"?exact(c,["action"]):c?.action==="centre-hours-save"&&exact(c,["action","revision","week"])&&rev(c.revision)&&validOperatingWeek(c.week);}
export function validCentreHoursResponse(c,r){
 const x=r?.hours;
 return validCentreHoursCommand(c)&&exact(r,["ok","status","hours"])&&r.ok===true&&r.status==="CENTRE_HOURS"&&exact(x,["policy","timeZone","allowedHours","week","revision","updatedAt","observedAt","canEdit"])&&x.policy==="centre-weekly-hours-v1"&&x.timeZone==="Asia/Kuala_Lumpur"&&JSON.stringify(x.allowedHours)===JSON.stringify(ALLOWED_HOURS)&&validOperatingWeek(x.week)&&rev(x.revision)&&Number.isSafeInteger(x.observedAt)&&x.observedAt>0&&(x.revision===null?x.updatedAt===null:Number.isSafeInteger(x.updatedAt)&&x.updatedAt>0&&x.updatedAt<=x.observedAt)&&typeof x.canEdit==="boolean"&&(c.action!=="centre-hours-save"||x.canEdit&&JSON.stringify(x.week)===JSON.stringify(c.week));
}
export async function centreHours(c,request=fetch,signal){if(!validCentreHoursCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validCentreHoursResponse(c,x)?x:{ok:false,status:typeof x?.status==="string"?x.status:"HOURS_UNAVAILABLE"};}catch{return {ok:false,status:"HOURS_UNAVAILABLE"};}}
