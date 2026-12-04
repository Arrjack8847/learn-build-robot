const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const id=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>0&&x<=8640000000000000;
const generation=x=>Number.isInteger(x)&&x>=0&&x<=20;
const slot=x=>exact(x,["startAt","endAt"])&&time(x.startAt)&&x.endAt===x.startAt+3600000;
const session=x=>exact(x,["id","day","startAt","endAt","openedAt","closedAt","staffId","codeGeneration"])&&id(x.id)&&id(x.staffId)&&typeof x.day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.day)&&time(x.startAt)&&x.endAt===x.startAt+3600000&&time(x.openedAt)&&x.openedAt>=x.startAt&&x.openedAt<x.endAt&&(x.closedAt===null||time(x.closedAt)&&x.closedAt>=x.openedAt&&x.closedAt<=x.endAt)&&generation(x.codeGeneration);
export const classroomErrors=["CLASSROOM_CHANGED","CLASSROOM_NOT_CURRENT","CLASSROOM_UNAVAILABLE","CLASSROOM_CODE_CHANGED","CLASSROOM_CODE_LIMIT","CLASSROOM_CODE_UNAVAILABLE","COMMIT_UNCONFIRMED","ADMIN_ACCESS_REQUIRED","ADMIN_CONNECTION_REQUIRED","ADMIN_OVERVIEW_UNAVAILABLE","INVALID_INPUT"];
export function validClassroomCommand(c){
 switch(c?.action){case "classroom-capacity":return exact(c,["action","startAt","limit","expectedRevision","expectedLimit"])&&time(c.startAt)&&[c.limit,c.expectedLimit].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000)&&(c.expectedRevision===null||id(c.expectedRevision));case "classroom-status":return exact(c,["action"]);case "classroom-open":return exact(c,["action","startAt"])&&time(c.startAt);case "classroom-close":return exact(c,["action","sessionId"])&&id(c.sessionId);case "classroom-issue":return exact(c,["action","sessionId","expectedGeneration"])&&id(c.sessionId)&&generation(c.expectedGeneration);default:return false;}
}
export function validClassroomResponse(c,r){
 if(!validClassroomCommand(c)||r?.ok!==true)return false;
 if(c.action==="classroom-capacity")return exact(r,["ok","status","startAt","limit","revision"])&&r.status==="CLASSROOM_CAPACITY_SAVED"&&r.startAt===c.startAt&&r.limit===c.limit&&(c.limit===c.expectedLimit?r.revision===c.expectedRevision:id(r.revision)&&r.revision!==c.expectedRevision);
 if(c.action==="classroom-open")return r.status==="CLASSROOM_OPEN"&&session(r.session)&&r.session.startAt===c.startAt&&r.session.closedAt===null&&(exact(r,["ok","status","session"])||exact(r,["ok","status","session","code","expiresAt"])&&r.session.codeGeneration>0&&typeof r.code==="string"&&/^\d{6}$/.test(r.code)&&r.expiresAt===r.session.endAt);
 if(c.action==="classroom-close")return exact(r,["ok","status","session"])&&r.status==="CLASSROOM_CLOSED"&&session(r.session)&&r.session.id===c.sessionId&&r.session.closedAt!==null;
 if(c.action==="classroom-issue")return exact(r,["ok","status","session","code","expiresAt"])&&r.status==="CLASSROOM_CODE_ISSUED"&&session(r.session)&&r.session.id===c.sessionId&&r.session.closedAt===null&&r.session.codeGeneration===c.expectedGeneration+1&&typeof r.code==="string"&&/^\d{6}$/.test(r.code)&&r.expiresAt===r.session.endAt;
 const extended=Object.hasOwn(r,"capacity"),closure=Object.hasOwn(r,"lastClosure"),editable=Object.hasOwn(r,"capacityRevision");
 const fields=["ok","status","observedAt","slot","session","items",...(extended?["capacity"]:[]),...(closure?["lastClosure"]:[]),...(editable?["capacityRevision"]:[])];
 if(!exact(r,fields)||r.status!=="ADMIN_CLASSROOM"||!time(r.observedAt)||!(r.slot===null||slot(r.slot)&&r.observedAt>=r.slot.startAt&&r.observedAt<r.slot.endAt)||!(r.session===null||session(r.session)&&r.slot&&r.session.startAt===r.slot.startAt&&r.session.closedAt===null&&r.session.openedAt<=r.observedAt)||!Array.isArray(r.items)||r.items.length>(extended?1000:5)||(!r.slot&&r.items.length))return false;
 if(editable&&(!extended||!(r.capacityRevision===null||id(r.capacityRevision))||!r.slot&&r.capacityRevision!==null))return false;
 if(closure&&r.lastClosure!==null){
  const v=r.lastClosure;
  if(!exact(v,["sessionId","startAt","endAt","closedAt","reason","recorded","unconfirmed","released","noShows","excused"])||!id(v.sessionId)||!time(v.startAt)||v.endAt!==v.startAt+3600000||!time(v.closedAt)||v.closedAt<v.startAt||v.closedAt>v.endAt||v.closedAt>r.observedAt||v.reason!==(v.closedAt===v.endAt?"expired":"manual")||![v.recorded,v.unconfirmed,v.released,v.noShows,v.excused].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000)||r.session?.id===v.sessionId)return false;
 }
 if(extended){
  const v=r.capacity,active=r.items.filter(x=>x?.status!=="reservation-released");
  if(r.slot===null?v!==null:(!exact(v,["limit","occupied","available","reserved","present","released","graceEndsAt"])||![v.limit,v.occupied,v.available,v.reserved,v.present,v.released].every(n=>Number.isSafeInteger(n)&&n>=0)||v.limit>1000||v.occupied>1000||v.occupied>v.limit&&!(editable&&id(r.capacityRevision))||v.available>Math.max(0,v.limit-v.occupied)||active.length>v.occupied||v.reserved!==active.filter(x=>["booked","held-unpaid"].includes(x?.status)).length||v.present!==active.filter(x=>x?.status==="attended").length||v.released!==r.items.length-active.length||v.graceEndsAt!==(r.session?Math.min(r.session.endAt,r.session.openedAt+900000):null)))return false;
 }
 return new Set(r.items.map(x=>x?.bookingId)).size===r.items.length&&r.items.every(x=>exact(x,["bookingId","studentId","name","status","checkedInAt"])&&id(x.bookingId)&&typeof x.studentId==="string"&&/^qa-j2-[a-f0-9]{64}$/.test(x.studentId)&&(x.name===null||typeof x.name==="string"&&x.name.length>0&&x.name.length<=120)&&(extended?["booked","attended","checked-out","held-unpaid","no-show","excused","reservation-released"]:["booked","attended","checked-out","held-unpaid","no-show","excused"]).includes(x.status)&&(x.status!=="reservation-released"||x.checkedInAt===null)&&(x.checkedInAt===null||time(x.checkedInAt)&&x.checkedInAt>=r.slot.startAt&&x.checkedInAt<=r.observedAt&&x.checkedInAt<r.slot.endAt));
}
export async function adminClassroom(c,request=fetch,signal){
 if(!validClassroomCommand(c))return {ok:false,status:"INVALID_INPUT"};
 try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validClassroomResponse(c,x)?x:{ok:false,status:classroomErrors.includes(x?.status)?x.status:"CLASSROOM_UNAVAILABLE"};}catch{return {ok:false,status:"CLASSROOM_UNAVAILABLE"};}
}
