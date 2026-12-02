// Record independently verified completed sandbox refunds only. No refund execution or provider default.
import {randomUUID} from 'node:crypto';
const op='admin/refund/reconcile';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const fail=code=>({ok:false,code});
const time=x=>Number.isSafeInteger(x)&&x>0;
const allowed=p=>p?.role==='admin'&&token(p.actorId)&&token(p.version)&&Array.isArray(p.permissions)&&['admin:module:payments:read','admin:module:payments:individual','payment:refund','payment:refund:reconcile'].every(x=>p.permissions.includes(x));
const same=(a,b)=>allowed(a)&&allowed(b)&&a.actorId===b.actorId&&a.version===b.version;
const receipts=(s,p,id)=>(s.v2Receipts??[]).filter(q=>q.role==='admin'&&q.actorId===p.actorId&&q.requestId===id);
function approval(s,r){const rows=(s.v2Receipts??[]).filter(q=>q.op==='admin/refund/approve'&&q.role==='admin'&&q.actorId===r.adminId&&q.reply?.ok===true&&q.reply.value?.refundId===r.id&&q.reply.value?.status==='approved-pending-policy');if(rows.length!==1)return false;const q=rows[0];return s.audit.filter(a=>a.id===q.auditRef&&a.role==='admin'&&a.actorId===r.adminId&&a.action===q.op&&a.requestId===q.requestId&&a.targetId===r.id&&a.version===q.reply.version&&typeof a.reason==='string'&&a.reason.trim()).length===1;}
function validReceipt(s,p,q){return q?.op===op&&q.reply?.ok===true&&token(q.reply.version)&&q.reply.value?.status==='completed'&&s.refunds.filter(r=>r.id===q.reply.value.refundId&&r.status==='completed'&&r.evidenceRef===q.evidenceRef).length===1&&s.audit.filter(a=>a.id===q.auditRef&&a.actorId===p.actorId&&a.action===op&&a.requestId===q.requestId&&a.targetId===q.reply.value.refundId&&a.version===q.reply.version).length===1;}
export function createRefundReconciliation({scope,store,clock=Date.now,resolveAdminSnapshot,observeCompletedRefund,approveReconciliation,newId=randomUUID}){
 if(scope!=='isolated-local-test')throw Error('LOCAL_SCOPE_REQUIRED');
 async function command(request,cmd){
  if(!exact(cmd,['requestId','expectedVersion','input'])||!token(cmd.requestId)||!token(cmd.expectedVersion)||!exact(cmd.input,['refundId','reason'])||!token(cmd.input.refundId)||typeof cmd.input.reason!=='string'||!cmd.input.reason.trim()||cmd.input.reason.length>500)return fail('INVALID_INPUT');
  const {refundId}=cmd.input,reason=cmd.input.reason.trim(),fingerprint=JSON.stringify([cmd.expectedVersion,refundId,reason]);
  try{const snap=await store.read(),s=snap.state,now=clock(),p=resolveAdminSnapshot(request,s,now);if(!allowed(p))return fail('FORBIDDEN');if(!time(now)||!token(snap.version))return fail('UNAVAILABLE');
   const prior=receipts(s,p,cmd.requestId);if(prior.length){const live=await store.read();return live.version===snap.version&&same(p,resolveAdminSnapshot(request,live.state,clock()))&&prior.length===1&&validReceipt(s,p,prior[0])&&prior[0].fingerprint===fingerprint?structuredClone(prior[0].reply):fail('CONFLICT');}
   if(snap.version!==cmd.expectedVersion)return fail('CONFLICT');const rs=s.refunds.filter(r=>r.id===refundId),r=rs[0];if(rs.length!==1||r.status!=='approved-pending-policy'||!approval(s,r))return fail('CONFLICT');
   const ps=s.payments.filter(q=>q.id===r.paymentId),payment=ps[0];if(ps.length!==1||payment.currency!=='MYR'||!token(payment.providerRef)||!Number.isSafeInteger(payment.amountMinor)||payment.amountMinor<=0)return fail('PROVIDER_UNVERIFIED');
   if(typeof observeCompletedRefund!=='function'||typeof approveReconciliation!=='function')return fail('POLICY_PENDING');
   const policy=(state,principal,at,evidence)=>approveReconciliation(structuredClone({state,principal,refundId,now:at,evidence}))===true;
   if(!policy(s,p,now,null))return fail('POLICY_PENDING');
   const o=await observeCompletedRefund({refundId,paymentId:payment.id,paymentProviderRef:payment.providerRef});
   if(!exact(o,['refundId','paymentId','paymentProviderRef','providerRef','evidenceRef','environment','authenticated','state','currency','amountMinor','completedAt'])||o.refundId!==r.id||o.paymentId!==payment.id||o.paymentProviderRef!==payment.providerRef||o.environment!=='sandbox'||o.authenticated!==true||o.state!=='completed'||o.currency!=='MYR'||!token(o.providerRef)||!token(o.evidenceRef)||!Number.isSafeInteger(o.amountMinor)||o.amountMinor<=0||o.amountMinor>payment.amountMinor||!time(o.completedAt)||o.completedAt<r.at||o.completedAt>clock())return fail('PROVIDER_UNVERIFIED');
   if(s.refunds.some(q=>q.id!==r.id&&(q.paymentId===r.paymentId||q.providerRef===o.providerRef||q.evidenceRef===o.evidenceRef)))return fail('CONFLICT');if(!policy(s,p,clock(),o))return fail('POLICY_PENDING');
   const auditRef=newId(),version=newId();if(![auditRef,version].every(token)||new Set([auditRef,version,snap.version]).size!==3||s.audit.some(a=>a.id===auditRef))return fail('UNAVAILABLE');
   Object.assign(r,{status:'completed',amountMinor:o.amountMinor,providerRef:o.providerRef,evidenceRef:o.evidenceRef,completedAt:o.completedAt});const reply={ok:true,version,value:{refundId,status:'completed'}};
   s.audit.push({id:auditRef,actorId:p.actorId,role:'admin',action:op,requestId:cmd.requestId,targetId:refundId,reason,at:clock(),version});s.v2Receipts??=[];s.v2Receipts.push({role:'admin',actorId:p.actorId,op,requestId:cmd.requestId,fingerprint,reply,auditRef,evidenceRef:o.evidenceRef});
   const saved=await store.compareAndSet(snap.version,s,version,current=>{const at=clock(),fresh=resolveAdminSnapshot(request,current,at),rows=current.refunds.filter(q=>q.id===refundId);return same(p,fresh)&&rows.length===1&&rows[0].status==='approved-pending-policy'&&approval(current,rows[0])&&receipts(current,p,cmd.requestId).length===0&&policy(current,fresh,at,o);});
   return saved?.status==='committed'&&saved.version===version?reply:fail(saved?.status==='conflict'?'CONFLICT':'RECONCILIATION_REQUIRED');
  }catch{return fail('RECONCILIATION_REQUIRED');}
 }
 async function status(request,id){if(!token(id))return {status:'unconfirmed'};try{const snap=await store.read(),p=resolveAdminSnapshot(request,snap.state,clock());if(!allowed(p))return {status:'unconfirmed'};const q=receipts(snap.state,p,id);if(q.length!==1||!validReceipt(snap.state,p,q[0]))return {status:'unconfirmed'};const live=await store.read();return live.version===snap.version&&same(p,resolveAdminSnapshot(request,live.state,clock()))?{status:'committed',version:q[0].reply.version,auditRef:q[0].auditRef}:{status:'unconfirmed'};}catch{return {status:'unconfirmed'};}}
 return {command,status};
}
