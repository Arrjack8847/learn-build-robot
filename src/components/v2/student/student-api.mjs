// V2.1 browser transport. No service implementation, credentials storage or fallback.
const token=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=="absent";
const instant=x=>Number.isSafeInteger(x)&&x>=0;
const readPaths=new Set(["student/dashboard","booking/slots","learning/grant","registration/status"]);
const keys={"booking/create":"slotId","booking/cancel":"bookingId","booking/waitlist/join":"slotId","booking/waitlist/accept":"offerId","learning/start":"grantId"};
export function createStudentClient(fetcher=globalThis.fetch,newId=()=>globalThis.crypto.randomUUID()){
 const pending=new Map();
 async function request(path,method,body,signal){
  const response=await fetcher("/api/v2/"+path,{method,credentials:"same-origin",cache:"no-store",redirect:"error",headers:{Accept:"application/json",...(method==="POST"?{"Content-Type":"application/json"}:{}),...(path==="auth/sign-in"||path==="auth/sign-out"?{"X-STEM-Student-Auth":"1"}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal});
  if(!response.headers.get("content-type")?.toLowerCase().includes("application/json"))throw Error("UNAVAILABLE");
  const reply=await response.json();
  if(!reply||typeof reply.ok!=="boolean"||!token(reply.requestId)||!instant(reply.serverNow))throw Error("UNAVAILABLE");
  if(!reply.ok){if(typeof reply.code!=="string")throw Error("UNAVAILABLE");return reply;}
  if(!response.ok||!token(reply.version)||!["verified","fixture"].includes(reply.source)||!Object.hasOwn(reply,"value"))throw Error("UNAVAILABLE");
  return reply;
 }
 function read(path,signal){if(!readPaths.has(path))throw Error("INVALID_INPUT");return request(path,"GET",undefined,signal);}
 async function signIn(nickname,pin,signal){
  if(typeof nickname!=="string"||!nickname.trim()||typeof pin!=="string"||!/^[0-9]{6}$/.test(pin))throw Error("INVALID_INPUT");
  return request("auth/sign-in","POST",{nickname:nickname.trim(),pin},signal);
 }
 function signOut(signal){return request("auth/sign-out","POST",{},signal);}
 async function command(operation,id,version,signal){
  if(!Object.hasOwn(keys,operation)||!token(id)||!token(version))throw Error("INVALID_INPUT");
  if(pending.size)throw Error("RECONCILIATION_REQUIRED");
  const requestId=newId();if(!token(requestId))throw Error("INVALID_INPUT");
  const record={operation,requestId};
  pending.set(requestId,record);
  try{
   const reply=await request(operation,"POST",{requestId,expectedVersion:version,input:{[keys[operation]]:id}},signal);
   if(reply.ok&&reply.source==="verified"&&reply.requestId===requestId&&reply.value?.status==="committed"&&token(reply.value.version)&&token(reply.value.auditRef)){pending.delete(requestId);return {status:"committed",requestId};}
   if(reply.requestId===requestId&&((!reply.ok&&reply.code==="CONFLICT")||(reply.ok&&reply.source==="verified"&&reply.value?.status==="conflict"))){pending.delete(requestId);return {status:"conflict",requestId};}
  }catch{}
  return {status:"unconfirmed",requestId};
 }
 async function reconcile(requestId,signal){
  const p=pending.get(requestId);if(!p)throw Error("INVALID_INPUT");
  const query=new URLSearchParams({operation:p.operation,requestId});
  const r=await request("commands/status?"+query,"GET",undefined,signal);
  if(r.ok&&r.source==="verified"&&r.value?.status==="committed"&&token(r.value.version)&&token(r.value.auditRef)){pending.delete(requestId);return {status:"committed",requestId};}
  return {status:"unconfirmed",requestId};
 }
 return {read,signIn,signOut,command,reconcile,pending:()=>Array.from(pending.values(),x=>({...x}))};
}
export function combineReads(dashboard,slots,grant){
 if(!dashboard?.ok||dashboard.source!=="verified"||!token(dashboard.value?.studentId)||dashboard.value.serverNow!==dashboard.serverNow)return null;
 const v=dashboard.value;
 const slotRows=slots?.ok&&slots.source==="verified"&&Array.isArray(slots.value)?slots.value:[];
 const safeSlots=slotRows.filter(s=>token(s?.id)&&token(s.version)&&instant(s.startAt)&&instant(s.endAt)&&s.endAt-s.startAt===3600000&&["robotics","drone"].includes(s.activity)&&/^\d{4}-\d{2}-\d{2}$/.test(s.day)&&Number.isSafeInteger(s.capacity)&&s.capacity>=0&&Number.isSafeInteger(s.remaining)&&s.remaining>=0&&s.remaining<=s.capacity).map(({id,version,day,activity,startAt,capacity,remaining})=>({id,version,day,activity,startAt,capacity,remaining}));
 const g=grant?.ok&&grant.source==="verified"&&instant(grant.serverNow)&&grant.serverNow>=dashboard.serverNow?grant.value:null;
 const status=g?.status;
 // Inconsistent dashboard/grant snapshots fail closed until refresh.
 const aligned=status===v.grantStatus;
 const membership=v.membership;
 const safeGrant=aligned&&membership?.status==="active"&&g?.grant&&["authorized","active"].includes(status)&&token(g.grant.id)&&token(g.grant.version)&&instant(g.grant.startsAt)&&instant(g.grant.endsAt)&&g.grant.startsAt<=grant.serverNow&&grant.serverNow<g.grant.endsAt&&grant.serverNow>=membership.startAt&&g.grant.endsAt<=membership.endAtExclusive?{id:g.grant.id,version:g.grant.version,startsAt:g.grant.startsAt,endsAt:g.grant.endsAt}:null;
 return {slots:safeSlots,grant:safeGrant,grantStatus:safeGrant?status:status==="other-device"?"other-device":status==="policy-pending"||status==="authorized"||status==="active"?"policy-pending":status==="expired"?"expired":v.grantStatus==="none"?"none":"policy-pending",grantServerNow:grant?.ok&&instant(grant.serverNow)?grant.serverNow:dashboard.serverNow};
}
