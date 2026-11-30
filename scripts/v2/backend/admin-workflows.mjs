// Same-authority workflow journal. No provider, HTTP mount, role defaults or curriculum bytes.
import {randomUUID} from 'node:crypto';
const modules=['content','announcements','settings','memberships','violations'];
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<=8640000000000000;
const text=(x,n)=>typeof x==='string'&&x.trim()&&x.length<=n&&!/[\u0000-\u001f\u007f]/.test(x);
const fail=code=>({ok:false,code});
const permit=(p,m,a)=>p?.role==='admin'&&token(p.actorId)&&token(p.version)&&Array.isArray(p.permissions)&&p.permissions.includes('admin:module:'+m+':read')&&p.permissions.includes('admin:module:'+m+':'+a);
const same=(a,b,m,k)=>permit(a,m,k)&&permit(b,m,k)&&a.actorId===b.actorId&&a.version===b.version;
const payload=(m,x,now)=>{
 if(m==='content')return exact(x,['documentId'])&&/^pdf-[0-9]{4}$/.test(x.documentId);
 if(m==='announcements')return exact(x,['title','body'])&&text(x.title,120)&&text(x.body,4000);
 if(m==='settings')return exact(x,['priceMinor','effectiveAt'])&&Number.isSafeInteger(x.priceMinor)&&x.priceMinor>0&&stamp(x.effectiveAt)&&x.effectiveAt>now;
 if(m==='memberships')return exact(x,['periodId','endAtExclusive'])&&token(x.periodId)&&stamp(x.endAtExclusive)&&x.endAtExclusive>now;
 if(m==='violations')return exact(x,['bookingId'])&&token(x.bookingId);
 return false;
};
export function createAdminWorkflows({store,clock=Date.now,resolveAdminSnapshot,approveTransition,newId=randomUUID}){
 const principal=(r,s,t)=>typeof resolveAdminSnapshot==='function'?resolveAdminSnapshot(r,s,t):null;
 const policy=(r,s,p,m,a,d,t)=>typeof approveTransition==='function'&&approveTransition(structuredClone({state:s,principal:p,module:m,action:a,revision:d,now:t}))===true;
 const hits=(s,p,id)=>(s.v2Receipts??[]).filter(q=>q.role==='admin'&&q.actorId===p.actorId&&q.requestId===id);
 const verified=(s,p,q)=>q?.op==='admin/workflow'&&token(q.auditRef)&&token(q.reply?.version)&&s.audit.filter(a=>a.id===q.auditRef&&a.actorId===p.actorId&&a.action===q.op&&a.requestId===q.requestId&&a.version===q.reply.version&&a.targetId===q.reply.value?.revisionId).length===1&&(s.adminRevisions??[]).filter(d=>d.id===q.reply.value?.revisionId&&d.module===q.module).length===1;
 async function command(request,cmd){
  if(!exact(cmd,['requestId','expectedVersion','input'])||!token(cmd.requestId)||!token(cmd.expectedVersion))return fail('INVALID_INPUT');
  const i=cmd.input,m=i?.module,a=i?.action;
  if(!modules.includes(m)||!['draft','review','publish','rollback'].includes(a)||!exact(i,['module','action','targetId','reason',...(a==='draft'||a==='rollback'?['payload']:[])])||!token(i.targetId)||!text(i.reason,500))return fail('INVALID_INPUT');
  try{
   const snap=await store.read(),s=snap.state,now=clock(),p=principal(request,s,now);
   if(!permit(p,m,a))return fail('FORBIDDEN');
   if(!stamp(now)||!token(snap.version))return fail('UNAVAILABLE');
   const fingerprint=JSON.stringify([cmd.expectedVersion,m,a,i.targetId,i.reason.trim(),i.payload??null]),prior=hits(s,p,cmd.requestId);
   if(prior.length){const live=await store.read();return live.version===snap.version&&same(p,principal(request,live.state,clock()),m,a)&&prior.length===1&&verified(s,p,prior[0])&&prior[0].fingerprint===fingerprint?structuredClone(prior[0].reply):fail('CONFLICT');}
   if(snap.version!==cmd.expectedVersion)return fail('CONFLICT');
   s.adminRevisions??=[];const rows=s.adminRevisions;
   if(!Array.isArray(rows)||rows.length>=1000||new Set(rows.map(d=>d.id)).size!==rows.length)return fail('UNAVAILABLE');
   const source=rows.find(d=>d.id===i.targetId&&d.module===m),revisionId=newId(),auditRef=newId(),version=newId();
   if(![revisionId,auditRef,version].every(token)||new Set([revisionId,auditRef,version,snap.version]).size!==4||rows.some(d=>d.id===revisionId)||s.audit.some(d=>d.id===auditRef))return fail('UNAVAILABLE');
   let d;
   if(a==='draft'){
    if(!payload(m,i.payload,now)||(m==='memberships'&&i.payload.periodId!==i.targetId)||(m==='violations'&&i.payload.bookingId!==i.targetId)||rows.some(q=>q.module===m&&q.targetId===i.targetId&&['draft','reviewed'].includes(q.status)&&!rows.some(n=>n.previousId===q.id)))return fail('CONFLICT');
    d={id:revisionId,module:m,targetId:i.targetId,payload:structuredClone(i.payload),status:'draft',authorId:p.actorId,at:now,previousId:null};
   }else if(a==='rollback'){
    if(!['content','announcements','settings'].includes(m)||!source||source.status!=='published'||!payload(m,i.payload,now))return fail('POLICY_PENDING');
    const original=source.payload;
    if(m==='settings'?i.payload.priceMinor!==original.priceMinor:JSON.stringify(i.payload)!==JSON.stringify(original))return fail('CONFLICT');
    if(rows.some(q=>q.module===m&&q.targetId===source.targetId&&['draft','reviewed'].includes(q.status)&&!rows.some(n=>n.previousId===q.id)))return fail('CONFLICT');
    d={id:revisionId,module:m,targetId:source.targetId,payload:structuredClone(i.payload),status:'draft',authorId:p.actorId,at:now,previousId:source.id};
   }else{
    if(!source||source.status!==(a==='review'?'draft':'reviewed')||!payload(m,source.payload,now)||rows.some(q=>q.previousId===source.id&&q.status===(a==='review'?'reviewed':'published')))return fail('CONFLICT');
    d={...structuredClone(source),id:revisionId,status:a==='review'?'reviewed':'published',at:now,previousId:source.id};
   }
   // All transitions, including selection of registered Wix document IDs and business policy, need a trusted explicit approval.
   if(!policy(request,s,p,m,a,d,now))return fail('POLICY_PENDING');
   const guard=current=>{const at=clock(),fresh=principal(request,current,at);return stamp(at)&&same(p,fresh,m,a)&&hits(current,p,cmd.requestId).length===0&&payload(m,d.payload,at)&&policy(request,current,fresh,m,a,d,at);};
   if(a==='publish'&&m==='memberships'){
    const ps=s.periods.filter(q=>q.id===d.payload.periodId);if(ps.length!==1||ps[0].status!=='paid'||!stamp(ps[0].startAt)||d.payload.endAtExclusive<=ps[0].startAt||s.periods.some(q=>q.id!==ps[0].id&&q.studentId===ps[0].studentId&&q.startAt<d.payload.endAtExclusive&&ps[0].startAt<q.endAtExclusive))return fail('CONFLICT');
    // Do not change paid price or permit an active/authorized grant to outlive the changed period.
    if(s.grants.some(g=>g.periodId===ps[0].id&&['active','authorized'].includes(g.state))||(s.bookings??[]).some(b=>b.periodId===ps[0].id&&b.status==='booked'&&b.endAt>d.payload.endAtExclusive))return fail('POLICY_PENDING');
    ps[0].endAtExclusive=d.payload.endAtExclusive;
   }
   if(a==='publish'&&m==='violations'){
    const xs=s.strikes.filter(q=>q.bookingId===d.payload.bookingId&&!q.excusedBy);if(xs.length!==1)return fail('CONFLICT');
    // Policy must explicitly approve the existing derived suspension implications. No grant is issued here.
    Object.assign(xs[0],{excusedBy:p.actorId,excusedAt:now});
   }
   // Immutable history: append transition, never rewrite a previously published revision.
   rows.push(d);const reply={ok:true,version,value:{revisionId,status:d.status}};
   s.audit.push({id:auditRef,actorId:p.actorId,role:'admin',action:'admin/workflow',requestId:cmd.requestId,targetId:revisionId,module:m,transition:a,reason:i.reason.trim(),at:now,version});
   s.v2Receipts??=[];s.v2Receipts.push({role:'admin',actorId:p.actorId,op:'admin/workflow',module:m,transition:a,requestId:cmd.requestId,fingerprint,reply,auditRef});
   const saved=await store.compareAndSet(snap.version,s,version,guard);
   return saved?.status==='committed'&&saved.version===version?reply:fail(saved?.status==='conflict'?'CONFLICT':'RECONCILIATION_REQUIRED');
  }catch{return fail('RECONCILIATION_REQUIRED');}
 }
 async function status(request,id){
  if(!token(id))return {status:'unconfirmed'};
  try{const snap=await store.read(),p=principal(request,snap.state,clock());if(p?.role!=='admin'||!token(p.actorId))return {status:'unconfirmed'};const q=hits(snap.state,p,id);if(q.length!==1||!verified(snap.state,p,q[0])||!permit(p,q[0].module,q[0].transition))return {status:'unconfirmed'};const live=await store.read();return live.version===snap.version&&same(p,principal(request,live.state,clock()),q[0].module,q[0].transition)?{status:'committed',version:q[0].reply.version,auditRef:q[0].auditRef}:{status:'unconfirmed'};}catch{return {status:'unconfirmed'};}
 }
 async function history(request,module){
  if(!modules.includes(module))return fail('INVALID_INPUT');
  try{const snap=await store.read(),p=principal(request,snap.state,clock());if(!permit(p,module,'history')||(['memberships','violations'].includes(module)&&!permit(p,module,'individual')))return fail('FORBIDDEN');
   const live=await store.read(),now=clock(),fresh=principal(request,live.state,now);if(!same(p,fresh,module,'history')||(['memberships','violations'].includes(module)&&!permit(fresh,module,'individual')))return fail('FORBIDDEN');if(snap.version!==live.version)return fail('CONFLICT');
   const rows=(live.state.adminRevisions??[]).filter(d=>d.module===module);if(rows.length>100||new Set(rows.map(d=>d.id)).size!==rows.length||rows.some(d=>!token(d.id)||!token(d.targetId)||!stamp(d.at)||!['draft','reviewed','published'].includes(d.status)))return fail('UNAVAILABLE');
   return {ok:true,version:live.version,value:{module,rows:rows.map(d=>({id:d.id,targetId:d.targetId,status:d.status,at:d.at,previousId:d.previousId})),cursor:null}};
  }catch{return fail('UNAVAILABLE');}
 }
 return {command,status,history};
}
