import test from 'node:test';
import assert from 'node:assert/strict';
import {createWixAuthority,createReadOnlyWixTransport} from './wix-authority.mjs';
const empty=()=>Object.fromEntries('attempts students periods payments outbox rates sessions refunds audit bookings strikes commands waitlist offers attendance grants'.split(' ').map(k=>[k,[]]));
function fixture(){
 let row={schemaVersion:1,stateVersion:'initial',stateJson:JSON.stringify(empty())},interrupt=false;
 const transport={async readStrong(){return structuredClone(row)},async atomicGuardedReplace({expected,guard,next}){
 if(row.stateVersion!==expected||guard(JSON.parse(row.stateJson))!==true)return {status:'conflict'};
 row=structuredClone(next);if(interrupt)throw Error('lost response');return {status:'committed',version:next.stateVersion};
 }};
 return {store:createWixAuthority({transport,collection:'V2PersistentAuthority',recordId:'fixture',scope:'isolated-wix-preview'}),interrupt(){interrupt=true}};
}
test('concurrent writers cannot both win',async()=>{const {store}=fixture();const s=await store.read();const results=await Promise.all([store.compareAndSet(s.version,s.state,'one'),store.compareAndSet(s.version,s.state,'two')]);assert.deepEqual(results.map(x=>x.status).sort(),['committed','conflict']);});
test('duplicate normalized identity rejected',async()=>{const {store}=fixture();const s=await store.read();s.state.students.push({id:'a',normalizedNickname:'same'},{id:'b',normalizedNickname:'same'});await assert.rejects(store.compareAndSet(s.version,s.state),/UNIQUE_CONSTRAINT/);});
test('duplicate payment rejected',async()=>{const {store}=fixture();const s=await store.read();s.state.payments.push({id:'a',providerRef:'same',attemptId:'a'},{id:'b',providerRef:'same',attemptId:'b'});await assert.rejects(store.compareAndSet(s.version,s.state),/UNIQUE_CONSTRAINT/);});
test('guard expires at simulated commit boundary',async()=>{const {store}=fixture();const s=await store.read();let calls=0;assert.equal((await store.compareAndSet(s.version,s.state,'next',()=>++calls===1)).status,'conflict');assert.equal((await store.read()).version,s.version);});
test('lost response is unconfirmed; strong read recovers version',async()=>{const f=fixture();const s=await f.store.read();f.interrupt();assert.equal((await f.store.compareAndSet(s.version,s.state,'next')).status,'unconfirmed');assert.equal((await f.store.read()).version,'next');assert.equal((await f.store.compareAndSet(s.version,s.state,'other')).status,'conflict');});
test('read-only transport never authorizes writes',async()=>{const transport=createReadOnlyWixTransport({get:async()=>({schemaVersion:1,stateVersion:'initial',stateJson:JSON.stringify(empty())})});const store=createWixAuthority({transport,collection:'fixture',recordId:'fixture',scope:'isolated-wix-preview'});const s=await store.read();assert.equal((await store.compareAndSet(s.version,s.state)).status,'unconfirmed');});
test('bounded storage rejects oversized state',async()=>{const {store}=fixture();const s=await store.read();s.state.audit.push({text:'x'.repeat(100001)});await assert.rejects(store.compareAndSet(s.version,s.state),/AUTHORITY_LIMIT/);});
