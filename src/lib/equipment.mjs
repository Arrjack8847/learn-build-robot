import {ALLOWED_HOURS} from "./centre-hours.mjs";
import {validClosureDay} from "./centre-closures.mjs";
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const id=x=>typeof x==="string"&&/^[-a-zA-Z0-9_]{16,128}$/.test(x),rev=x=>x===null||id(x);
export const ASSET_KINDS=["robotics-kit","computer","workstation"],ASSET_STATUSES=["available","maintenance","retired"];
const fields=x=>typeof x.code==="string"&&/^QA-[A-Z0-9][A-Z0-9-]{1,29}$/.test(x.code)&&ASSET_KINDS.includes(x.kind)&&ASSET_STATUSES.includes(x.status);
const slot=x=>validClosureDay(x.day)&&ALLOWED_HOURS.includes(x.hour)&&id(x.assetId);
const key=x=>x.day+"/"+x.hour+"/"+x.assetId;
export function validEquipmentCommand(c){
 if(c?.action==="equipment")return exact(c,["action"]);
 if(c?.action==="equipment-save")return exact(c,["action","revision","id","code","kind","status"])&&rev(c.revision)&&rev(c.id)&&fields(c);
 return ["equipment-assign","equipment-unassign"].includes(c?.action)&&exact(c,["action","revision","day","hour","assetId"])&&rev(c.revision)&&slot(c);
}
export function validEquipmentResponse(c,r){
 const x=r?.inventory;
 if(!validEquipmentCommand(c)||!exact(r,["ok","status","inventory"])||r.ok!==true||r.status!=="EQUIPMENT"||!exact(x,["policy","timeZone","allowedHours","revision","observedAt","canEdit","assets","allocations"])||x.policy!=="qa-equipment-v1"||x.timeZone!=="Asia/Kuala_Lumpur"||JSON.stringify(x.allowedHours)!==JSON.stringify(ALLOWED_HOURS)||!rev(x.revision)||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||x.observedAt>8640000000000000-28800000||typeof x.canEdit!=="boolean"||!Array.isArray(x.assets)||x.assets.length>100||!x.assets.every(p=>exact(p,["id","code","kind","status"])&&id(p.id)&&fields(p))||new Set(x.assets.map(p=>p.id)).size!==x.assets.length||new Set(x.assets.map(p=>p.code)).size!==x.assets.length||!Array.isArray(x.allocations)||x.allocations.length>400)return false;
 const today=new Date(x.observedAt+28800000).toISOString().slice(0,10);
 if(!x.allocations.every(a=>exact(a,["day","hour","assetId"])&&slot(a)&&a.day>=today&&x.assets.some(p=>p.id===a.assetId))||new Set(x.allocations.map(key)).size!==x.allocations.length)return false;
 if(c.action==="equipment")return true;if(!x.canEdit)return false;
 if(c.action==="equipment-save")return x.assets.some(p=>(c.id===null||p.id===c.id)&&p.code===c.code&&p.kind===c.kind&&p.status===c.status);
 const exists=x.allocations.some(a=>key(a)===key(c));return c.action==="equipment-assign"?exists:!exists;
}
export async function equipment(c,request=fetch,signal){if(!validEquipmentCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validEquipmentResponse(c,x)?x:{ok:false,status:typeof x?.status==="string"?x.status:"EQUIPMENT_UNAVAILABLE"};}catch{return {ok:false,status:"EQUIPMENT_UNAVAILABLE"};}}
