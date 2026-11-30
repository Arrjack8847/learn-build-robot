import test from "node:test";
import assert from "node:assert/strict";
import { createAdminApiAdapter } from "../src/components/v2/admin/canonical-admin.mjs";
const stamp = 1796018400000;
const grant = {id:"grant-1",version:"opaque_v2",title:"Fictional grant",detail:"Account-bound",status:"active",allowedActions:["extend","shorten","terminate"],deviceId:"private"};
const booking = {id:"booking-1",version:"booking-v1",title:"Fictional booking",detail:"Robotics",status:"booked",allowedActions:["checkIn","walkIn"]};
const attempt = {id:"attempt-1",version:"attempt-v1",title:"Fictional attempt",detail:"Inspection",status:"submitted",allowedActions:["pass","fail"]};
const good = (value,requestId="read-1") => ({ok:true,value,requestId,serverNow:stamp,source:"verified",version:"view-v1"});
const denied = (code="FORBIDDEN",requestId="read-1") => ({ok:false,code,requestId,serverNow:stamp});
const response = body => new Response(JSON.stringify(body),{status:body.ok?200:403,headers:{"Content-Type":"application/json"}});
const command = {action:"extend",targetId:"grant-1",expectedVersion:"opaque_v2",requestId:"cmd-1",reason:"Physical session",minutes:10};
function harness({readOverride,writeOverride,statusOverride}={}) {
  const calls=[];
  const adapter=createAdminApiAdapter(async(path,init)=>{
    calls.push({path,init});
    if(path.startsWith("/api/v2/admin/module/")){
      const module=path.split("/").at(-1);
      const rows=({sessions:[grant],bookings:[booking],assessments:[attempt]})[module];
      const base=rows?good({actorLabel:"Fictional operator",readable:["sessions","bookings","assessments"],rows,cursor:module==="bookings"?"next":null}):denied();
      return response(readOverride?readOverride(module,base):base);
    }
    if(path==="/api/v2/admin/command") {
      const payload=JSON.parse(init.body);
      return response(writeOverride?await writeOverride(payload):good({status:"committed",version:"new-v3",auditRef:"audit-1"},payload.requestId));
    }
    if(path.startsWith("/api/v2/commands/status?")) return response(statusOverride?statusOverride():good({status:"committed",version:"new-v3",auditRef:"audit-1"},"cmd-1"));
    throw Error("Unexpected route");
  });
  return {adapter,calls};
}
const read=a=>a.read(new AbortController().signal);
test("all reads use canonical paths, scoped pages, private field stripping and partial marker",async()=>{
  const {adapter,calls}=harness(), r=await read(adapter);
  assert.equal(r.ok,true);assert.equal(calls.length,12);
  assert.ok(calls.every(c=>c.init.credentials==="same-origin"&&c.init.cache==="no-store"&&c.init.redirect==="error"));
  assert.deepEqual(r.value.readable,["bookings","sessions","assessments"]);
  assert.deepEqual(r.value.partialModules,["bookings"]);
  assert.deepEqual(r.value.rows.bookings[0].allowedActions,["checkIn"]);
  assert.equal(r.value.rows.sessions[0].deviceId,undefined);
});
test("numeric versions and fixture source cannot authorize live actions",async()=>{
  for(const override of [(m,b)=>m==="sessions"?{...b,source:"fixture"}:b,(m,b)=>m==="sessions"?good({...b.value,rows:[{...grant,version:2}]}):b]){
    const {adapter}=harness({readOverride:override});
    assert.equal((await read(adapter)).ok,false);assert.equal((await adapter.execute(command)).ok,false);
  }
});
test("unauthenticated module clears all visible records",async()=>{
  const {adapter}=harness({readOverride:(m,b)=>m==="overview"?denied("UNAUTHENTICATED"):b});
  assert.equal((await read(adapter)).code,"FORBIDDEN");
  assert.equal((await adapter.execute(command)).code,"FORBIDDEN");
});
test("canonical mutation uses opaque CAS and exact input without client actor",async()=>{
  const {adapter,calls}=harness();await read(adapter);
  assert.deepEqual(await adapter.execute(command),{ok:true,value:{requestId:"cmd-1",auditRef:"audit-1"}});
  const post=calls.at(-1);assert.equal(post.path,"/api/v2/admin/command");assert.deepEqual(JSON.parse(post.init.body),{requestId:"cmd-1",expectedVersion:"opaque_v2",input:{action:"extend",targetId:"grant-1",reason:"Physical session",minutes:10}});
  assert.equal((await adapter.execute(command)).code,"FORBIDDEN");
});
test("stale, unsupported and client-principal commands never post",async()=>{
  const {adapter,calls}=harness();await read(adapter);
  assert.equal((await adapter.execute({...command,expectedVersion:"stale"})).code,"CONFLICT");
  assert.equal((await adapter.execute({...command,actorId:"forged"})).code,"POLICY_PENDING");
  assert.equal((await adapter.execute({...command,action:"walkIn"})).code,"POLICY_PENDING");
  assert.equal(calls.length,12);
});
test("check-in and physical decision use same authoritative command boundary",async()=>{
  const {adapter,calls}=harness();
  for(const [action,targetId,expectedVersion] of [["checkIn","booking-1","booking-v1"],["pass","attempt-1","attempt-v1"],["fail","attempt-1","attempt-v1"],["terminate","grant-1","opaque_v2"]]){
    await read(adapter);
    assert.equal((await adapter.execute({action,targetId,expectedVersion,requestId:"cmd-"+action,reason:"Inspection"})).ok,true);
    assert.deepEqual(JSON.parse(calls.at(-1).init.body).input,{action,targetId,reason:"Inspection"});
  }
});
test("uncertain receipt blocks further writes until explicitly reconciled, never reposts",async()=>{
  const {adapter,calls}=harness({writeOverride:()=>good({status:"committed",version:"new-v3"},"cmd-1")});
  await read(adapter);assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
  await read(adapter);assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
  assert.equal((await adapter.reconcile()).ok,true);
  assert.equal(calls.filter(c=>c.init.method==="POST").length,1);
  assert.equal(calls.at(-1).path,"/api/v2/commands/status?operation=admin%2Fcommand&requestId=cmd-1");
});
test("unknown reconciliation and transport error remain blocked",async()=>{
  const {adapter,calls}=harness({writeOverride:()=>{throw Error("Lost response");},statusOverride:()=>good({status:"unconfirmed"},"cmd-1")});
  await read(adapter);assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
  assert.equal((await adapter.reconcile()).code,"UNAVAILABLE");
  assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
  assert.equal(calls.filter(c=>c.init.method==="POST").length,1);
});
test("overlapping commands issue only one request",async()=>{
  let release;const barrier=new Promise(r=>{release=r;});
  const {adapter,calls}=harness({writeOverride:async p=>{await barrier;return good({status:"committed",version:"new-v3",auditRef:"audit-1"},p.requestId);}});
  await read(adapter);const first=adapter.execute(command);
  assert.equal((await adapter.execute({...command,requestId:"cmd-2"})).code,"UNAVAILABLE");
  release();assert.equal((await first).ok,true);
  assert.equal(calls.filter(c=>c.init.method==="POST").length,1);
});
test("report export stays blocked without approved definitions",async()=>{
  const {adapter,calls}=harness();assert.equal((await adapter.exportReport("pdf")).code,"POLICY_PENDING");assert.equal(calls.length,0);
});
test("server failure with a misleading rejection remains uncertain",async()=>{
  const {adapter,calls}=harness();
  const failed=createAdminApiAdapter(async(path,init)=>{
    if(init.method==="POST") return new Response(JSON.stringify(denied("FORBIDDEN","cmd-1")),{status:503});
    // Reuse the ordinary scoped fictional read response, not a second backend.
    const module=path.split("/").at(-1);
    const rows=({sessions:[grant],bookings:[booking],assessments:[attempt]})[module];
    return response(rows?good({actorLabel:"Fictional operator",readable:["sessions","bookings","assessments"],rows,cursor:null}):denied());
  });
  assert.equal((await read(failed)).ok,true);
  assert.equal((await failed.execute(command)).code,"UNAVAILABLE");
  assert.equal((await read(failed)).ok,true);
  assert.equal((await failed.execute(command)).code,"UNAVAILABLE");
});
