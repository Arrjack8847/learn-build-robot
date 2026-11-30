import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {openDevAuthority} from '../scripts/v2/backend/dev-authority.mjs';
import {createLocalAuthRuntime} from '../scripts/v2/backend/auth-runtime.mjs';
import {createStudentClient} from '../src/components/v2/student/student-api.mjs';
// No browser, real student, provider or network. This composes the actual client,
// Request/Response auth handler, legacy crypto and durable SQLite test authority.
const origin='https://isolated.example';
async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'bsr-master-')),file=join(dir,'authority.sqlite');
 let store=openDevAuthority({file,scope:'isolated-local-test'}),now=Date.now(),cookie='';
 const proofs=new Map(),payments=new Map();
 const config={origin,env:{VERCEL_ENV:'preview',V2_LOCAL_AUTHORITY:'isolated-local-test',STUDENT_AUTH_SECRET:randomBytes(32).toString('hex')},clock:()=>now,limits:{global:20,nickname:5,windowMs:60000,sessionMs:120000},resolveParentProof:async x=>proofs.get(x),observePayment:async x=>payments.get(x),resolvePeriod:async({paidAt})=>({startAt:paidAt,endAtExclusive:paidAt+86400000}),resolveAdmin:async()=>null};
 let runtime=await createLocalAuthRuntime({...config,store});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true})});
 async function register(){
  proofs.set('proof',{attemptId:'attempt',parentId:'parent',studentId:'student',consentVersion:'consent',verified:true,expiresAt:now+300000});
  assert.equal((await runtime.accounts.begin('proof','attempt')).ok,true);
  const details={attemptId:'attempt',fullName:'Fictional Student',dob:'2014-01-01',nickname:'Robot',pin:'012345'};
  assert.equal((await runtime.accounts.complete('proof',details)).ok,false);
  payments.set('attempt',{environment:'sandbox',kind:'manual-membership',authenticated:true,state:'succeeded',refundedMinor:0,currency:'MYR',providerRef:'simulated-pay',evidenceRef:'simulated-evidence',paidAt:now,attemptId:'attempt',studentId:'student',parentId:'parent',amountMinor:36000});
  const first=await runtime.accounts.reconcile('attempt');assert.equal(first.ok,true);assert.deepEqual(await runtime.accounts.reconcile('attempt'),first);
  assert.equal((await runtime.accounts.complete('proof',details)).ok,true);
 }
 // The test transport supplies browser-owned origin/fetch metadata and a private
 // cookie jar. The actual client must supply the custom anti-CSRF header itself.
 const client=createStudentClient(async(path,init)=>{
  const headers=new Headers(init.headers);headers.set('origin',origin);headers.set('sec-fetch-site','same-origin');if(cookie)headers.set('cookie',cookie);
  const response=await runtime.handle(new Request(origin+path,{...init,headers}));
  const set=response.headers.get('set-cookie');if(set){assert.match(set,/Secure; HttpOnly; SameSite=Strict/);cookie=set.includes('Max-Age=0')?'':set.split(';')[0];}
  return response;
 });
 const principal=()=>runtime.resolvePrincipal(new Request(origin+'/api/v2/auth/sign-out',{headers:{cookie}}));
 return {register,client,principal,advance:n=>now+=n,async reopen(){store.close();store=openDevAuthority({file,scope:'isolated-local-test'});runtime=await createLocalAuthRuntime({...config,store})},read:()=>store.read(),raw:request=>runtime.handle(request),get cookie(){return cookie}};
}
test('actual client and auth handler share persistent account and payment records',async t=>{const f=await setup(t);await f.register();const r=await f.client.signIn(' Ｒobot ','012345');assert.equal(r.ok,true);assert.equal(r.source,'fixture');assert.equal(r.value.status,'signed-in');assert.equal(JSON.stringify(r).includes('token'),false);assert.equal((await f.principal()).studentId,'student');const {state}=await f.read();assert.equal(state.payments.length,1);assert.equal(state.periods[0].paidPriceMinor,36000);assert.equal(state.outbox.length,2);assert.notEqual(state.students[0].pinHash,'012345');assert.notEqual(state.sessions[0].digest,f.cookie.split('=')[1]);await f.reopen();assert.equal((await f.principal()).studentId,'student');assert.equal((await f.client.signOut()).value.status,'signed-out');assert.equal(await f.principal(),null);});
test('client authentication expiry and wrong PIN fail closed',async t=>{const f=await setup(t);await f.register();assert.equal((await f.client.signIn('Robot','999999')).ok,false);assert.equal((await f.client.signIn('Robot','012345')).ok,true);f.advance(120000);assert.equal(await f.principal(),null);});
test('actual handler rejects absent anti-CSRF header and cross-origin request',async t=>{const f=await setup(t);await f.register();for(const headers of [{origin,'sec-fetch-site':'same-origin','content-type':'application/json'},{origin:'https://other.example','sec-fetch-site':'cross-site','content-type':'application/json','x-stem-student-auth':'1'}]){const r=await f.raw(new Request(origin+'/api/v2/auth/sign-in',{method:'POST',headers,body:JSON.stringify({nickname:'Robot',pin:'012345'})}));assert.equal(r.status,403);}});
