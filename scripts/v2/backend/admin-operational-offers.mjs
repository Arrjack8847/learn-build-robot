// Fresh capability projections only; mutations must independently reauthorize target and payload under CAS.
import {createHash} from 'node:crypto';
import {aggregateReport} from './admin-report-authority.mjs';
const workflows=['memberships','violations','content','announcements','settings'];
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a));
const stamp=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
const text=(x,n)=>typeof x==='string'&&x.trim()&&x.length<=n&&!/[\u0000-\u001f\u007f]/.test(x);
const fail=code=>({ok:false,code});
const permission=(p,k)=>p?.role==='admin'&&token(p.actorId)&&token(p.version)&&Array.isArray(p.permissions)&&p.permissions.includes(k);
const permit=(p,m,a)=>permission(p,'admin:module:'+m+':read')&&permission(p,'admin:module:'+m+':'+a);
const unique=(rows,k)=>Array.isArray(rows)&&rows.every(x=>token(x?.[k]))&&new Set(rows.map(x=>x[k])).size===rows.length;
const one=(rows,k,v)=>{const a=rows.filter(x=>x[k]===v);return a.length===1?a[0]:null;};
function target(s,p,module,c,now){
 const {action,targetId}=c;
 if(module==='payments'){
  if(!permit(p,module,'individual')||!permission(p,'payment:refund'))return false;
  if(action==='refund'){const q=one(s.payments,'id',targetId);return !!q&&q.currency==='MYR'&&Number.isSafeInteger(q.amountMinor)&&q.amountMinor>0&&!s.refunds.some(r=>r.paymentId===targetId);}
  if(action==='reconcileRefund'){const r=one(s.refunds,'id',targetId);return !!r&&permission(p,'payment:refund:reconcile')&&r.status==='approved-pending-policy'&&!!one(s.payments,'id',r.paymentId);}
  return false;
 }
 if(!['draft','review','publish','rollback'].includes(action)||!permit(p,module,action)||(['memberships','violations'].includes(module)&&!permit(p,module,'individual')))return false;
 const revisions=(s.adminRevisions??[]).filter(x=>x.module===module);
 if(action==='draft'){
  if(revisions.some(q=>q.targetId===targetId&&['draft','reviewed'].includes(q.status)&&!revisions.some(n=>n.previousId===q.id)))return false;
  if(module==='memberships'){const q=one(s.periods,'id',targetId);return !!q&&q.status==='paid'&&stamp(q.endAtExclusive)&&q.endAtExclusive>now;}
  if(module==='violations'){const q=one(s.strikes,'bookingId',targetId);return !!q&&!q.excusedBy;}
  return true; // New object ID only from explicit server selector, not a client input.
 }
 const d=one(revisions,'id',targetId);if(!d)return false;
 if(action==='review'||action==='publish')return d.status===(action==='review'?'draft':'reviewed')&&!revisions.some(n=>n.previousId===d.id&&n.status===(action==='review'?'reviewed':'published'));
 return ['content','announcements','settings'].includes(module)&&d.status==='published'&&!revisions.some(q=>q.targetId===d.targetId&&['draft','reviewed'].includes(q.status)&&!revisions.some(n=>n.previousId===q.id));
}
function rollback(s,m,id){const d=one(s.adminRevisions??[],'id',id)?.payload;
 if(m==='content'&&exact(d,['documentId'])&&/^pdf-[0-9]{4}$/.test(d.documentId))return {documentId:d.documentId};
 if(m==='announcements'&&exact(d,['title','body'])&&text(d.title,120)&&text(d.body,4000))return {title:d.title,body:d.body};
 if(m==='settings'&&exact(d,['priceMinor','effectiveAt'])&&Number.isSafeInteger(d.priceMinor)&&d.priceMinor>0)return {priceMinor:d.priceMinor};return null;
}
export function createOperationalOfferReader({store,clock=Date.now,resolveAdminSnapshot,selectOperationalTargets,selectApprovedReportSelectors,resolveApprovedReport}){
 return async function read(request,module){
  if(![...workflows,'payments','reports'].includes(module))return fail('INVALID_INPUT');
  try{const first=await store.read(),p=resolveAdminSnapshot(request,first.state,clock());if(!permission(p,'admin:module:'+module+':read'))return fail('FORBIDDEN');
   const live=await store.read(),now=clock(),fresh=resolveAdminSnapshot(request,live.state,now),s=live.state,version=live.version;
   if(!permission(fresh,'admin:module:'+module+':read')||p.actorId!==fresh.actorId||p.version!==fresh.version)return fail('FORBIDDEN');if(first.version!==version||!token(version)||!stamp(now))return fail('CONFLICT');
   const context=()=>structuredClone({state:s,principal:fresh,module,version,now});const offers=[],reports=[],history=[];
   if(module==='reports'){
    if(permit(fresh,module,'aggregate')&&permit(fresh,module,'export')&&typeof selectApprovedReportSelectors==='function'&&typeof resolveApprovedReport==='function'){
     const selected=selectApprovedReportSelectors(context());if(!Array.isArray(selected)||selected.length>100||!unique(selected,'selector')||selected.some(x=>!exact(x,['selector','label'])||!text(x.label,160)))return fail('UNAVAILABLE');
     for(const c of selected){const a=resolveApprovedReport({...context(),selector:c.selector});if(!exact(a,['definition','scope','evidence']))continue;const r=aggregateReport({state:s,version,now,...a});if(r.ok)reports.push({selector:c.selector,label:c.label,formats:[...a.definition.formats]});}
    }
   }else{
    if(typeof selectOperationalTargets==='function'){
     const selected=selectOperationalTargets(context());if(!Array.isArray(selected)||selected.length>100||selected.some(c=>!exact(c,['action','targetId','label'])||!token(c.targetId)||!text(c.label,160))||new Set(selected.map(x=>x.action+':'+x.targetId)).size!==selected.length)return fail('UNAVAILABLE');
     for(const c of selected){if(!target(s,fresh,module,c,now))continue;const fixedPayload=c.action==='rollback'?rollback(s,module,c.targetId):null;if(c.action==='rollback'&&!fixedPayload)continue;const id=createHash('sha256').update(JSON.stringify([module,c.action,c.targetId,version])).digest('hex');offers.push({id,module,action:c.action,targetId:c.targetId,label:c.label,version,fixedPayload});}
    }
    if(workflows.includes(module)&&permit(fresh,module,'history')&&(!['memberships','violations'].includes(module)||permit(fresh,module,'individual'))){const rows=(s.adminRevisions??[]).filter(x=>x.module===module);if(rows.length>100||!unique(rows,'id')||rows.some(d=>!token(d.targetId)||!stamp(d.at)||!['draft','reviewed','published'].includes(d.status)||!(d.previousId===null||token(d.previousId))))return fail('UNAVAILABLE');history.push(...rows.map(d=>({id:d.id,targetId:d.targetId,status:d.status,at:d.at,previousId:d.previousId})));}
   }
   // All projections are synchronous on the fresh same-authority snapshot. Mutations reauthorize at commit.
   return {ok:true,version,value:{module,offers,reports,history}};
  }catch{return fail('UNAVAILABLE');}
 };
}
