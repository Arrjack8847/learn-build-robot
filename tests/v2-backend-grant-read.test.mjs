import test from 'node:test';
import assert from 'node:assert/strict';
import {createGrantReader} from '../scripts/v2/backend/grant-read.mjs';
const now=Date.parse('2026-11-30T10:00:00+08:00');
const request=new Request('https://isolated.example/student');
function fixture(){
 const principal={role:'student',studentId:'s1',version:'auth-v1'},ctx={principal,deviceId:'device-one'};
 const state={periods:[{id:'p1',studentId:'s1',status:'paid',startAt:now-1000,endAtExclusive:now+3600000}],strikes:[],grants:[{id:'g1',studentId:'s1',periodId:'p1',attendanceId:'a1',state:'active',authorizedAt:now-1000,startsAt:now-1000,endsAt:now+1800000,deviceBinding:'device-one'}],attendance:[{id:'a1',studentId:'s1',periodId:'p1',bookingId:'b1'}],bookings:[{id:'b1',studentId:'s1',periodId:'p1',status:'attended'}]};
 const f={state,ctx,now,reads:0,seen:[],version:'state-v1'};
 f.store={read:async()=>{f.reads++;return {state:structuredClone(f.state),version:f.version}}};
 f.auth={resolveSnapshot:r=>r===request?f.ctx:null};
 f.reader=(projectGrant=c=>{f.seen.push(c);return {status:'projection-fixture',grant:null}})=>createGrantReader({store:f.store,auth:f.auth,clock:()=>f.now,projectGrant});
 return f;
}
test('read binding passes only current account authority and opaque aggregate version to master projection',async()=>{const f=fixture();f.state.grants.push({...f.state.grants[0],id:'foreign',studentId:'s2'});const r=await f.reader()(request);assert.deepEqual(r,{ok:true,value:{status:'projection-fixture',grant:null},version:'state-v1'});assert.equal(f.reads,2);assert.equal(f.seen[0].grant.id,'g1');assert.equal(f.seen[0].grant.version,'state-v1');assert.equal(f.seen[0].membership.status,'active');assert.equal(f.seen[0].deviceId,'device-one');assert.equal(f.seen[0].now,now);});
test('missing master projection or authenticated student fails closed',async()=>{const f=fixture();assert.deepEqual(await f.reader(null)(request),{ok:false,code:'UNAVAILABLE'});assert.deepEqual(await f.reader()(new Request(request.url)),{ok:false,code:'UNAUTHENTICATED'});assert.equal(f.seen.length,0);});
test('pre-start pending grant is not supplied an invented clock or device',async()=>{const f=fixture();Object.assign(f.state.grants[0],{state:'authorized',startsAt:null,endsAt:null,deviceBinding:null});await f.reader()(request);assert.equal(f.seen[0].grant.startsAt,null);assert.equal(f.seen[0].grant.endsAt,null);assert.equal(f.seen[0].grant.deviceId,null);});
test('suspension and missing attendance block eligible grant projection',async()=>{const f=fixture();f.state.strikes=[{studentId:'s1',periodId:'p1'},{studentId:'s1',periodId:'p1'}];await f.reader()(request);assert.equal(f.seen[0].membership,null);assert.equal(f.seen[0].grant,null);f.state.strikes=[];f.state.bookings[0].periodId='foreign-period';assert.deepEqual(await f.reader()(request),{ok:false,code:'FORBIDDEN'});});
test('duplicate current grant and duplicate active period fail closed',async()=>{const f=fixture();f.state.grants.push({...f.state.grants[0],id:'g2'});assert.deepEqual(await f.reader()(request),{ok:false,code:'CONFLICT'});f.state.grants.pop();f.state.periods.push({...f.state.periods[0],id:'p2'});assert.deepEqual(await f.reader()(request),{ok:false,code:'CONFLICT'});});
test('changed state version and revoked session between reads fail closed',async()=>{const f=fixture(),read=f.store.read;f.store.read=async()=>{if(f.reads===1)f.version='state-v2';return read()};assert.deepEqual(await f.reader()(request),{ok:false,code:'CONFLICT'});f.reads=0;f.store.read=async()=>{if(f.reads===1)f.ctx=null;return read()};assert.deepEqual(await f.reader()(request),{ok:false,code:'UNAUTHENTICATED'});assert.equal(f.seen.length,0);});

test('actual SQLite authority retains grant projection across reopen and rejects a concurrent revocation snapshot',async()=>{
 const {openDevAuthority}=await import('../scripts/v2/backend/dev-authority.mjs'),{mkdtempSync,rmSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const dir=mkdtempSync(join(tmpdir(),'bes-grant-read-')),file=join(dir,'authority.sqlite'),f=fixture();let a,b;
 try{
  a=openDevAuthority({file,scope:'isolated-local-test'});const initial=await a.read();assert.equal((await a.compareAndSet(initial.version,{...initial.state,...f.state},'persisted-v1')).status,'committed');a.close();a=null;
  a=openDevAuthority({file,scope:'isolated-local-test'});b=openDevAuthority({file,scope:'isolated-local-test'});
  const bind=store=>createGrantReader({store,auth:f.auth,clock:()=>now,projectGrant:c=>{f.seen.push(c);return {status:'projection-fixture',grant:null}}});
  const restored=await bind(a)(request);assert.equal(restored.version,'persisted-v1');assert.equal(f.seen[0].grant.id,'g1');
  let reads=0;const interleaved={read:async()=>{if(++reads===2){const before=await b.read();before.state.grants[0].state='revoked';before.state.grants[0].deviceBinding=null;assert.equal((await b.compareAndSet(before.version,before.state,'persisted-v2')).status,'committed');}return a.read()}};
  assert.deepEqual(await bind(interleaved)(request),{ok:false,code:'CONFLICT'});assert.equal(f.seen.length,1);
  assert.equal((await bind(a)(request)).version,'persisted-v2');assert.equal(f.seen[1].grant,null);
 }finally{a?.close();b?.close();rmSync(dir,{recursive:true,force:true});}
});
