// Same-authority administrative read contracts. No route, role assignment, export or mutation activation.
import {membershipStatus} from './booking-fixture.mjs';
export const operationsModules=Object.freeze(['overview','students','memberships','payments','violations','content','announcements','reports','settings']);
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<=8640000000000000;
const fail=code=>({ok:false,code});
const permitted=(p,module,kind='read')=>p?.role==='admin'&&token(p.actorId)&&token(p.version)&&Array.isArray(p.permissions)&&p.permissions.includes('admin:module:'+module+':'+kind);
const same=(a,b,m)=>permitted(a,m)&&permitted(b,m)&&a.actorId===b.actorId&&a.version===b.version&&permitted(a,m,'individual')===permitted(b,m,'individual');
const list=(s,k)=>{if(!Array.isArray(s[k]))throw Error('INVALID_STATE');return s[k];};
const unique=(xs,key)=>{const ids=new Set();for(const x of xs){if(!token(x?.[key])||ids.has(x[key]))throw Error('INVALID_STATE');ids.add(x[key]);}return xs;};
const label=x=>typeof x==='string'&&x.trim()&&x.length<=80&&!/[\u0000-\u001f\u007f]/.test(x);
const amount=n=>Number.isSafeInteger(n)&&n>=0;
const money=n=>'MYR '+(Math.floor(n/100))+'.'+String(n%100).padStart(2,'0');
export function operationsAdminProjection({state:s,principal:p,module,version,now}){
 if(!operationsModules.includes(module)||!permitted(p,module))return fail('FORBIDDEN');
 if(!token(version)||!stamp(now))return fail('UNAVAILABLE');
 try{
  const rows=[],individual=permitted(p,module,'individual');
  const add=(id,title,detail,status)=>{if(!token(id)||rows.some(x=>x.id===id)||rows.length>=100)throw Error('INVALID_STATE');rows.push({id,version,title,detail,status,allowedActions:[]});};
  const metric=(id,title,value)=>add(id,title,String(value),'snapshot');
  const pending=(id,title,detail)=>add(id,title,detail,'policy-pending');
  const students=()=>unique(list(s,'students'),'id');
  const periods=()=>unique(list(s,'periods'),'id');
  const strikes=()=>unique(list(s,'strikes'),'bookingId');
  const bookings=()=>unique(list(s,'bookings'),'id');
  const status=q=>membershipStatus(q,strikes(),q.studentId,now);
  const validPeriod=q=>token(q.studentId)&&stamp(q.startAt)&&stamp(q.endAtExclusive)&&q.startAt<q.endAtExclusive&&q.status==='paid'&&amount(q.paidPriceMinor)&&q.currency==='MYR';
  const revisions=()=>{const all=s.adminRevisions??[];if(!Array.isArray(all)||new Set(all.map(q=>q.id)).size!==all.length)throw Error('INVALID_STATE');const selected=all.filter(q=>q.module===module);if(selected.some(q=>!token(q.id)||!['draft','reviewed','published'].includes(q.status)))throw Error('INVALID_STATE');for(const k of ['draft','reviewed','published'])metric('revision-'+k,k+' revisions (history)',selected.filter(q=>q.status===k).length);};
  if(module==='overview'){
   const ss=students(),ps=periods(),bs=bookings();
   if(ps.some(q=>!validPeriod(q))||bs.some(b=>!token(b.studentId)||!['booked','attended','no-show','cancelled'].includes(b.status)))throw Error('INVALID_STATE');
   metric('active-memberships','Active memberships',ps.filter(q=>status(q)==='active').length);
   metric('distinct-students','Distinct registered students',ss.length);
   metric('attended-bookings','Attended bookings (all recorded)',bs.filter(b=>b.status==='attended').length);
   metric('no-shows','No-shows (all recorded)',bs.filter(b=>b.status==='no-show').length);
   pending('financial-window','Financial reporting','Settlement timestamps, refund evidence and reporting window require a verified contract.');
  }else if(module==='students'){
   const ss=students();
   if(!individual)metric('student-count','Distinct registered students',ss.length);
   else for(const q of ss){if(!label(q.displayNickname))throw Error('INVALID_STATE');add(q.id,q.displayNickname,'Registered student','registered');}
  }else if(module==='memberships'){
   const ps=periods();if(ps.some(q=>!validPeriod(q)))throw Error('INVALID_STATE');
   if(!individual){for(const k of ['active','inactive','expired','suspended'])metric('membership-'+k,k+' memberships',ps.filter(q=>status(q)===k).length);}
   else for(const q of ps)add(q.id,'Membership period',new Date(q.startAt).toISOString()+' to '+new Date(q.endAtExclusive).toISOString()+' (exclusive) | '+money(q.paidPriceMinor),status(q));
  }else if(module==='payments'){
   const ps=unique(list(s,'payments'),'id'),rs=unique(list(s,'refunds'),'id');
   if(ps.some(q=>!amount(q.amountMinor)||q.currency!=='MYR'||!token(q.periodId)||!token(q.attemptId))||rs.some(q=>!token(q.paymentId)||!ps.some(p=>p.id===q.paymentId)))throw Error('INVALID_STATE');
   if(individual){for(const q of ps)add('payment-'+q.id,'Recorded payment',money(q.amountMinor),'recorded-not-report-verified');for(const q of rs)add('refund-'+q.id,'Recorded refund request','No completed settlement inferred','reconciliation-required');}
   else {metric('payment-records','Recorded payment records (not collected total)',ps.length);metric('refund-records','Recorded refund requests (not completed total)',rs.length);}
   pending('settlement-report','Cash collections and refunds','Verified collection, completed refund and net cash totals require timestamped settlement evidence.');
  }else if(module==='violations'){
   const xs=strikes();if(xs.some(q=>!['no-show','late-cancellation'].includes(q.reason)||!token(q.studentId)||!token(q.periodId)||!(q.excusedBy===null||token(q.excusedBy))))throw Error('INVALID_STATE');
   if(!individual){metric('open-strikes','Unexcused strikes',xs.filter(q=>!q.excusedBy).length);metric('excused-strikes','Excused strikes',xs.filter(q=>!!q.excusedBy).length);}
   else for(const q of xs)add(q.bookingId,'Attendance strike',q.reason,q.excusedBy?'excused':'unexcused');
   pending('strike-policy','Strike reversals and exceptions','Audited administrative approval required; suspension consequences remain pending.');
  }else if(module==='content'){
   if((s.adminRevisions??[]).length)revisions();
   pending('content-workflow','Educational content','Existing registered Wix references only; draft, review, publish, history and rollback contracts pending. No curriculum binaries.');
  }else if(module==='announcements'){
   if((s.adminRevisions??[]).length)revisions();
   pending('announcement-workflow','Announcements','Draft, review, publish, history and rollback contracts pending.');
  }else if(module==='reports'){
   pending('report-definition','Aggregate Excel and PDF reporting','Explicit window/population and verified settlement evidence required; individual exports and retention are not enabled.');
  }else if(module==='settings'){
   if((s.adminRevisions??[]).length)revisions();
   pending('settings-workflow','Administrative settings','Draft, review, publish, history and rollback required; price changes prospective only.');
  }
  return {ok:true,value:{actorLabel:'Centre operator',readable:[module],rows,cursor:null},version};
 }catch{return fail('UNAVAILABLE');}
}
// The resolver MUST be synchronous, trusted and server-owned. No client-supplied permission.
export function createOperationsAdminReader({store,clock,resolveAdminSnapshot}){
 return async function read(request,module){
  if(!operationsModules.includes(module)||typeof resolveAdminSnapshot!=='function')return fail('FORBIDDEN');
  try{
   const first=await store.read(),p=resolveAdminSnapshot(request,first.state,clock());
   if(!permitted(p,module))return fail('FORBIDDEN');
   const live=await store.read(),now=clock(),fresh=resolveAdminSnapshot(request,live.state,now);
   if(!same(p,fresh,module))return fail('FORBIDDEN');
   if(first.version!==live.version)return fail('UNAVAILABLE');
   return operationsAdminProjection({state:live.state,principal:fresh,module,version:live.version,now});
  }catch{return fail('UNAVAILABLE');}
 };
}
