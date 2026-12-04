import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {createSectionPrefetch} from "../src/lib/section-prefetch.mjs";
const flush=()=>new Promise(setImmediate);
function fixture(){
 let next=0,eligible=true;const timers=new Map(),calls=[];
 const c=createSectionPrefetch({loaders:{booking:async()=>{calls.push("booking")},learning:async()=>{calls.push("learning")}},eligible:()=>eligible,schedule:fn=>{const id=++next;timers.set(id,fn);return id;},cancel:id=>timers.delete(id)});
 return {c,calls,timers,deny:()=>{eligible=false},fire:()=>{for(const [id,fn] of timers){timers.delete(id);fn();}}};
}
test("PF9 short hover and superseded intent do not import panels",async()=>{
 const f=fixture();f.c.enter("booking");f.c.leave("booking");assert.equal(f.timers.size,0);
 f.c.enter("booking");f.c.enter("learning");f.fire();await flush();assert.deepEqual(f.calls,["learning"]);
 f.c.enter("learning");assert.equal(f.timers.size,0);
});
test("PF9 authorization loss or disposal cancels speculative imports",async()=>{
 const f=fixture();f.c.enter("booking");f.deny();f.fire();await flush();assert.deepEqual(f.calls,[]);
 const g=fixture();g.c.enter("booking");g.c.dispose();g.fire();await flush();assert.deepEqual(g.calls,[]);
});
test("PF9 student prefetch maps only code imports behind verified dashboard state",()=>{
 const s=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8");
 assert.ok(s.includes('useSectionPrefetch(studentSectionImports,cloudStatus==="ready"&&!!cloudProgress&&!cloudRefreshing,section)'));
 assert.equal((s.match(/\{\.\.\.prefetchSection\(id\)\}/g)||[]).length,2);
 const map=s.split("const studentSectionImports:")[1].split("function normalizeDashboardSearch")[0];assert.equal((map.match(/\(\)=>import\(/g)||[]).length,8);assert.ok(!map.includes("fetch("));
});

test("PF9 admin section prefetch is restricted to verified staff and module imports",()=>{
 const s=readFileSync(new URL("../src/routes/staff.admin.tsx",import.meta.url),"utf8");
 assert.ok(s.includes('useSectionPrefetch(adminSectionImports,authorized&&!loginBusy,tab)'));
 assert.ok(s.includes('const authorized=status==="ready"&&data?.actor.role==="admin"'));
 assert.ok(s.includes('{...prefetchSection(s.key)}'));
 const map=s.split("const adminSectionImports:")[1].split("};")[0];
 assert.equal((map.match(/\(\)=>import\(/g)||[]).length,17);
 for(const [key,module] of Object.entries({"students":"admin-student-directory","bookings":"admin-booking-directory","attendance":"admin-attendance-directory","checkins":"admin-checkin-directory","progress":"admin-learning-directory","memberships":"admin-membership-directory","transactions":"admin-payments-panel","deposit-review":"admin-deposit-review-panel","curriculum":"admin-curriculum-panel","centre-hours":"admin-centre-hours-panel","centre-capacity":"admin-centre-capacity-panel","centre-closures":"admin-centre-closures-panel","instructors":"admin-instructors-panel","equipment":"admin-equipment-panel","centre-analytics":"admin-centre-analytics-panel","activity":"admin-activity-panel","reports":"admin-reports-panel"}))assert.ok(map.includes('"'+key+'":()=>import("@/components/'+module+'")'),key);
 assert.ok(!/fetch\(|readLocalAdmin|authenticate\(/.test(map));
});
test("PF9 speculative import concurrency is bounded and a failed import can retry",async()=>{
 let finish,attempts=0;const calls=[];const c=createSectionPrefetch({loaders:{students:()=>{calls.push("students");return new Promise(resolve=>finish=resolve);},bookings:async()=>{calls.push("bookings");if(++attempts===1)throw Error("offline");}},eligible:()=>true,delay:0});
 c.enter("students");await new Promise(resolve=>setTimeout(resolve,10));c.enter("bookings");await new Promise(resolve=>setTimeout(resolve,10));assert.deepEqual(calls,["students"]);finish();await flush();
 c.enter("bookings");await new Promise(resolve=>setTimeout(resolve,10));await flush();c.enter("bookings");await new Promise(resolve=>setTimeout(resolve,10));await flush();assert.deepEqual(calls,["students","bookings","bookings"]);c.dispose();
});

test("PF9 revoked eligibility or cancellation between timer and import prevents module evaluation",async()=>{
 for(const action of ["deny","clear","dispose"]){
  const f=fixture();f.c.enter("booking");f.fire();
  if(action==="deny")f.deny();else f.c[action]();
  await flush();assert.deepEqual(f.calls,[],action);
 }
});
test("PF9 obsolete timer cannot start an import or clear newer intent",async()=>{
 const f=fixture();f.c.enter("booking");const old=[...f.timers.values()][0];f.c.enter("learning");old();f.fire();await flush();assert.deepEqual(f.calls,["learning"]);
});
