import {test} from "node:test";
import assert from "node:assert/strict";
import {createDisplayReadCache,DISPLAY_TTL_MS} from "../src/lib/display-read-cache.mjs";
import {readFileSync} from "node:fs";
test("PF4 display cache reuses successful result, clones output, expires and force refreshes",async()=>{
 let time=100,calls=0;const c=createDisplayReadCache({now:()=>time});
 const args={current:()=>true,load:async()=>({ok:true,data:{n:++calls}})};
 const a=await c.read("xp",args);a.data.n=99;
 assert.equal((await c.read("xp",args)).data.n,1);assert.equal(calls,1);
 time+=DISPLAY_TTL_MS;assert.equal((await c.read("xp",args)).data.n,2);
 assert.equal((await c.read("xp",{...args,force:true})).data.n,3);
});
test("PF4 isolates switched sessions and never reuses failed reads",async()=>{
 let session="a",calls=0;const c=createDisplayReadCache();
 const a={current:()=>session==="a",load:async()=>({ok:true,value:"a"})};
 await c.read("badges",a);session="b";
 assert.equal((await c.read("badges",a)).ok,false);
 const b={current:()=>session==="b",load:async()=>({ok:true,value:"b"})};
 assert.equal((await c.read("badges",b)).value,"b");
 const fail={current:()=>true,load:async()=>{calls++;return {ok:false,status:"AUTH_UNAVAILABLE"}}};
 await c.read("other",fail);await c.read("other",fail);assert.equal(calls,2);
});
test("PF4 invalidation blocks pending results and deduplicates overlapping reads",async()=>{
 const c=createDisplayReadCache();let finish,calls=0;
 const args={current:()=>true,load:()=>{calls++;return new Promise(r=>{finish=r})}};
 const a=c.read("xp",args),b=c.read("xp",args);await Promise.resolve();
 assert.equal(calls,1);c.invalidate();finish({ok:true,data:1});
 assert.equal((await a).ok,false);assert.equal((await b).ok,false);
});
test("PF4 cache is limited to opt-in academic summaries",()=>{
 const src=readFileSync(new URL("../src/lib/student-auth-wix.mjs",import.meta.url),"utf8");
 for(const action of ["performance","recommendations","xp","badges"])assert.ok(src.includes('captureDisplaySummary(options,"nickname-'+action+'")'));
 for(const action of ["booking-availability","membership-status","project-access","learning-status","rankings","notification-centre"])assert.ok(!src.includes('captureDisplaySummary(options,"nickname-'+action+'")'));
});
