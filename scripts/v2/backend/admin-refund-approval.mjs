// Administrative refund approval record only. No refund execution or eligibility default.
import {randomUUID} from 'node:crypto';
const op='admin/refund/approve';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const time=x=>Number.isSafeInteger(x)&&x>0;
const fail=code=>({ok:false,code});
const allowed=p=>p?.role==='admin'&&token(p.actorId)&&token(p.version)&&Array.isArray(p.permissions)&&['admin:module:payments:read','admin:module:payments:individual','payment:refund'].every(x=>p.permissions.includes(x));
const same=(a,b)=>allowed(a)&&allowed(b)&&a.actorId===b.actorId&&a.version===b.version;
const receipts=(s,p,requestId)=>(s.v2Receipts??[]).filter(x=>x.role==='admin'&&x.actorId===p.actorId&&x.requestId===requestId);
const verified=(s,p,r)=>r?.op===op&&token(r.auditRef)&&r.reply?.ok===true&&token(r.reply.version)&&r.reply.value?.status==='approved-pending-policy'&&token(r.reply.value.refundId)&&s.audit.filter(a=>a.id===r.auditRef&&a.actorId===p.actorId&&a.role==='admin'&&a.action===op&&a.requestId===r.requestId&&a.version===r.reply.version&&a.targetId===r.reply.value.refundId).length===1&&s.refunds.filter(q=>q.id===r.reply.value.refundId&&q.adminId===p.actorId).length===1;
export function createAdminRefundApproval({store,clock=Date.now,resolveAdminSnapshot,newId=randomUUID}){
 const principal=(request,s,now)=>typeof resolveAdminSnapshot==='function'?resolveAdminSnapshot(request,s,now):null;
 async function approve(request,cmd){
  if(!exact(cmd,['requestId','expectedVersion','input'])||!token(cmd.requestId)||!token(cmd.expectedVersion)||!exact(cmd.input,['paymentId','reason'])||!token(cmd.input.paymentId)||typeof cmd.input.reason!=='string'||!cmd.input.reason.trim()||cmd.input.reason.length>500)return fail('INVALID_INPUT');
  const {paymentId}=cmd.input,reason=cmd.input.reason.trim(),fingerprint=JSON.stringify([cmd.expectedVersion,paymentId,reason]);
  try{
   const snap=await store.read(),s=snap.state,now=clock(),p=principal(request,s,now);
   if(!allowed(p))return fail('FORBIDDEN');
   if(!time(now)||!token(snap.version))return fail('UNAVAILABLE');
   const prior=receipts(s,p,cmd.requestId);
   if(prior.length){const live=await store.read(),fresh=principal(request,live.state,clock());return live.version===snap.version&&same(p,fresh)&&prior.length===1&&verified(s,p,prior[0])&&prior[0].fingerprint===fingerprint?structuredClone(prior[0].reply):fail('CONFLICT');}
   if(snap.version!==cmd.expectedVersion)return fail('CONFLICT');
   const ps=s.payments.filter(q=>q.id===paymentId);
   if(ps.length!==1||ps[0].currency!=='MYR'||!Number.isSafeInteger(ps[0].amountMinor)||ps[0].amountMinor<=0||s.refunds.some(q=>q.paymentId===paymentId))return fail('CONFLICT');
   const refundId=newId(),auditRef=newId(),version=newId();
   if(![refundId,auditRef,version].every(token)||new Set([refundId,auditRef,version,snap.version]).size!==4||s.refunds.some(q=>q.id===refundId)||s.audit.some(a=>a.id===auditRef))return fail('UNAVAILABLE');
   const reply={ok:true,version,value:{refundId,status:'approved-pending-policy'}};
   s.refunds.push({id:refundId,paymentId,status:'approved-pending-policy',adminId:p.actorId,at:now,reason});
   s.audit.push({id:auditRef,actorId:p.actorId,role:'admin',action:op,requestId:cmd.requestId,targetId:refundId,reason,at:now,version});
   s.v2Receipts??=[];s.v2Receipts.push({role:'admin',actorId:p.actorId,op,requestId:cmd.requestId,fingerprint,reply,auditRef});
   const saved=await store.compareAndSet(snap.version,s,version,current=>same(p,principal(request,current,clock()))&&receipts(current,p,cmd.requestId).length===0&&!current.refunds.some(q=>q.paymentId===paymentId));
   return saved?.status==='committed'&&saved.version===version?reply:fail(saved?.status==='conflict'?'CONFLICT':'RECONCILIATION_REQUIRED');
  }catch{return fail('RECONCILIATION_REQUIRED');}
 }
 async function status(request,requestId){
  if(!token(requestId))return {status:'unconfirmed'};
  try{const snap=await store.read(),p=principal(request,snap.state,clock());if(!allowed(p))return {status:'unconfirmed'};const hits=receipts(snap.state,p,requestId);if(hits.length!==1||!verified(snap.state,p,hits[0]))return {status:'unconfirmed'};const live=await store.read();return live.version===snap.version&&same(p,principal(request,live.state,clock()))?{status:'committed',version:hits[0].reply.version,auditRef:hits[0].auditRef}:{status:'unconfirmed'};}catch{return {status:'unconfirmed'};}
 }
 return {approve,status};
}
