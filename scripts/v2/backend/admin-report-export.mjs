// Audit-only aggregate export authorization. No renderer, provider, or route activation.
import {createHash,randomUUID} from 'node:crypto';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const stamp=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
const keys=['definitionId','definitionVersion','scopeRef','snapshotVersion','startAt','endAtExclusive','asOf','metrics'];
const metrics=['verifiedCollectionsSen','completedRefundsSen','netCashCollectionsSen','activeMemberships','distinctStudents','attendedBookings','noShows'];
const permit=p=>p?.role==='admin'&&token(p.actorId)&&token(p.version)&&Array.isArray(p.permissions)&&['read','aggregate','export'].every(a=>p.permissions.includes('admin:module:reports:'+a));
const same=(a,b)=>permit(a)&&permit(b)&&a.actorId===b.actorId&&a.version===b.version;
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fail=()=>({ok:false});
const validBatch=b=>exact(b,keys)&&keys.slice(0,4).every(k=>token(b[k]))&&[b.startAt,b.endAtExclusive,b.asOf].every(stamp)&&b.startAt<b.endAtExclusive&&b.endAtExclusive<=b.asOf&&exact(b.metrics,metrics)&&metrics.every(k=>Number.isSafeInteger(b.metrics[k])&&(k==='netCashCollectionsSen'||b.metrics[k]>=0))&&BigInt(b.metrics.verifiedCollectionsSen)-BigInt(b.metrics.completedRefundsSen)===BigInt(b.metrics.netCashCollectionsSen);
const canonical=b=>[...keys.slice(0,7).map(k=>b[k]),...metrics.map(k=>b.metrics[k])];
export function createReportExportAudit({store,clock=Date.now,resolveAdminSnapshot,recomputeReport,newId=randomUUID}){
 return async function record(request,input){
  if(!exact(input,['selector','format','batch'])||!token(input.selector)||!['xlsx','pdf'].includes(input.format)||!validBatch(input.batch)||typeof resolveAdminSnapshot!=='function'||typeof recomputeReport!=='function')return fail();
  const {selector,format,batch}=input,hash=digest(canonical(batch));
  try{
   const snap=await store.read(),now=clock(),p=resolveAdminSnapshot(request,snap.state,now);if(!permit(p)||!stamp(now)||batch.asOf>now||snap.version!==batch.snapshotVersion)return fail();
   // Trusted recomputation uses the exact current authority and original asOf, with fresh policy at now.
   const matches=(state,principal,at)=>{const r=recomputeReport({request,state,principal,selector,format,snapshotVersion:snap.version,asOf:batch.asOf,now:at});return r?.ok===true&&validBatch(r.value)&&r.version===snap.version&&digest(canonical(r.value))===hash;};
   if(!matches(snap.state,p,now))return fail();
   const auditRef=newId(),version=newId();if(![auditRef,version].every(token)||new Set([auditRef,version,snap.version]).size!==3||!Array.isArray(snap.state.audit)||snap.state.audit.some(a=>a.id===auditRef))return fail();
   const s=structuredClone(snap.state);s.audit.push({id:auditRef,actorId:p.actorId,role:'admin',action:'admin/report/export',reason:'authorized-aggregate-export',selector,format,definitionId:batch.definitionId,definitionVersion:batch.definitionVersion,scopeRef:batch.scopeRef,snapshotVersion:batch.snapshotVersion,startAt:batch.startAt,endAtExclusive:batch.endAtExclusive,asOf:batch.asOf,batchSha256:hash,at:now,version});
   const saved=await store.compareAndSet(snap.version,s,version,current=>{const at=clock(),fresh=resolveAdminSnapshot(request,current,at);return stamp(at)&&at>=batch.asOf&&same(p,fresh)&&matches(current,fresh,at);});
   // No bytes may leave on uncertain or stale CAS; a new report requires a fresh read and authorization.
   return saved?.status==='committed'&&saved.version===version?{ok:true,snapshotVersion:snap.version,auditRef}:fail();
  }catch{return fail();}
 };
}
