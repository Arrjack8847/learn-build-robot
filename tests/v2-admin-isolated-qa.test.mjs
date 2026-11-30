import test from "node:test";
import assert from "node:assert/strict";
import {adminScope,adminJournalKey} from "../src/components/v2/admin/admin-scope.mjs";
import {createAdminApiAdapter} from "../src/components/v2/admin/canonical-admin.mjs";
import {createAdminCommandJournal} from "../src/components/v2/admin/admin-journal.mjs";
const read = adapter => adapter.read(new AbortController().signal);
const modules = ["bookings","sessions","assessments"];
const stamp = 1796018400000;
const rows = {
  bookings:{id:"booking",version:"aggregate",title:"QA student",detail:"Robotics",status:"booked",allowedActions:["checkIn"]},
  sessions:{id:"grant",version:"aggregate",title:"QA student",detail:"Timer",status:"active",allowedActions:["shorten","terminate","extend"]},
  assessments:{id:"attempt",version:"attempt-version",title:"Level 1",detail:"Fictional variant",status:"awaiting-inspection",allowedActions:["pass","fail"]}
};
const reply = (value,requestId="read",version="aggregate",source="fixture") => new Response(JSON.stringify({ok:true,value,requestId,serverNow:stamp,version,source}),{status:200});
const deny = () => new Response(JSON.stringify({ok:false,code:"FORBIDDEN",requestId:"deny",serverNow:stamp}),{status:403});
function harness({source="fixture",admitted=true,lose=false,mismatch=false}={}) {
  const calls=[], receipts=new Map();
  const request=async(path,init)=>{
    calls.push({path,init});
    if(!admitted)return deny();
    if(path.includes("/module/")){
      const module=path.split("/").at(-1);
      return reply({actorLabel:"Centre operator",readable:[module],rows:[rows[module]],cursor:null},"read","aggregate",source);
    }
    if(init.method==="POST"){
      const p=JSON.parse(init.body);
      receipts.set(p.requestId,{status:"committed",version:"after",auditRef:"audit"});
      if(lose)throw Error("simulated lost response");
      return reply(receipts.get(p.requestId),p.requestId,mismatch?"wrong":"after",source);
    }
    const id=new URL(path,"https://qa.invalid").searchParams.get("requestId");
    return reply(receipts.get(id),id,"after",source);
  };
  return {request,calls};
}
const command={action:"pass",targetId:"attempt",expectedVersion:"attempt-version",requestId:"qa-pass",reason:"Simulated physical inspection"};
test("QA scope requires explicit injected transport and supported modules",()=>{
  assert.throws(()=>adminScope("isolated-fixture",globalThis.fetch,modules));
  assert.throws(()=>adminScope("isolated-fixture",async()=>{},["reports"]));
  assert.throws(()=>adminScope("isolated-fixture",async()=>{},[]));
  assert.throws(()=>adminScope("unknown",async()=>{},modules));
  assert.deepEqual(adminScope("isolated-fixture",async()=>{},modules),{source:"fixture",snapshotMode:"isolated-fixture"});
  assert.deepEqual(adminScope("verified",globalThis.fetch,modules),{source:"verified",snapshotMode:"authorized"});
});
test("QA and verified recovery journals are separate",()=>{
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const qa=createAdminCommandJournal(storage,"isolated-fixture"),live=createAdminCommandJournal(storage);
  assert.notEqual(adminJournalKey("verified"),adminJournalKey("isolated-fixture"));
  assert.equal(qa.begin("qa-id"),true);assert.equal(live.state().state,"clear");
  assert.equal(live.begin("live-id"),true);assert.equal(qa.finish("qa-id"),true);
  assert.equal(live.state().requestId,"live-id");
});
test("fixture source remains labeled, all three module versions and six generic actions preserved",async()=>{
  const {request,calls}=harness(),adapter=createAdminApiAdapter(request,undefined,modules,"isolated-fixture");
  const first=await read(adapter);assert.equal(first.value.mode,"isolated-fixture");assert.deepEqual(first.value.readable,modules);
  for(const [action,targetId,expectedVersion,minutes] of [["checkIn","booking","aggregate"],["extend","grant","aggregate",5],["shorten","grant","aggregate",2],["terminate","grant","aggregate"],["pass","attempt","attempt-version"],["fail","attempt","attempt-version"]]){
    await read(adapter);
    const cmd={action,targetId,expectedVersion,requestId:"qa-"+action,reason:"Fictional operator reason",...(minutes?{minutes}:{})};
    assert.equal((await adapter.execute(cmd)).ok,true);
    assert.deepEqual(JSON.parse(calls.at(-1).init.body),{requestId:cmd.requestId,expectedVersion,input:{action,targetId,reason:cmd.reason,...(minutes?{minutes}:{})}});
  }
  assert.equal((await adapter.exportReport("xlsx")).code,"POLICY_PENDING");
});
test("default verified and explicitly isolated QA reject mismatched source; denied admission sends no mutation",async()=>{
  for(const [source,mode,admitted] of [["fixture","verified",true],["verified","isolated-fixture",true],["fixture","isolated-fixture",false]]){
    const {request,calls}=harness({source,admitted}),adapter=createAdminApiAdapter(request,undefined,modules,mode);
    assert.equal((await read(adapter)).ok,false);assert.equal((await adapter.execute(command)).ok,false);
    assert.equal(calls.filter(c=>c.init.method==="POST").length,0);
  }
});
test("lost or inconsistent fixture receipt remains pending until read-only correlated lookup",async()=>{
  for(const opts of [{lose:true},{mismatch:true}]){
    const {request,calls}=harness(opts),adapter=createAdminApiAdapter(request,undefined,modules,"isolated-fixture");
    await read(adapter);assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
    assert.equal(adapter.reconciliationState(),"pending");
    assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
    assert.equal((await adapter.reconcile()).ok,true);
    assert.equal(calls.filter(c=>c.init.method==="POST").length,1);
    assert.equal(calls.at(-1).path,"/api/v2/commands/status?operation=admin%2Fcommand&requestId=qa-pass");
  }
});
