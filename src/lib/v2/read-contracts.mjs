// V2.1 additive projections: server-only inputs; no provider or route activation.
import {isVersion,principalScope,learningBoundary} from './contracts.mjs';
const id=x=>isVersion(x)&&x!=='absent';
const time=x=>Number.isSafeInteger(x)&&x>=0;
const count=x=>Number.isSafeInteger(x)&&x>=0;
const activity=x=>x==='robotics'||x==='drone';
const fail=()=>{throw Error('INVALID_PROJECTION');};
export function slotView(row){
 if(!row||!id(row.id)||!activity(row.activity)||!time(row.startAt)||!time(row.endAt)||row.endAt-row.startAt!==3600000||!/^\d{4}-\d{2}-\d{2}$/.test(row.day)||!id(row.settingsVersion)||!id(row.version)||!count(row.capacity)||!count(row.remaining)||row.remaining>row.capacity)fail();
 return {id:row.id,activity:row.activity,day:row.day,startAt:row.startAt,endAt:row.endAt,capacity:row.capacity,remaining:row.remaining,settingsVersion:row.settingsVersion,version:row.version};
}
export function offerView(principal,row,slot,now){
 const p=principalScope(principal,'student');
 if(!p||!row||row.studentId!==p.studentId||!id(row.id)||!id(row.version)||!time(now)||!['waiting','offered','expired','accepted'].includes(row.status)||row.slotId!==slot?.id)fail();
 const s=slotView(slot);
 if(row.status==='offered'&&(!time(row.expiresAt)||row.expiresAt>now+1800000))fail();
 if(row.expiresAt!==null&&!time(row.expiresAt))fail();
 return {id:row.id,slotId:s.id,activity:s.activity,startAt:s.startAt,endAt:s.endAt,status:row.status==='offered'&&row.expiresAt<=now?'expired':row.status,expiresAt:row.expiresAt,version:row.version};
}
export function grantView(context){
 const status=learningBoundary(context);
 if(!['active','authorized'].includes(status))return {status,grant:null};
 const {grant,membership,now}=context;
 const endsAt=Math.min(grant.endsAt,membership.endAtExclusive);
 if(!id(grant.id)||!id(grant.version)||!time(endsAt)||endsAt<=now)return {status:'expired',grant:null};
 return {status,grant:{id:grant.id,version:grant.version,startsAt:grant.startsAt,endsAt}};
}
export function registrationView(principal,row,now){
 const p=principalScope(principal,'parent');
 if(!p||!row||row.parentId!==p.parentId||!id(row.id)||!id(row.version)||!time(now)||!time(row.expiresAt)||!['open','complete','expired','review'].includes(row.state)||!['verified','pending'].includes(row.consent)||!['unpaid','pending','verified'].includes(row.payment))fail();
 const state=row.state==='review'||row.state==='complete'?row.state:now>=row.expiresAt?'expired':row.state;
 if(state==='complete'&&(row.consent!=='verified'||row.payment!=='verified'))fail();
 return {id:row.id,version:row.version,state,consent:row.consent,payment:row.payment,expiresAt:row.expiresAt};
}
// A status lookup is read-only and scoped by authenticated principal + operation + request ID.
// No unknown, missing, or payload-mismatched result authorizes replay.
export function commandStatus(principal,record,operation,requestId){
 const role=principal?.role,p=principalScope(principal,role);
 if(!p||!id(requestId)||typeof operation!=='string'||!operation)return {status:'unconfirmed'};
 const actorId=p.studentId??p.parentId??p.actorId;
 if(!record||record.actorId!==actorId||record.role!==role||record.operation!==operation||record.requestId!==requestId)return {status:'unconfirmed'};
 if(record.status==='committed'&&id(record.version)&&id(record.auditRef))return {status:'committed',version:record.version,auditRef:record.auditRef};
 return {status:'unconfirmed'};
}
