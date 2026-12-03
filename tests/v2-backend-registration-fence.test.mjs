import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {openDevAuthority} from '../scripts/v2/backend/dev-authority.mjs';
import {createAccountService} from '../scripts/v2/backend/account-service.mjs';
import {createProviderEffects} from '../scripts/v2/backend/provider-effects.mjs';
import {createPaymentInbox} from '../scripts/v2/backend/payment-inbox.mjs';
import {createRegistrationService} from '../scripts/v2/backend/registration-http.mjs';
import {createRegistrationFence,registrationStore} from '../scripts/v2/backend/registration-fence.mjs';
const scope='isolated-local-test', actor='a'.repeat(43), other='b'.repeat(43), now=1800000000000,url='https://sandbox.example/checkout/fixture',ref='11111111-1111-4111-8111-111111111111';
async function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'bsr-registration-fence-')),db=openDevAuthority({scope,file:join(dir,'authority.db')});t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 let revoke=false,create=0,lookup=0,settlement=0,providerHook=async()=>{},hashHook=async()=>{},casHook=()=>{},uncertain=false;
 const store={read:db.read,async compareAndSet(v,s,n,guard){const r=await db.compareAndSet(v,s,n,current=>{casHook();return !guard||guard(current)===true;});if(uncertain&&r.status==='committed'){uncertain=false;return {status:'unconfirmed'};}return r;}};
 const mutate=async f=>{const s=await db.read();f(s.state);assert.equal((await db.compareAndSet(s.version,s.state)).status,'committed');};
 await mutate(s=>{s.proof={attemptId:'a1',parentId:'p1',studentId:'s1',consentVersion:'c1',verified:true,expiresAt:now+300000};s.policy=true;});
 const resolveProofSnapshot=(a,s)=>a===actor&&!revoke?s.proof:null;
 const resolveParent=(_r,s)=>{const p=resolveProofSnapshot(actor,s);return p&&{role:'parent',version:'proof1',...p};};
 const paymentInbox=createPaymentInbox({scope,env:{VERCEL_ENV:'preview',HITPAY_API_BASE_URL:'https://api.sandbox.hit-pay.com',HITPAY_BUSINESS_ID:'merchant',HITPAY_WEBHOOK_SALT:'fixture'},store,clock:()=>now,signatures:{verify:()=>true,decode:b=>Buffer.from(b).toString(),digest:b=>createHash('sha256').update(b).digest('hex')},lookupSettlement:async({operationId,checkoutProviderRef,businessId,eventKeys})=>{settlement++;return {operationId,checkoutOperationId:operationId,checkoutProviderRef,businessId,evidenceRef:eventKeys[0],providerRef:'settlement1',amountMinor:36000,currency:'MYR',environment:'sandbox',kind:'manual-membership',authenticated:true,state:'succeeded',refundedMinor:0,paidAt:now-1};}});
 const receipt=x=>({...x,providerRef:ref,checkoutUrl:url});
 const effects=createProviderEffects({scope,store,clock:()=>now,resolveParent,checkout:{isAllowedCheckoutUrl:x=>x===url,create:async x=>{create++;await providerHook();return receipt(x);},lookup:async x=>{lookup++;return receipt(x);}}});
 const accounts=createAccountService({store,clock:()=>now,newId:randomUUID,crypto:{hashPin:async()=>{await hashHook();return 'fictional-hash';}},limits:{global:3,nickname:3,windowMs:1000,sessionMs:1000},dummyCredential:'dummy',resolveParentProof:async a=>resolveProofSnapshot(a,(await store.read()).state),resolveParentProofSnapshot:resolveProofSnapshot,observePayment:paymentInbox.observe,resolvePeriod:async()=>({startAt:now,endAtExclusive:now+10000}),initializeAcademic:({studentId})=>({ledger:{studentId,version:'ledger1',progress:[],quizzes:[],builds:[],completedLevels:[],commands:[],audit:[]},catalog:{levels:Array.from({length:6},(_,i)=>({level:i+1,version:'catalog1',approved:true,activities:['learning','building','quiz'].map(mode=>({id:mode,mode}))}))}})});
 const cfg={scope,store,clock:()=>now,resolveProofSnapshot,accounts,effects,approveAction:({state})=>state.policy&&!revoke,isAllowedCheckoutUrl:x=>x===url,requireFencedAuthorities:true};
 const svc=createRegistrationService(cfg),command=async(action,input={},a=actor)=>svc.command({},a,action,{attemptId:'a1',...(action==='status'?{}:{expectedVersion:(await store.read()).version}),...input});
 const pay=async()=>{assert.equal((await command('begin')).ok,true);assert.equal((await command('checkout/open')).ok,true);const s=await store.read();const op=s.state.providerEffects[0].operationId;assert.equal((await paymentInbox.receive(Buffer.from(JSON.stringify({business_id:'merchant',reference_number:'bes-v2-'+op,id:ref})),'fixture')).ok,true);assert.equal((await command('checkout/reconcile')).ok,true);};
 return {store,db,mutate,command,cfg,accounts,effects,pay,counts:()=>({create,lookup,settlement}),setProviderHook:f=>providerHook=f,setHashHook:f=>hashHook=f,setCasHook:f=>casHook=f,setRevoked:x=>revoke=x,setUncertain:()=>uncertain=true};
}
const details={fullName:'Fictional Student',dob:'2014-01-01',nickname:'fixture',pin:'123456'};
test('actual provider reservation guard rejects revocation inside SQLite lock before any create',async t=>{const f=await fixture(t);assert.equal((await f.command('begin')).ok,true);f.setCasHook(()=>f.setRevoked(true));assert.equal((await f.command('checkout/open')).ok,false);assert.equal(f.counts().create,0);assert.equal((await f.store.read()).state.providerEffects,undefined);});
test('actual provider create may become uncertain after reservation; no bind or duplicate create; lookup-only recovery',async t=>{const f=await fixture(t);await f.command('begin');f.setProviderHook(async()=>f.setRevoked(true));assert.equal((await f.command('checkout/open')).ok,false);const saved=await f.store.read();assert.equal(saved.state.providerEffects[0].state,'reserved');f.setRevoked(false);assert.equal((await f.command('checkout/open')).ok,false);assert.equal((await f.command('checkout/recover')).value.checkoutUrl,url);assert.deepEqual(f.counts(),{create:1,lookup:1,settlement:0});});
test('stale version reaches actual account transaction only through original fence; no attempt committed',async t=>{const f=await fixture(t);const s=await f.store.read();const fence=createRegistrationFence({store:f.store,expectedVersion:s.version,action:'begin',attemptId:'a1',actor,authorize:()=>true});await f.mutate(x=>x.policy=false);assert.equal((await f.accounts.begin(actor,'a1',fence)).error,'CONFLICT');assert.equal((await f.store.read()).state.attempts.length,0);});
test('consent change during hashing aborts actual completion; no student, ledger, assignment or notice',async t=>{const f=await fixture(t);await f.pay();f.setHashHook(async()=>f.mutate(s=>s.proof.consentVersion='c2'));const r=await f.command('complete',details);assert.equal(r.ok,false);const s=(await f.store.read()).state;assert.equal(s.students.length,0);assert.equal(s.learningLedgers,undefined);assert.equal(s.catalogAssignments,undefined);assert.equal(s.outbox.filter(x=>x.kind==='registration-confirmed').length,0);assert.equal(s.attempts[0].status,'paid');});
test('cross-student checkout and cross-attempt capability reuse denied before provider calls',async t=>{const f=await fixture(t);await f.command('begin');assert.equal((await f.command('checkout/open',{},other)).code,'FORBIDDEN');assert.equal((await f.command('checkout/open',{attemptId:'sibling'})).code,'FORBIDDEN');const s=await f.store.read(),fence=createRegistrationFence({store:f.store,expectedVersion:s.version,action:'checkout/open',attemptId:'a1',actor,authorize:()=>true});assert.equal((await f.effects.openCheckout({},'sibling',fence)).ok,false);assert.equal(f.counts().create,0);});
test('uncertain committed provider reservation prohibits send; subsequent lookup never recreates',async t=>{const f=await fixture(t);await f.command('begin');f.setUncertain();assert.equal((await f.command('checkout/open')).ok,false);assert.equal(f.counts().create,0);assert.equal((await f.store.read()).state.providerEffects[0].state,'reserved');assert.equal((await f.command('checkout/open')).ok,false);assert.equal(f.counts().create,0);});
test('actual payment inbox and atomic completion commit account, enrollment, outbox once; revocation rollback',async t=>{const f=await fixture(t);await f.pay();f.setCasHook(()=>f.setRevoked(true));assert.equal((await f.command('complete',details)).ok,false);let s=(await f.store.read()).state;assert.equal(s.students.length,0);assert.equal(s.learningLedgers,undefined);assert.equal(s.attempts[0].status,'paid');f.setCasHook(()=>{});f.setRevoked(false);assert.equal((await f.command('complete',details)).value.status,'complete');s=(await f.store.read()).state;assert.equal(s.students.length,1);assert.equal(s.learningLedgers.length,1);assert.equal(s.catalogAssignments.length,1);assert.equal(s.payments.length,1);assert.equal(s.periods.length,1);assert.equal(s.outbox.filter(x=>x.kind==='registration-confirmed').length,1);assert.equal((await f.command('complete',details)).ok,false);});
test('strict factory rejects unfenced injected services and wrong store',async t=>{const f=await fixture(t);assert.throws(()=>createRegistrationService({...f.cfg,accounts:{}}),/FENCED_AUTHORITIES_REQUIRED/);assert.throws(()=>createRegistrationService({...f.cfg,effects:{}}),/FENCED_AUTHORITIES_REQUIRED/);assert.throws(()=>createRegistrationService({...f.cfg,store:{...f.store}}),/FENCED_AUTHORITIES_REQUIRED/);});

test('registration fence preserves the admitted request-mutation receipt path and advances its version',async t=>{
 const state={attempts:[],students:[],periods:[],payments:[],outbox:[],rates:[],sessions:[],refunds:[],audit:[],bookings:[],strikes:[],commands:[],waitlist:[],offers:[],attendance:[],grants:[],providerEffects:[],paymentInbox:[]};
 let version='v1',writes=0;
 const store={
  async read(){return {version,state:structuredClone(state)};},
  async compareAndSet(expected,next,newVersion='v2',guard=()=>true){
   if(expected!==version||guard(state)!==true)return {status:'conflict'};
   for(const key of Object.keys(state))delete state[key];
   Object.assign(state,structuredClone(next));version=newVersion;return {status:'committed',version};
  }
 };
 const proof={attemptId:'a1',parentId:'p1',studentId:'s1',consentVersion:'c1',verified:true,expiresAt:2000};
 const requestMutation=async ({expectedVersion,state:next,guard})=>{writes++;return store.compareAndSet(expectedVersion,next,'v2',guard);};
 const accounts=createAccountService({store,requestMutation,clock:()=>1000,newId:()=> 'new-id',limits:{global:3,nickname:3,windowMs:1000,sessionMs:1000},dummyCredential:'dummy',
  crypto:{hashPin:async()=> 'hash',verifyPin:async()=>true,rateDigest:()=> 'digest',sessionToken:()=> 'token',sessionDigest:()=> 'digest'},
  resolveParentProof:async actor=>actor=== 'a'.repeat(43)?proof:null,
  resolveParentProofSnapshot:(actor,s)=>actor=== 'a'.repeat(43)?s.proof??proof:null,
  observePayment:async()=>null,resolvePeriod:async()=>null,resolveAdmin:async()=>null
 });
 const actor='a'.repeat(43);
 const fence=createRegistrationFence({store,expectedVersion:'v1',action:'begin',attemptId:'a1',actor,authorize:()=>true});
 assert.equal(accounts.supportsRegistrationFence(store),true);
 const result=await accounts.begin(actor,'a1',fence);
 assert.equal(result.ok,true);
 assert.equal(writes,1);
 assert.equal(version,'v2');
 assert.equal(state.attempts.length,1);
 assert.equal((await registrationStore(store,fence,'begin','a1',actor).read()).version,'v2');
});
