import {ALLOWED_HOURS,validOperatingWeek} from "./centre-hours.mjs";
import {validClosureDay} from "./centre-closures.mjs";
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const id=x=>typeof x==="string"&&/^[-a-zA-Z0-9_]{16,128}$/.test(x),rev=x=>x===null||id(x),name=x=>typeof x==="string"&&/^QA [A-Za-z][A-Za-z0-9 _-]{1,39}$/.test(x)&&x.trim()===x;
const fields=x=>name(x.name)&&["lead","assistant"].includes(x.role)&&typeof x.active==="boolean"&&validOperatingWeek(x.week);
const slot=x=>validClosureDay(x.day)&&ALLOWED_HOURS.includes(x.hour);
export function validInstructorCommand(c){
 if(c?.action==="instructors")return exact(c,["action"]);
 if(c?.action==="instructor-save")return exact(c,["action","revision","id","name","role","active","week"])&&rev(c.revision)&&rev(c.id)&&fields(c);
 if(c?.action==="instructor-assign")return exact(c,["action","revision","day","hour","instructorId"])&&rev(c.revision)&&slot(c)&&id(c.instructorId);
 return c?.action==="instructor-unassign"&&exact(c,["action","revision","day","hour"])&&rev(c.revision)&&slot(c);
}
export function validInstructorResponse(c,r){
 const x=r?.roster;
 if(!validInstructorCommand(c)||!exact(r,["ok","status","roster"])||r.ok!==true||r.status!=="INSTRUCTORS"||!exact(x,["policy","timeZone","allowedHours","revision","observedAt","canEdit","profiles","assignments"])||x.policy!=="qa-instructor-roster-v1"||x.timeZone!=="Asia/Kuala_Lumpur"||JSON.stringify(x.allowedHours)!==JSON.stringify(ALLOWED_HOURS)||!rev(x.revision)||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||x.observedAt>8640000000000000-28800000||typeof x.canEdit!=="boolean"||!Array.isArray(x.profiles)||x.profiles.length>30||!x.profiles.every(p=>exact(p,["id","name","role","active","week"])&&id(p.id)&&fields(p))||new Set(x.profiles.map(p=>p.id)).size!==x.profiles.length||new Set(x.profiles.map(p=>p.name.toLowerCase())).size!==x.profiles.length||!Array.isArray(x.assignments)||x.assignments.length>300)return false;
 const today=new Date(x.observedAt+28800000).toISOString().slice(0,10);
 if(!x.assignments.every(a=>exact(a,["day","hour","instructorId"])&&slot(a)&&a.day>=today&&x.profiles.some(p=>p.id===a.instructorId))||new Set(x.assignments.map(a=>a.day+"/"+a.hour)).size!==x.assignments.length)return false;
 if(c.action==="instructors")return true;
 if(!x.canEdit)return false;
 if(c.action==="instructor-save")return x.profiles.some(p=>(c.id===null||p.id===c.id)&&p.name===c.name&&p.role===c.role&&p.active===c.active&&JSON.stringify(p.week)===JSON.stringify(c.week));
 const a=x.assignments.find(a=>a.day===c.day&&a.hour===c.hour);return c.action==="instructor-assign"?a?.instructorId===c.instructorId:!a;
}
export async function instructors(c,request=fetch,signal){if(!validInstructorCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validInstructorResponse(c,x)?x:{ok:false,status:typeof x?.status==="string"?x.status:"INSTRUCTORS_UNAVAILABLE"};}catch{return {ok:false,status:"INSTRUCTORS_UNAVAILABLE"};}}
