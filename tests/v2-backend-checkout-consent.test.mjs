import test from 'node:test';
import assert from 'node:assert/strict';
import {checkoutConsentMatches} from '../scripts/v2/backend/checkout-consent.mjs';
const principal={role:'parent',parentId:'p1',version:'v1',attemptId:'a1',studentId:'s1',consentVersion:'c1'};
const attempt={id:'a1',parentId:'p1',studentId:'s1',consentVersion:'c1'};
test('exact verified parent, student, attempt and consent binding admits only the selected checkout',()=>{
 assert.equal(checkoutConsentMatches(principal,attempt),true);
 for(const patch of [{id:'a2'},{studentId:'s2'},{parentId:'p2'},{consentVersion:'c2'}])assert.equal(checkoutConsentMatches(principal,{...attempt,...patch}),false);
});
test('parent identity without explicit consent scope, invalid versions and other roles fail closed',()=>{
 assert.equal(checkoutConsentMatches({role:'parent',parentId:'p1',version:'v1'},attempt),false);
 for(const patch of [{version:'absent'},{role:'student'},{attemptId:undefined},{consentVersion:''}])assert.equal(checkoutConsentMatches({...principal,...patch},attempt),false);
 assert.equal(checkoutConsentMatches(principal,null),false);
});
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDevAuthority} from '../scripts/v2/backend/dev-authority.mjs';
import {createParentConsentAuthority} from '../scripts/v2/backend/parent-consent.mjs';
import {createProviderEffects} from '../scripts/v2/backend/provider-effects.mjs';
async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'bes-consent-fence-')),file=join(dir,'db.sqlite'),a=openDevAuthority({file,scope:'isolated-local-test'}),b=openDevAuthority({file,scope:'isolated-local-test'});t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true});});
 let now=100000,creates=0;const actor='a'.repeat(43),crypto={sessionDigest:x=>createHash('sha256').update(x).digest('hex')},date=x=>({$date:new Date(x).toISOString()}),session={sessionDigest:crypto.sessionDigest(actor),accountId:'1'.repeat(64),accountType:'student-email-proof-v2',createdAt:date(now),expiresAt:date(now+300000),revokedAt:null,stateVersion:'v1'};
 const makeConsent=store=>createParentConsentAuthority({scope:'isolated-local-test',store,crypto,clock:()=>now,selectApprovedConsent:()=>({approved:true,attemptId:'a1',studentId:'s1',parentId:'p1',consentVersion:'c1'})}),consent=makeConsent(a);
 assert.equal(await consent.otpStore.insert('AuthSessions',session.sessionDigest,session),true);assert.equal((await consent.recordConsent(actor,{attemptId:'a1',consentVersion:'c1',accepted:true})).ok,true);
 const snap=await a.read();snap.state.attempts=[{...attempt,status:'awaiting-payment',amountMinor:36000,currency:'MYR'},{...attempt,id:'a2',studentId:'s2',status:'awaiting-payment',amountMinor:36000,currency:'MYR'}];assert.equal((await a.compareAndSet(snap.version,snap.state)).status,'committed');
 const checkout={isAllowedCheckoutUrl:url=>url==='https://sandbox.example/fixture',create:async x=>{creates++;return {...x,providerRef:'fixture-checkout',checkoutUrl:'https://sandbox.example/fixture'};}};
 const make=(store,resolveParent=consent.resolveParentSnapshot)=>createProviderEffects({scope:'isolated-local-test',store,clock:()=>now,resolveParent,checkout});
 return {a,b,actor,make,creates:()=>creates,expire:()=>{now+=300000;},revoke:()=>makeConsent(b).otpStore.replaceIfVersion('AuthSessions',session.sessionDigest,'v1',{...session,revokedAt:date(now),stateVersion:'v2'})};
}
test('actual consent resolver and checkout coordinator deny a same-parent sibling before reservation or provider call',async t=>{const f=await setup(t),a=f.make(f.a),b=f.make(f.b);assert.equal((await a.openCheckout(f.actor,'a2')).code,'FORBIDDEN');assert.equal((await b.reconcileCheckout(f.actor,'a2')).code,'FORBIDDEN');assert.equal(f.creates(),0);assert.equal((await f.a.read()).state.providerEffects,undefined);assert.equal((await a.openCheckout(f.actor,'a1')).ok,true);assert.equal((await b.openCheckout(f.actor,'a1')).ok,true);assert.equal(f.creates(),1);assert.equal((await f.b.read()).state.providerEffects.length,1);});
test('consent expiry at the SQLite reservation fence prevents the external checkout',async t=>{const f=await setup(t),wrapper={read:()=>f.a.read(),compareAndSet:async(...args)=>{f.expire();return f.a.compareAndSet(...args);}};assert.equal((await f.make(wrapper).openCheckout(f.actor,'a1')).ok,false);assert.equal(f.creates(),0);assert.equal((await f.b.read()).state.providerEffects,undefined);});
test('revocation between checkout receipt reads blocks reuse of the existing hosted URL',async t=>{const f=await setup(t);assert.equal((await f.make(f.a).openCheckout(f.actor,'a1')).ok,true);let reads=0;const wrapper={read:async()=>{if(++reads===2)assert.equal(await f.revoke(),true);return f.a.read();},compareAndSet:(...args)=>f.a.compareAndSet(...args)};assert.equal((await f.make(wrapper).openCheckout(f.actor,'a1')).code,'RECONCILIATION_REQUIRED');assert.equal((await f.make(f.b).openCheckout(f.actor,'a1')).code,'FORBIDDEN');assert.equal(f.creates(),1);});
