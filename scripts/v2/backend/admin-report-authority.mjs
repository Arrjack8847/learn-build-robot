// Aggregate-only report contract, compatible with Agent 4 renderer. No export or provider call.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const stamp=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
const amount=x=>Number.isSafeInteger(x)&&x>=0;
const fail=code=>({ok:false,code});
const permit=p=>p?.role==='admin'&&token(p.actorId)&&token(p.version)&&Array.isArray(p.permissions)&&p.permissions.includes('admin:module:reports:read')&&p.permissions.includes('admin:module:reports:aggregate');
const same=(a,b)=>permit(a)&&permit(b)&&a.actorId===b.actorId&&a.version===b.version;
const unique=(rows,key)=>Array.isArray(rows)&&rows.every(x=>token(x?.[key]))&&new Set(rows.map(x=>x[key])).size===rows.length;
const safe=n=>{const x=Number(n);if(!Number.isSafeInteger(x)||BigInt(x)!==n)throw Error('OVERFLOW');return x;};
export function aggregateReport({state:s,version,now,definition,scope,evidence}){
 // Definition and scope come from a trusted server policy, never the browser.
 if(!exact(definition,['id','version','timezone','formats'])||!token(definition.id)||!token(definition.version)||definition.timezone!=='Asia/Kuala_Lumpur'||!Array.isArray(definition.formats)||!definition.formats.length||new Set(definition.formats).size!==definition.formats.length||definition.formats.some(x=>!['xlsx','pdf'].includes(x)))return fail('POLICY_PENDING');
 if(!token(version)||!stamp(now)||!exact(scope,['scopeRef','startAt','endAtExclusive','studentIds'])||!token(scope.scopeRef)||![scope.startAt,scope.endAtExclusive].every(stamp)||scope.startAt>=scope.endAtExclusive||scope.endAtExclusive>now||!Array.isArray(scope.studentIds)||!scope.studentIds.every(token)||new Set(scope.studentIds).size!==scope.studentIds.length)return fail('POLICY_PENDING');
 // Completeness is mandatory, tied to this exact authority version and report population/window.
 if(!exact(evidence,['snapshotVersion','scopeRef','startAt','endAtExclusive','complete','collections','refunds'])||evidence.complete!==true||evidence.snapshotVersion!==version||evidence.scopeRef!==scope.scopeRef||evidence.startAt!==scope.startAt||evidence.endAtExclusive!==scope.endAtExclusive)return fail('PROVIDER_UNVERIFIED');
 try{
  const ids=new Set(scope.studentIds),within=t=>stamp(t)&&t>=scope.startAt&&t<scope.endAtExclusive;
  if(!unique(s.students,'id')||!unique(s.payments,'id')||!unique(s.refunds,'id')||!unique(s.periods,'id')||!unique(s.bookings,'id')||!Array.isArray(s.strikes)||!unique(evidence.collections,'paymentId')||!unique(evidence.refunds,'refundId')||scope.studentIds.some(id=>!s.students.some(q=>q.id===id)))return fail('UNAVAILABLE');
  let collected=0n,refunded=0n;const refs=new Set(),paidById=new Map();
  for(const e of evidence.collections){
   if(!exact(e,['paymentId','providerRef','evidenceRef','paidAt','amountMinor','state'])||e.state!=='verified'||!token(e.providerRef)||!token(e.evidenceRef)||!amount(e.amountMinor)||!stamp(e.paidAt)||e.paidAt>now||refs.has(e.providerRef))return fail('PROVIDER_UNVERIFIED');
   const p=s.payments.find(q=>q.id===e.paymentId);if(!p||!ids.has(p.studentId)||p.currency!=='MYR'||p.amountMinor!==e.amountMinor||p.providerRef!==e.providerRef||p.evidenceRef!==e.evidenceRef)return fail('PROVIDER_UNVERIFIED');
   const events=(s.paymentInbox??[]).filter(q=>q.eventKey===e.evidenceRef&&q.state==='processed'&&q.paymentId===p.id&&q.environment==='sandbox');if(events.length!==1)return fail('PROVIDER_UNVERIFIED');
   refs.add(e.providerRef);paidById.set(p.id,e);if(within(e.paidAt))collected+=BigInt(e.amountMinor);
  }
  // Every recorded payment in the scoped population must reconcile, even if outside the report window.
  if(s.payments.some(p=>ids.has(p.studentId)&&!paidById.has(p.id)))return fail('PROVIDER_UNVERIFIED');
  const seenRefundRefs=new Set(),byPayment=new Map();
  for(const e of evidence.refunds){
   if(!exact(e,['refundId','paymentId','providerRef','evidenceRef','completedAt','amountMinor','state'])||e.state!=='completed'||!token(e.providerRef)||!token(e.evidenceRef)||!amount(e.amountMinor)||!stamp(e.completedAt)||e.completedAt>now||seenRefundRefs.has(e.providerRef))return fail('PROVIDER_UNVERIFIED');
   const p=paidById.get(e.paymentId),r=s.refunds.find(q=>q.id===e.refundId);if(!p||!r||r.paymentId!==e.paymentId||r.status!=='completed'||r.providerRef!==e.providerRef||r.evidenceRef!==e.evidenceRef||r.amountMinor!==e.amountMinor||r.completedAt!==e.completedAt||e.completedAt<p.paidAt)return fail('PROVIDER_UNVERIFIED');
   seenRefundRefs.add(e.providerRef);const total=(byPayment.get(e.paymentId)??0n)+BigInt(e.amountMinor);if(total>BigInt(p.amountMinor))return fail('CONFLICT');byPayment.set(e.paymentId,total);if(within(e.completedAt))refunded+=BigInt(e.amountMinor);
  }
  if(s.refunds.some(r=>paidById.has(r.paymentId)&&r.status==='completed'&&!evidence.refunds.some(e=>e.refundId===r.id)))return fail('PROVIDER_UNVERIFIED');
  const active=s.periods.filter(p=>ids.has(p.studentId)&&p.status==='paid'&&stamp(p.startAt)&&stamp(p.endAtExclusive)&&p.startAt<=now&&now<p.endAtExclusive&&s.strikes.filter(q=>q.periodId===p.id&&q.studentId===p.studentId&&!q.excusedBy).length<2);
  if(new Set(active.map(p=>p.studentId)).size!==active.length)return fail('CONFLICT');
  const bookings=s.bookings.filter(b=>ids.has(b.studentId));if(bookings.some(b=>!stamp(b.startAt)||!['booked','attended','no-show','cancelled'].includes(b.status)))return fail('UNAVAILABLE');
  const metrics={verifiedCollectionsSen:safe(collected),completedRefundsSen:safe(refunded),netCashCollectionsSen:safe(collected-refunded),activeMemberships:active.length,distinctStudents:ids.size,attendedBookings:bookings.filter(b=>within(b.startAt)&&b.status==='attended').length,noShows:bookings.filter(b=>within(b.startAt)&&b.status==='no-show').length};
  return {ok:true,value:{definitionId:definition.id,definitionVersion:definition.version,scopeRef:scope.scopeRef,snapshotVersion:version,startAt:scope.startAt,endAtExclusive:scope.endAtExclusive,asOf:now,metrics},version};
 }catch{return fail('UNAVAILABLE');}
}
export function createAdminReportReader({store,clock=Date.now,resolveAdminSnapshot,resolveApprovedReport}){
 return async function read(request,selector){
  if(!token(selector)||typeof resolveAdminSnapshot!=='function'||typeof resolveApprovedReport!=='function')return fail('POLICY_PENDING');
  try{const snap=await store.read(),p=resolveAdminSnapshot(request,snap.state,clock());if(!permit(p))return fail('FORBIDDEN');
   const live=await store.read(),now=clock(),fresh=resolveAdminSnapshot(request,live.state,now);if(!same(p,fresh))return fail('FORBIDDEN');if(snap.version!==live.version)return fail('CONFLICT');
   const approved=resolveApprovedReport(structuredClone({selector,principal:fresh,state:live.state,version:live.version,now}));if(!exact(approved,['definition','scope','evidence']))return fail('POLICY_PENDING');
   return aggregateReport({state:live.state,version:live.version,now,...approved});
  }catch{return fail('UNAVAILABLE');}
 };
}
