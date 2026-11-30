import test from "node:test";
import assert from "node:assert/strict";
import { createAdminApiAdapter } from "../src/components/v2/admin/canonical-admin.mjs";
const read = adapter => adapter.read(new AbortController().signal);
const stamp = 1796018400000;
const booking = {id:"booking-1",version:"opaque-v1",title:"Fictional booking",detail:"Robotics",status:"booked",allowedActions:["checkIn"]};
const checkIn = {action:"checkIn",targetId:booking.id,expectedVersion:booking.version,requestId:"cmd-1",reason:"Fictional inspection"};
function harness(mounted, override = body => body) {
  const calls = [];
  const adapter = createAdminApiAdapter(async (path, init) => {
    calls.push({path,method:init.method});
    const module = path.split("/").at(-1);
    const body = init.method === "POST"
      ? {ok:true,requestId:"cmd-1",serverNow:stamp,source:"verified",version:"v2",value:{status:"committed",version:"v2",auditRef:"audit-1"}}
      : {ok:true,requestId:"read-1",serverNow:stamp,source:"verified",version:"v1",value:{actorLabel:"Fictional operator",readable:["bookings","sessions","reports"],rows:module === "bookings" ? [booking] : [],cursor:null}};
    const result = override(body,module);
    return new Response(JSON.stringify(result),{status:result.ok ? 200 : 403});
  },undefined,mounted);
  return {adapter,calls};
}
test("staged mount queries only configured modules and preserves server authorization",async()=>{
  const mounted = ["sessions","bookings"];
  const {adapter,calls} = harness(mounted);
  mounted.push("reports");
  const result = await read(adapter);
  assert.equal(result.ok,true);
  assert.deepEqual(result.value.readable,["bookings","sessions"]);
  assert.equal(result.value.rows.reports,undefined);
  assert.deepEqual(calls.map(x=>x.path),["/api/v2/admin/module/bookings","/api/v2/admin/module/sessions"]);
  assert.equal((await adapter.execute(checkIn)).ok,true);
  assert.equal(calls.at(-1).path,"/api/v2/admin/command");
});
test("out-of-scope rows cannot enable writes even if advertised by server",async()=>{
  const {adapter,calls} = harness(["sessions"]);
  assert.equal((await read(adapter)).ok,true);
  assert.equal((await adapter.execute(checkIn)).code,"FORBIDDEN");
  assert.equal(calls.length,1);
});
test("configured scope does not override authentication or source verification",async()=>{
  for(const override of [body=>({...body,source:"fixture"}),()=>({ok:false,code:"UNAUTHENTICATED",requestId:"read-1",serverNow:stamp})]) {
    const {adapter,calls} = harness(["bookings"],override);
    assert.equal((await read(adapter)).ok,false);
    assert.equal((await adapter.execute(checkIn)).code,"FORBIDDEN");
    assert.equal(calls.length,1);
  }
});
test("invalid mount configuration fails before any request",()=>{
  for(const scope of [[],["bookings","bookings"],["unknown"],"bookings",null]) {
    assert.throws(()=>createAdminApiAdapter(()=>{throw Error("unexpected request")},undefined,scope),/Invalid mounted admin modules/);
  }
});
