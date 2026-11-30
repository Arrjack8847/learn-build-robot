// Server composition only: existing authorities and master admission are mandatory.
import {renderOwnerAggregateReport} from './owner-report.mjs';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fail=code=>({ok:false,code});
const uncertain=()=>fail('RECONCILIATION_REQUIRED');
const rejections=new Set(['INVALID_INPUT','FORBIDDEN','UNAUTHENTICATED','CONFLICT','POLICY_PENDING','PROVIDER_UNVERIFIED']);
const operations=['admin/workflow','admin/refund/approve','admin/refund/reconcile'];
const workflowStates={draft:'draft',review:'reviewed',publish:'published',rollback:'draft'};
const committed=x=>exact(x,['status','version','auditRef'])&&x.status==='committed'&&token(x.version)&&token(x.auditRef);
export function createAdminOperationalBindings({workflows,refund,refundReconciliation,readReport,resolveReportDefinition,recordReportExport}={}){
 const service=op=>op==='admin/workflow'?{execute:workflows?.command,status:workflows?.status}:op==='admin/refund/approve'?{execute:refund?.approve,status:refund?.status}:op==='admin/refund/reconcile'?{execute:refundReconciliation?.command,status:refundReconciliation?.status}:null;
 async function command(request,op,cmd){
  if(!operations.includes(op)||!exact(cmd,['requestId','expectedVersion','input'])||!token(cmd.requestId)||!token(cmd.expectedVersion)||!cmd.input)return fail('INVALID_INPUT');
  const s=service(op);if(typeof s.execute!=='function'||typeof s.status!=='function')return fail('POLICY_PENDING');
  try{
   const result=await s.execute(request,cmd);
   if(result?.ok===false)return rejections.has(result.code)?fail(result.code):uncertain();
   if(result?.ok!==true||!token(result.version))return uncertain();
   const v=result.value;
   if(op==='admin/workflow'?!exact(v,['revisionId','status'])||!token(v.revisionId)||!Object.hasOwn(workflowStates,cmd.input.action)||v.status!==workflowStates[cmd.input.action]:!exact(v,['refundId','status'])||!token(v.refundId)||v.status!==(op==='admin/refund/reconcile'?'completed':'approved-pending-policy'))return uncertain();
   const receipt=await s.status(request,cmd.requestId);
   if(!committed(receipt)||receipt.version!==result.version)return uncertain();
   return {ok:true,version:receipt.version,value:{status:'committed',version:receipt.version,auditRef:receipt.auditRef,outcome:v.status,recordId:op==='admin/workflow'?v.revisionId:v.refundId}};
  }catch{return uncertain();}
 }
 async function status(request,op,requestId){
  if(!operations.includes(op)||!token(requestId))return {status:'unconfirmed'};
  const s=service(op);if(typeof s.status!=='function')return {status:'unconfirmed'};
  try{const receipt=await s.status(request,requestId);return committed(receipt)?receipt:{status:'unconfirmed'};}catch{return {status:'unconfirmed'};}
 }
 async function exportAggregate(request,selector,format,expectedVersion){
  if(!token(selector)||!token(expectedVersion)||!['xlsx','pdf'].includes(format))return fail('INVALID_INPUT');
  if(typeof readReport!=='function'||typeof resolveReportDefinition!=='function'||typeof recordReportExport!=='function')return fail('POLICY_PENDING');
  try{
   const result=await readReport(request,selector);
   if(result?.ok===false)return rejections.has(result.code)?fail(result.code):fail('UNAVAILABLE');
   const batch=result?.value;
   if(result?.ok!==true||!token(result.version)||batch?.snapshotVersion!==result.version)return fail('UNAVAILABLE');
   if(result.version!==expectedVersion)return fail('CONFLICT');
   // Definition comes from the same approved server policy, not request JSON.
   const definition=await resolveReportDefinition(request,selector,batch.definitionId,batch.definitionVersion);
   const artifact=renderOwnerAggregateReport(definition,batch,format);
   if(!artifact.ok)return artifact;
   // Agent 3 recomputes the exact batch under fresh permission and CAS audit.
   // No bytes may leave until that gate confirms the exact snapshot and format.
   const audit=await recordReportExport(request,{selector,format,batch});
   if(!exact(audit,['ok','snapshotVersion','auditRef'])||audit.ok!==true||audit.snapshotVersion!==result.version||!token(audit.auditRef))return fail('UNAVAILABLE');
   return {ok:true,version:result.version,value:{...artifact.value,auditRef:audit.auditRef}};
  }catch{return fail('UNAVAILABLE');}
 }
 return {command,status,exportAggregate};
}
// Bind the exact centre runtime methods without constructing a new authority.
export function bindCentreAdminRuntime(runtime){
 const method=name=>typeof runtime?.[name]==='function'?runtime[name].bind(runtime):undefined;
 const bindings=createAdminOperationalBindings({workflows:{command:method('adminWorkflowCommand'),status:method('adminWorkflowStatus')},refund:{approve:method('approveAdminRefund'),status:method('adminRefundStatus')},refundReconciliation:{command:method('reconcileAdminRefund'),status:method('adminRefundReconciliationStatus')},readReport:method('readAdminReport'),resolveReportDefinition:method('resolveReportDefinition'),recordReportExport:method('recordReportExport')});
 const history=method('adminWorkflowHistory');
 return {...bindings,async history(request,module){
  if(!['memberships','violations','content','announcements','settings'].includes(module))return fail('INVALID_INPUT');
  if(!history)return fail('POLICY_PENDING');
  try{return await history(request,module);}catch{return fail('UNAVAILABLE');}
 }};
}
