// Independent acceptance contract; no mocks qualify as live evidence.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {emptyAuthority} from '../backend/dev-authority.mjs';

const clone=structuredClone;
export function registerStorageAcceptance(open) {
 const run=(name,fn)=>test(name,async()=>{
  const namespace='qa-v2-'+randomUUID();
  // open must provision an isolated fictional namespace on the development site.
  const a=await open(namespace), b=await open(namespace);
  try { await fn(a,b,namespace); } finally { await a.close?.(); await b.close?.(); }
 });
 run('persistent fictional state and independent consistent read',async(a,b,n)=>{
  const s=await a.read(), next=clone(s.state);
  next.audit.push({id:n,action:'fictional-acceptance'});
  const v=randomUUID(); assert.equal((await a.compareAndSet(s.version,next,v)).status,'committed');
  assert.deepEqual(await b.read(),{version:v,state:next});
 });
 run('concurrent competing CAS has exactly one winner',async(a,b,n)=>{
  const s=await a.read(), t=await b.read(); assert.equal(s.version,t.version);
  const x=clone(s.state),y=clone(t.state);
  x.audit.push({id:n+'-a'}); y.audit.push({id:n+'-b'});
  const v=randomUUID(),w=randomUUID();
  const results=await Promise.all([a.compareAndSet(s.version,x,v),b.compareAndSet(t.version,y,w)]);
  assert.deepEqual(results.map(r=>r.status).sort(),['committed','conflict']);
  const winner=results[0].status==='committed';
  assert.deepEqual(await b.read(),{version:winner?v:w,state:winner?x:y});
  assert.equal((await a.compareAndSet(s.version,x,randomUUID())).status,'conflict');
 });
 run('commit guard denies mutation without changing state',async(a,b)=>{
  const s=await a.read(),next=clone(s.state);next.audit.push({id:randomUUID()});
  let called=0;const r=await a.compareAndSet(s.version,next,randomUUID(),current=>{called++;assert.deepEqual(current,s.state);return false});
  assert.equal(r.status,'conflict');assert.ok(called>0);assert.deepEqual(await b.read(),s);
 });
 for(const [collection,key] of [['students','normalizedNickname'],['payments','providerRef'],['payments','attemptId'],['sessions','digest']]){
  run('reject duplicate '+collection+'.'+key,async(a,b)=>{
   const s=await a.read(),next=clone(s.state);
   const row=i=>({id:'qa-'+i,normalizedNickname:'nickname-'+i,providerRef:'provider-'+i,attemptId:'attempt-'+i,digest:'digest-'+i,[key]:'duplicate'});
   next[collection].push(row(1),row(2));
   let result;try{result=await a.compareAndSet(s.version,next,randomUUID())}catch(e){assert.match(String(e),/UNIQUE_CONSTRAINT|INVALID_STATE/)}
   assert.notEqual(result?.status,'committed');assert.deepEqual(await b.read(),s);
  });
 }
}
// Mandatory service-level scenarios: execute through integrated candidate, not direct seeded CAS.
// 1 restart independent service process and read fictional registration.
// 2 four occupied seats; race two eligible students for fifth; exactly five durable bookings.
// 3 replay authenticated sandbox settlement concurrently; one payment, period, receipt.
// 4 register NFKC/case/space-equivalent nicknames concurrently; exactly one student.
// 5 renew membership; retain original immutable period and payment; no overlap.
// 6 revoke session; old token denied for reads and writes.
// 7 revoke authorization after snapshot before CAS; no mutation or success receipt.
// 8 conflicting expected versions; losing mutation cannot overwrite winner.
// 9 interrupt actual transport before send and after server commit before response;
//   independently read durable state; unknown result must not become false success.
// 10 reconcile same request ID; exactly one effect; altered payload rejected.
// 11 two fictional parents and students; cross-account read/write/receipt denied.
// 12 restart and renew after checkpoint/quiz/final-build; retain ledger and audit linkage.
// All twelve require candidate SHA, development site identity, independent readback,
// sanitized evidence, and no real payment or real student data. No overall PASS on skips.
