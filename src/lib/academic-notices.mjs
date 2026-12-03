import {BADGES} from "./achievement-badges.mjs";
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const project=x=>typeof x==="string"&&/^[a-z0-9-]{1,128}$/.test(x),level=x=>Number.isInteger(x)&&x>=1&&x<=6;
export function validAcademicNotices(r){
 if(!exact(r,["policy","observedAt","total","items"])||r.policy!=="verified-academic-notices-v1"||!Number.isSafeInteger(r.observedAt)||r.observedAt<=0||r.observedAt>=8640000000000000||!Number.isSafeInteger(r.total)||r.total<0||!Array.isArray(r.items)||r.items.length!==Math.min(50,r.total))return false;
 const ids=new Set();let last=Infinity;
 return r.items.every(n=>{
  if(!exact(n,["id","kind","at","projectId","level","badgeId","xp"])||ids.has(n.id)||!Number.isSafeInteger(n.at)||n.at<=0||n.at>r.observedAt||n.at>last)return false;
  let ok=false;
  if(n.kind==="quiz"||n.kind==="practical")ok=project(n.projectId)&&n.level===null&&n.badgeId===null&&n.xp===(n.kind==="quiz"?10:30)&&n.id===n.kind+":"+n.projectId;
  else if(n.kind==="final")ok=project(n.projectId)&&level(n.level)&&n.badgeId===null&&n.xp===100&&n.id==="final:"+n.level;
  else if(n.kind==="badge")ok=n.projectId===null&&n.level===null&&BADGES.some(b=>b.id===n.badgeId)&&n.xp===0&&n.id==="badge:"+n.badgeId;
  else if(n.kind==="level")ok=n.projectId===null&&level(n.level)&&n.badgeId===null&&n.xp===0&&n.id==="level:"+n.level;
  else if(n.kind==="course")ok=n.projectId===null&&n.level===null&&n.badgeId===null&&n.xp===0&&n.id==="course:robot";
  if(!ok)return false;ids.add(n.id);last=n.at;return true;
 });
}
export function validAdminAcademicNoticesCommand(c){return exact(c,["action","accountId"])&&c.action==="student-academic-notices"&&/^s1-[a-f0-9]{64}$/.test(c.accountId??"");}
export function validAdminAcademicNoticesResponse(c,r){return validAdminAcademicNoticesCommand(c)&&exact(r,["ok","status","accountId","notices"])&&r.ok===true&&r.status==="ADMIN_ACADEMIC_NOTICES"&&r.accountId===c.accountId&&validAcademicNotices(r.notices);}
export async function adminAcademicNotices(accountId,request=fetch,signal){const c={action:"student-academic-notices",accountId};if(!validAdminAcademicNoticesCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminAcademicNoticesResponse(c,x)?x:{ok:false,status:"NOTICES_UNAVAILABLE"};}catch{return {ok:false,status:"NOTICES_UNAVAILABLE"};}}
