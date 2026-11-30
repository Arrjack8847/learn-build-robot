import test from "node:test";
import assert from "node:assert/strict";
import { createAdminCommandJournal } from "../src/components/v2/admin/admin-journal.mjs";
import { createAdminApiAdapter } from "../src/components/v2/admin/canonical-admin.mjs";
function storage() {
  let raw = null;
  return {getItem:()=>raw,setItem:(_key,value)=>{raw=value;},removeItem:()=>{raw=null;}};
}
const good=(value,requestId="read")=>({ok:true,value,requestId,serverNow:1796018400000,source:"verified",version:"v1"});
const row={id:"booking-1",version:"v1",title:"Fictional booking",detail:"Robotics",status:"booked",allowedActions:["checkIn"]};
const command={action:"checkIn",targetId:row.id,expectedVersion:row.version,requestId:"cmd-1",reason:"Physical arrival"};
const read=a=>a.read(new AbortController().signal);
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
function transport(status) {
  const calls=[];
  const request=async(path,init)=>{
    calls.push({path,init});
    if(path==="/api/v2/admin/module/bookings") return reply(good({actorLabel:"Fictional admin",readable:["bookings"],rows:[row],cursor:null}));
    if(path.startsWith("/api/v2/admin/module/")) return reply({ok:false,code:"FORBIDDEN",requestId:"read",serverNow:1796018400000},403);
    if(init.method==="POST") throw Error("Simulated lost reply");
    if(path.startsWith("/api/v2/commands/status?")) return reply(good(status(),"cmd-1"));
    throw Error("Unexpected endpoint");
  };
  return {calls,request};
}
test("journal survives recreation and contains only opaque operation and request ID",()=>{
  const s=storage(), a=createAdminCommandJournal(s);
  assert.equal(a.begin("cmd-1"),true);
  assert.deepEqual(JSON.parse(s.getItem()),{operation:"admin/command",requestId:"cmd-1"});
  const b=createAdminCommandJournal(s);
  assert.deepEqual(b.state(),{state:"pending",requestId:"cmd-1"});
  assert.equal(b.begin("cmd-2"),false);
  assert.equal(b.finish("cmd-2"),false);
  assert.equal(b.finish("cmd-1"),true);
  assert.deepEqual(a.state(),{state:"clear"});
});
test("reload restores unknown outcome; status GET only, then permits fresh snapshot",async()=>{
  const s=storage();let committed=false;
  const {calls,request}=transport(()=>committed?{status:"committed",version:"v2",auditRef:"audit-1"}:{status:"unconfirmed"});
  const first=createAdminApiAdapter(request,createAdminCommandJournal(s));
  await read(first);
  assert.equal((await first.execute(command)).code,"UNAVAILABLE");
  const second=createAdminApiAdapter(request,createAdminCommandJournal(s));
  assert.equal(second.reconciliationState(),"pending");
  await read(second);
  assert.equal((await second.execute({...command,requestId:"cmd-2"})).code,"UNAVAILABLE");
  assert.equal((await second.reconcile()).code,"UNAVAILABLE");
  committed=true;
  assert.deepEqual(await second.reconcile(),{ok:true,value:{requestId:"cmd-1",auditRef:"audit-1"}});
  assert.equal(second.reconciliationState(),"clear");
  assert.equal(calls.filter(c=>c.init.method==="POST").length,1);
  assert.ok(calls.filter(c=>c.path.includes("commands/status")).every(c=>c.init.method==="GET"));
  assert.equal((await second.execute(command)).code,"FORBIDDEN");
});
test("corrupt or unavailable storage blocks writes without making a POST",async()=>{
  for(const s of [{...storage(),getItem:()=>"{bad"},{...storage(),getItem:()=>{throw Error("disabled");}},{...storage(),setItem:()=>{throw Error("quota");}}]){
    const {calls,request}=transport(()=>({status:"unconfirmed"}));
    const adapter=createAdminApiAdapter(request,createAdminCommandJournal(s));
    await read(adapter);
    assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
    assert.equal(adapter.reconciliationState(),"blocked");
    assert.equal(calls.filter(c=>c.init.method==="POST").length,0);
  }
});
test("storage write that silently drops the record blocks command dispatch",async()=>{
  const s={...storage(),setItem:()=>{}};
  const {calls,request}=transport(()=>({status:"unconfirmed"}));
  const adapter=createAdminApiAdapter(request,createAdminCommandJournal(s));await read(adapter);
  assert.equal((await adapter.execute(command)).code,"UNAVAILABLE");
  assert.equal(calls.some(c=>c.init.method==="POST"),false);
});
test("shared same-tab journal blocks a second adapter even with a fresh read",async()=>{
  const s=storage(),{calls,request}=transport(()=>({status:"unconfirmed"}));
  const a=createAdminApiAdapter(request,createAdminCommandJournal(s)),b=createAdminApiAdapter(request,createAdminCommandJournal(s));
  await read(a);await read(b);
  await a.execute(command);
  assert.equal((await b.execute({...command,requestId:"cmd-2"})).code,"UNAVAILABLE");
  assert.equal(calls.filter(c=>c.init.method==="POST").length,1);
});
test("failed journal removal cannot turn a receipt into permission for another write",()=>{
  const s={...storage(),removeItem:()=>{}},a=createAdminCommandJournal(s);
  assert.equal(a.begin("cmd-1"),true);assert.equal(a.finish("cmd-1"),false);
  assert.equal(a.state().state,"blocked");assert.equal(a.begin("cmd-2"),false);
});
