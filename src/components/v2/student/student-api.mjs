import {v2Fetch} from '../runtime-transport.mjs';
import {academicInput,academicReceipt,isAcademicOperation} from './academic-mutation.mjs';
// V2.1 browser transport. No service implementation, credentials storage or fallback.
const token=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=="absent";
const instant=x=>Number.isSafeInteger(x)&&x>=0;
const readPaths=new Set(["student/dashboard","booking/slots","learning/grant","registration/status"]);
const keys={"booking/create":"slotId","booking/cancel":"bookingId","booking/waitlist/join":"slotId","booking/waitlist/accept":"offerId","learning/start":"grantId"};
export function createStudentClient(fetcher=v2Fetch,newId=()=>globalThis.crypto.randomUUID(),journal,mode="verified",academicMounted=false){
 // Only an explicitly injected QA transport may accept fixture receipts. No
 // browser route, URL parameter or default fetch can enable this mode.
 if(mode!=="verified"&&(mode!=="isolated-fixture"||fetcher===globalThis.fetch))throw Error("INVALID_SCOPE");
 const expectedSource=mode==="isolated-fixture"?"fixture":"verified";
 const pending=new Map();
 // Journal stores only recovery hints. It never supplies identity, permission,
 // payload or evidence of a committed effect. Server status is authoritative.
 let journalFault=false;
 function journalState(){
  if(journalFault)return "unavailable";
  if(journal){
   try{
    const raw=journal.read();
    if(raw===null){if(pending.size)throw Error("JOURNAL_MISSING");}
    else{
     const record=JSON.parse(raw);
     if(!record||Array.isArray(record)||Object.keys(record).length!==2||!(Object.hasOwn(keys,record.operation)||isAcademicOperation(record.operation))||!token(record.requestId))throw Error("JOURNAL_INVALID");
     const existing=pending.values().next().value;
     if(existing&&(existing.operation!==record.operation||existing.requestId!==record.requestId))throw Error("JOURNAL_CHANGED");
     pending.set(record.requestId,{operation:record.operation,requestId:record.requestId});
    }
   }catch{journalFault=true;return "unavailable";}
  }
  return pending.size?"pending":"ready";
 }
 function persist(record){
  if(!journal)return true;
  try{
   const raw=record===null?null:JSON.stringify(record);
   journal.write(raw);
   if(journal.read()!==raw)throw Error("JOURNAL_UNCONFIRMED");
   return true;
  }catch{journalFault=true;return false;}
 }
 function settle(requestId){
  // A late receipt for an older command cannot clear a newer recovery record.
  if(!pending.has(requestId)||journalState()!=="pending")return false;
  if(!persist(null))return false;
  pending.delete(requestId);
  return true;
 }
 async function request(path,method,body,signal){
  const auth=path==="auth/sign-in"||path==="auth/sign-out",id=auth?newId():null;
  if(auth&&!token(id))throw Error("INVALID_INPUT");
  const response=await fetcher("/api/v2/"+path,{method,credentials:"same-origin",cache:"no-store",redirect:"error",headers:{Accept:"application/json",...(method==="POST"?{"Content-Type":"application/json"}:{}),...(auth?{"X-STEM-Student-Auth":"1","Idempotency-Key":id}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal});
  if(!response.headers.get("content-type")?.toLowerCase().includes("application/json"))throw Error("UNAVAILABLE");
  const reply=await response.json();
  if(!reply||typeof reply.ok!=="boolean"||!token(reply.requestId)||!instant(reply.serverNow))throw Error("UNAVAILABLE");
  if(!reply.ok){if(typeof reply.code!=="string")throw Error("UNAVAILABLE");return reply;}
  if(!response.ok||!token(reply.version)||!["verified","fixture"].includes(reply.source)||!Object.hasOwn(reply,"value"))throw Error("UNAVAILABLE");
  return reply;
 }
 function read(path,signal){if(!readPaths.has(path))throw Error("INVALID_INPUT");return request(path,"GET",undefined,signal);}
 function dashboard(value,serverNow){
  const integer=n=>Number.isSafeInteger(n)&&n>=0, date=s=>typeof s==="string"&&Number.isFinite(Date.parse(s));
  const keysExact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
  if(!keysExact(value,["studentId","serverNow","profile","curriculumVersion","curriculumAssignment","capabilities","levels","totals","achievements","hasMoreAchievements","recentQuizzes","recentFinalBuilds","recentChallenges","grantStatus",...(Object.hasOwn(value??{},"membership")?["membership"]:[])])||!token(value.studentId)||value.serverNow!==serverNow||!(value.curriculumVersion===null||token(value.curriculumVersion))||typeof value.hasMoreAchievements!=="boolean"||!["none","authorized","active","expired","other-device","policy-pending"].includes(value.grantStatus))return false;
  if(Object.hasOwn(value,"membership")&&value.membership!==null){const m=value.membership;if(!keysExact(m,["id","status","startAt","endAtExclusive","version"])||!token(m.id)||m.status!=="active"||!instant(m.startAt)||!instant(m.endAtExclusive)||m.startAt>serverNow||m.endAtExclusive<=serverNow||!token(m.version))return false;}
  if(!keysExact(value.profile,["studentCode","displayName","accountStatus","enrolledAt","progressVersion"])||!(value.profile.studentCode===null||token(value.profile.studentCode))||typeof value.profile.displayName!=="string"||!value.profile.displayName.trim()||typeof value.profile.accountStatus!=="string"||!(value.profile.enrolledAt===null||date(value.profile.enrolledAt))||!token(value.profile.progressVersion))return false;
  if(!keysExact(value.curriculumAssignment,["levels"])||!Array.isArray(value.curriculumAssignment.levels)||value.curriculumAssignment.levels.length!==6||!value.curriculumAssignment.levels.every((x,i)=>keysExact(x,["level","version","activities"])&&x.level===i+1&&token(x.version)&&Array.isArray(x.activities)&&x.activities.length>0&&x.activities.every(a=>(keysExact(a,["id","mode"])||keysExact(a,["id","mode","projectId"]))&&token(a.id)&&["learning","building","quiz"].includes(a.mode)&&(!Object.hasOwn(a,"projectId")||token(a.projectId)))))return false;
  if(!keysExact(value.capabilities,["challenges","achievements"])||value.capabilities.challenges!=="unavailable"||value.capabilities.achievements!=="unavailable")return false;
  if(!Array.isArray(value.levels)||value.levels.length!==6||new Set(value.levels.map(x=>x?.level)).size!==6||!value.levels.every(x=>keysExact(x,["level","status","learningCompleted","buildingCompleted","quizPassed","challengePassed"])&&Number.isInteger(x.level)&&x.level>=1&&x.level<=6&&typeof x.status==="string"&&integer(x.learningCompleted)&&integer(x.buildingCompleted)&&typeof x.quizPassed==="boolean"&&(typeof x.challengePassed==="boolean"||x.challengePassed===null)))return false;
  if(!keysExact(value.totals,["learningCompleted","buildingCompleted","quizAttempts","finalBuildAttempts","buildChallenges","achievements"])||!Object.values(value.totals).every(integer))return false;
  if(!Array.isArray(value.achievements)||value.achievements.length>50||!value.achievements.every(x=>keysExact(x,["achievementId","level","awardedAt"])&&typeof x.achievementId==="string"&&integer(x.level)&&date(x.awardedAt)))return false;
  const attempt=x=>typeof x?.projectId==="string"&&integer(x.level)&&x.level>=1&&x.level<=6&&typeof x.passed==="boolean"&&date(x.submittedAt);
  if(!Array.isArray(value.recentQuizzes)||value.recentQuizzes.length>50||!value.recentQuizzes.every(x=>attempt(x)&&keysExact(x,["projectId","level","passed","submittedAt","scorePercent"])&&Number.isFinite(x.scorePercent)&&x.scorePercent>=0&&x.scorePercent<=100))return false;
  if(!Array.isArray(value.recentFinalBuilds)||value.recentFinalBuilds.length>50||!value.recentFinalBuilds.every(x=>keysExact(x,["level","variantId","state","startedAt","deadlineAt","submittedAt","passed"])&&integer(x.level)&&x.level>=1&&x.level<=6&&token(x.variantId)&&["started","awaiting-inspection","passed","failed","expired"].includes(x.state)&&date(x.startedAt)&&date(x.deadlineAt)&&(x.submittedAt===null||date(x.submittedAt))&&typeof x.passed==="boolean"))return false;
  if(!Array.isArray(value.recentChallenges)||value.recentChallenges.length>50||!value.recentChallenges.every(x=>attempt(x)&&keysExact(x,["projectId","level","passed","submittedAt","criteriaMet","elapsedSeconds","overtimeSeconds"])&&integer(x.criteriaMet)&&integer(x.elapsedSeconds)&&integer(x.overtimeSeconds)))return false;
  return true;
 }
 async function readDashboard(signal){
  const r=await read("student/dashboard",signal);
  if(!r?.ok||r.source!==expectedSource||!dashboard(r.value,r.serverNow))throw Error("UNAVAILABLE");
  return r;
 }
 async function signIn(nickname,pin,signal){
  if(typeof nickname!=="string"||!nickname.trim()||typeof pin!=="string"||!/^[0-9]{6}$/.test(pin))throw Error("INVALID_INPUT");
  return request("auth/sign-in","POST",{nickname:nickname.trim(),pin},signal);
 }
 function signOut(signal){return request("auth/sign-out","POST",{},signal);}
 async function command(operation,id,version,signal){
  if(!Object.hasOwn(keys,operation)||!token(id)||!token(version))throw Error("INVALID_INPUT");
  if(journalState()!=="ready")throw Error("RECONCILIATION_REQUIRED");
  const requestId=newId();if(!token(requestId))throw Error("INVALID_INPUT");
  const record={operation,requestId};
  if(!persist(record))throw Error("RECONCILIATION_REQUIRED");
  pending.set(requestId,record);
  try{
   const reply=await request(operation,"POST",{requestId,expectedVersion:version,input:{[keys[operation]]:id}},signal);
   if(reply.ok&&reply.source===expectedSource&&reply.requestId===requestId&&reply.value?.status==="committed"&&token(reply.value.version)&&token(reply.value.auditRef)){if(settle(requestId))return {status:"committed",requestId};}
   if(reply.requestId===requestId&&((!reply.ok&&reply.code==="CONFLICT")||(reply.ok&&reply.source===expectedSource&&reply.value?.status==="conflict"))){if(settle(requestId))return {status:"conflict",requestId};}
  }catch{}
  return {status:"unconfirmed",requestId};
 }
 async function academicCommand(operation,input,version,signal){
  if(academicMounted!==true||!journal)throw Error("POLICY_PENDING");
  const payload=academicInput(operation,input);
  if(!payload||!token(version)||signal?.aborted)throw Error("INVALID_INPUT");
  if(journalState()!=="ready")throw Error("RECONCILIATION_REQUIRED");
  const requestId=newId();if(!token(requestId))throw Error("INVALID_INPUT");
  const record={operation,requestId};
  if(!persist(record))throw Error("RECONCILIATION_REQUIRED");
  pending.set(requestId,record);
  try{
   const reply=await request(operation,"POST",{requestId,expectedVersion:version,input:payload},signal);
   if(signal?.aborted)return {status:"unconfirmed",requestId};
   if(academicReceipt(reply,expectedSource,requestId)&&settle(requestId))return {status:"committed",requestId};
   return await reconcile(requestId,signal);
  }catch{return {status:"unconfirmed",requestId};}
 }
 async function reconcile(requestId,signal){
  if(journalState()==="unavailable")throw Error("RECONCILIATION_REQUIRED");
  const p=pending.get(requestId);if(!p)throw Error("INVALID_INPUT");
  if(isAcademicOperation(p.operation)&&(academicMounted!==true||!journal||signal?.aborted))return {status:"unconfirmed",requestId};
  const query=new URLSearchParams({operation:p.operation,requestId});
  const r=await request("commands/status?"+query,"GET",undefined,signal);
  if(isAcademicOperation(p.operation)){if(!signal?.aborted&&academicReceipt(r,expectedSource,requestId)&&settle(requestId))return {status:"committed",requestId};return {status:"unconfirmed",requestId};}
  if(r.ok&&r.source===expectedSource&&r.value?.status==="committed"&&token(r.value.version)&&token(r.value.auditRef)){if(settle(requestId))return {status:"committed",requestId};}
  return {status:"unconfirmed",requestId};
 }
 return {read,readDashboard,signIn,signOut,command,academicCommand,reconcile,journalState,pending:()=>{journalState();return Array.from(pending.values(),x=>({...x}));}};
}
export function combineReads(dashboard,slots,grant,mode="verified"){
 if(!["verified","isolated-fixture"].includes(mode))return null;
 const expectedSource=mode==="isolated-fixture"?"fixture":"verified";
 if(!dashboard?.ok||dashboard.source!==expectedSource||!token(dashboard.value?.studentId)||dashboard.value.serverNow!==dashboard.serverNow)return null;
 const v=dashboard.value;
 const slotRows=slots?.ok&&slots.source===expectedSource&&(mode==="verified"||slots.version===dashboard.version)&&Array.isArray(slots.value)?slots.value:[];
 const safeSlots=slotRows.filter(s=>token(s?.id)&&token(s.version)&&instant(s.startAt)&&instant(s.endAt)&&s.endAt-s.startAt===3600000&&["robotics","drone"].includes(s.activity)&&/^\d{4}-\d{2}-\d{2}$/.test(s.day)&&Number.isSafeInteger(s.capacity)&&s.capacity>=0&&Number.isSafeInteger(s.remaining)&&s.remaining>=0&&s.remaining<=s.capacity).map(({id,version,day,activity,startAt,capacity,remaining})=>({id,version,day,activity,startAt,capacity,remaining}));
 const g=grant?.ok&&grant.source===expectedSource&&(mode==="verified"||grant.version===dashboard.version)&&instant(grant.serverNow)&&grant.serverNow>=dashboard.serverNow?grant.value:null;
 const status=g?.status;
 // Inconsistent dashboard/grant snapshots fail closed until refresh.
 const aligned=status===v.grantStatus;
 const membership=v.membership;
 const safeGrant=aligned&&membership?.status==="active"&&g?.grant&&["authorized","active"].includes(status)&&token(g.grant.id)&&token(g.grant.version)&&instant(g.grant.startsAt)&&instant(g.grant.endsAt)&&g.grant.startsAt<=grant.serverNow&&grant.serverNow<g.grant.endsAt&&grant.serverNow>=membership.startAt&&g.grant.endsAt<=membership.endAtExclusive?{id:g.grant.id,version:g.grant.version,startsAt:g.grant.startsAt,endsAt:g.grant.endsAt}:null;
 return {slots:safeSlots,grant:safeGrant,grantStatus:safeGrant?status:status==="other-device"?"other-device":status==="policy-pending"||status==="authorized"||status==="active"?"policy-pending":status==="expired"?"expired":v.grantStatus==="none"?"none":"policy-pending",grantServerNow:grant?.ok&&instant(grant.serverNow)?grant.serverNow:dashboard.serverNow};
}
