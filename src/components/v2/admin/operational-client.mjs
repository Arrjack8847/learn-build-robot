// Browser integration for master-injected protected capabilities, not a role grant or new HTTP service.
const workflowModules=['memberships','violations','content','announcements','settings'];
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,ks)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const text=(x,n)=>typeof x==='string'&&!!x.trim()&&x.length<=n&&!/[\u0000-\u001f\u007f]/.test(x);
const future=(x,now)=>Number.isSafeInteger(x)&&x>now&&x<=8640000000000000;
const fail=code=>({ok:false,code});
const denied=new Set(['FORBIDDEN','UNAUTHENTICATED','CONFLICT','INVALID_INPUT','POLICY_PENDING','PROVIDER_UNVERIFIED']);
// Offers are exact validated JSON; compare values, not transport object key order.
const stable=x=>x===null||typeof x!=='object'?JSON.stringify(x):'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
export function parseMalaysiaMinute(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return NaN;
 const at=Date.parse(value+':00+08:00');
 return Number.isFinite(at)&&new Date(at+28800000).toISOString().slice(0,16)===value?at:NaN;
}
const operation=o=>o.module==='payments'?(o.action==='reconcileRefund'?'admin/refund/reconcile':'admin/refund/approve'):'admin/workflow';
function validOffer(o,module,version){
 if(!exact(o,['id','module','action','targetId','label','version','fixedPayload'])||!token(o.id)||o.module!==module||!token(o.targetId)||o.version!==version||!text(o.label,160))return false;
 if(module==='payments')return ['refund','reconcileRefund'].includes(o.action)&&o.fixedPayload===null;
 if(!workflowModules.includes(module)||!['draft','review','publish','rollback'].includes(o.action))return false;
 if(o.action!=='rollback')return o.fixedPayload===null;
 if(module==='content')return exact(o.fixedPayload,['documentId'])&&/^pdf-[0-9]{4}$/.test(o.fixedPayload.documentId);
 if(module==='announcements')return exact(o.fixedPayload,['title','body'])&&text(o.fixedPayload.title,120)&&text(o.fixedPayload.body,4000);
 return module==='settings'&&exact(o.fixedPayload,['priceMinor'])&&Number.isSafeInteger(o.fixedPayload.priceMinor)&&o.fixedPayload.priceMinor>0;
}
export function prepareOperationalCommand(o,requestId,reason,confirmed,fields,now){
 if(!o||!validOffer(o,o.module,o.version)||!token(o.version)||!token(requestId)||confirmed!==true||!text(reason,500)||!Number.isSafeInteger(now))return fail('INVALID_INPUT');
 const base={requestId,expectedVersion:o.version};
 if(o.module==='payments')return exact(fields,[])?{ok:true,value:{operation:operation(o),command:{...base,input:{[o.action==='reconcileRefund'?'refundId':'paymentId']:o.targetId,reason:reason.trim()}}}}:fail('INVALID_INPUT');
 const input={module:o.module,action:o.action,targetId:o.targetId,reason:reason.trim()};
 if(['review','publish'].includes(o.action)){if(!exact(fields,[]))return fail('INVALID_INPUT');}
 else if(o.action==='rollback'){
  if(o.module==='settings'){if(!exact(fields,['effectiveAt'])||!future(fields.effectiveAt,now))return fail('INVALID_INPUT');input.payload={priceMinor:o.fixedPayload.priceMinor,effectiveAt:fields.effectiveAt};}
  else{if(!exact(fields,[]))return fail('INVALID_INPUT');input.payload={...o.fixedPayload};}
 }else if(o.module==='memberships'){
  if(!exact(fields,['endAtExclusive'])||!future(fields.endAtExclusive,now))return fail('INVALID_INPUT');input.payload={periodId:o.targetId,endAtExclusive:fields.endAtExclusive};
 }else if(o.module==='violations'){
  if(!exact(fields,[]))return fail('INVALID_INPUT');input.payload={bookingId:o.targetId};
 }else if(o.module==='content'){
  if(!exact(fields,['documentId'])||typeof fields.documentId!=='string'||!/^pdf-[0-9]{4}$/.test(fields.documentId))return fail('INVALID_INPUT');input.payload={documentId:fields.documentId};
 }else if(o.module==='announcements'){
  if(!exact(fields,['title','body'])||!text(fields.title,120)||!text(fields.body,4000))return fail('INVALID_INPUT');input.payload={title:fields.title.trim(),body:fields.body.trim()};
 }else if(o.module==='settings'){
  if(!exact(fields,['priceMinor','effectiveAt'])||!Number.isSafeInteger(fields.priceMinor)||fields.priceMinor<=0||!future(fields.effectiveAt,now))return fail('INVALID_INPUT');input.payload={priceMinor:fields.priceMinor,effectiveAt:fields.effectiveAt};
 }else return fail('INVALID_INPUT');
 return {ok:true,value:{operation:operation(o),command:{...base,input}}};
}
export function createOperationalClient(transport,journal,mode='verified',clock=Date.now){
 if(!['verified','isolated-fixture'].includes(mode))throw TypeError('INVALID_MODE');
 const source=mode==='verified'?'verified':'fixture';let busy=false;
 async function read(module,signal){
  if(!workflowModules.includes(module)&&!['payments','reports'].includes(module))return fail('POLICY_PENDING');
  try{if(signal?.aborted)return fail('UNAVAILABLE');const r=await transport.read(module,signal);if(signal?.aborted)return fail('UNAVAILABLE');if(r?.ok===false)return fail(denied.has(r.code)?r.code:'UNAVAILABLE');
   const v=r?.value;if(r?.ok!==true||r.source!==source||!token(r.version)||!exact(v,['module','offers','reports','history'])||v.module!==module||!Array.isArray(v.offers)||v.offers.length>100||!v.offers.every(o=>validOffer(o,module,r.version))||new Set(v.offers.map(o=>o.id)).size!==v.offers.length)return fail('UNAVAILABLE');
   if(!Array.isArray(v.reports)||v.reports.length>100||v.reports.some(o=>module!=='reports'||!exact(o,['selector','label','formats'])||!token(o.selector)||!text(o.label,160)||!Array.isArray(o.formats)||!o.formats.length||new Set(o.formats).size!==o.formats.length||o.formats.some(f=>!['xlsx','pdf'].includes(f)))||new Set(v.reports.map(o=>o.selector)).size!==v.reports.length)return fail('UNAVAILABLE');
   if(!Array.isArray(v.history)||v.history.length>100||v.history.some(h=>!workflowModules.includes(module)||!exact(h,['id','targetId','status','at','previousId'])||!token(h.id)||!token(h.targetId)||!['draft','reviewed','published'].includes(h.status)||!Number.isSafeInteger(h.at)||h.at<0||h.at>8640000000000000||!(h.previousId===null||token(h.previousId)))||new Set(v.history.map(h=>h.id)).size!==v.history.length)return fail('UNAVAILABLE');
   return {ok:true,value:structuredClone({...v,version:r.version})};
  }catch{return fail('UNAVAILABLE');}
 }
 const receipt=(r,op,id)=>r?.ok===true&&r.source===source&&r.operation===op&&r.requestId===id&&token(r.version)&&r.value?.status==='committed'&&r.value.version===r.version&&token(r.value.auditRef);
 async function submit(o,requestId,reason,confirmed,fields){
  if(busy||journal.state().state!=='clear')return fail('UNAVAILABLE');busy=true;
  try{const selected=structuredClone(o);const prepared=prepareOperationalCommand(selected,requestId,reason,confirmed,fields,clock());if(!prepared.ok)return prepared;
   const fresh=await read(selected.module);if(!fresh.ok)return fresh;
   const current=fresh.value.offers.find(x=>x.id===selected.id);if(!current||stable(current)!==stable(selected))return fail('CONFLICT');
   const {operation:op,command}=prepared.value;if(!journal.begin(op,requestId))return fail('UNAVAILABLE');
   const r=await transport.command(op,command);
   const expected=op==='admin/refund/approve'?'approved-pending-policy':op==='admin/refund/reconcile'?'completed':({draft:'draft',review:'reviewed',publish:'published',rollback:'draft'})[selected.action];
   if(receipt(r,op,requestId)&&r.value.outcome===expected&&token(r.value.recordId))return journal.finish(op,requestId)?{ok:true,value:r.value}:fail('UNAVAILABLE');
   if(r?.ok===false&&r.source===source&&r.operation===op&&r.requestId===requestId&&denied.has(r.code))return journal.finish(op,requestId)?fail(r.code):fail('UNAVAILABLE');
   return fail('UNAVAILABLE');
  }catch{return fail('UNAVAILABLE');}finally{busy=false;}
 }
 async function reconcile(){
  const p=journal.state();if(busy||p.state!=='pending'||p.operation==='admin/command')return fail('UNAVAILABLE');busy=true;
  try{const r=await transport.status(p.operation,p.requestId);if(!receipt(r,p.operation,p.requestId)||!journal.finish(p.operation,p.requestId))return fail('UNAVAILABLE');return {ok:true,value:{auditRef:r.value.auditRef}};}catch{return fail('UNAVAILABLE');}finally{busy=false;}
 }
 async function exportReport(selector,format,version){
  if(mode!=='verified'||busy||journal.state().state!=='clear')return fail('POLICY_PENDING');busy=true;
  try{const fresh=await read('reports');if(!fresh.ok)return fresh;if(fresh.value.version!==version||!fresh.value.reports.some(x=>x.selector===selector&&x.formats.includes(format)))return fail('CONFLICT');
   if(journal.state().state!=='clear')return fail('POLICY_PENDING');
   const r=await transport.exportReport(selector,format,version),v=r?.value,mime=format==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/pdf';
   if(r?.ok===false)return fail(denied.has(r.code)?r.code:'UNAVAILABLE');
   if(r?.ok!==true||r.source!==source||r.version!==version||!exact(v,['selector','format','filename','bytes','scope','reconciled','auditRef'])||v.selector!==selector||v.format!==format||v.scope!=='approved'||v.reconciled!==true||!token(v.auditRef)||v.filename!=='admin-aggregate.'+format||!(v.bytes instanceof Blob)||v.bytes.type!==mime||v.bytes.size===0)return fail('UNAVAILABLE');
   if(journal.state().state!=='clear')return fail('UNAVAILABLE');
   return {ok:true,value:v};
  }catch{return fail('UNAVAILABLE');}finally{busy=false;}
 }
 return {read,submit,reconcile,exportReport,state:()=>journal.state()};
}
