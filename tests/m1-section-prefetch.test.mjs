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
