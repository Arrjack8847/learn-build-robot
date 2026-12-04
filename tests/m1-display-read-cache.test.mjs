import {test} from "node:test";
import assert from "node:assert/strict";
import {createDisplayReadCache,DISPLAY_TTL_MS,PASSIVE_REFRESH_WINDOW_MS,affectedDisplayActions} from "../src/lib/display-read-cache.mjs";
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

test("PF4 ordinary progress saves invalidate analytics and recommendations but not earned achievements",async()=>{
 const c=createDisplayReadCache(),calls={};const read=key=>c.read(key+"|endpoint",{current:()=>true,load:async()=>({ok:true,count:calls[key]=(calls[key]??0)+1})});
 const keys=["nickname-performance","nickname-recommendations","nickname-xp","nickname-badges"];
 for(const key of keys)await read(key);
 for(const kind of ["visit","finish"]){
  c.invalidateActions(affectedDisplayActions({detail:{kind}}));
  for(const key of keys)await read(key);
 }
 assert.deepEqual(keys.map(k=>calls[k]),[3,3,1,1]);
 c.invalidateActions(affectedDisplayActions({}));for(const key of keys)await read(key);
 assert.deepEqual(keys.map(k=>calls[k]),[4,4,2,2]);
});
test("PF4 targeted invalidation rejects affected pending result without interrupting unrelated reads",async()=>{
 const c=createDisplayReadCache();let finishA,finishB;
 const a=c.read("nickname-performance|endpoint",{current:()=>true,load:()=>new Promise(r=>finishA=r)});
 const b=c.read("nickname-xp|endpoint",{current:()=>true,load:()=>new Promise(r=>finishB=r)});
 await Promise.resolve();c.invalidateActions(["nickname-performance"]);finishA({ok:true});finishB({ok:true});
 assert.equal((await a).ok,false);assert.equal((await b).ok,true);
});
test("PF4 unknown event kinds conservatively invalidate all summaries",()=>{
 for(const e of [undefined,{}, {detail:{kind:"quiz"}},{detail:{kind:"final"}},{detail:{kind:"unknown"}}])assert.equal(affectedDisplayActions(e),null);
});

test("PF4 passive focus/reconnect bursts reuse pending and recent display reads only",async()=>{
 let time=100,calls=0,finish;const c=createDisplayReadCache({now:()=>time});
 const args={current:()=>true,load:()=>{calls++;return new Promise(r=>finish=r);}};
 const a=c.read("nickname-xp|endpoint",args);await Promise.resolve();
 c.expirePassive();const b=c.read("nickname-xp|endpoint",args);
 await Promise.resolve();assert.equal(calls,1);finish({ok:true,value:1});
 assert.deepEqual(await a,await b);
 time+=PASSIVE_REFRESH_WINDOW_MS-1;c.expirePassive();
 assert.equal((await c.read("nickname-xp|endpoint",args)).value,1);assert.equal(calls,1);
 time++;c.expirePassive();const next=c.read("nickname-xp|endpoint",args);await Promise.resolve();
 assert.equal(calls,2);finish({ok:true,value:2});assert.equal((await next).value,2);
});
test("PF4 hard invalidation and explicit refresh override passive reuse",async()=>{
 let time=100,calls=0;const c=createDisplayReadCache({now:()=>time});
 const args={current:()=>true,load:async()=>({ok:true,value:++calls})};
 await c.read("nickname-xp|endpoint",args);c.expirePassive();
 assert.equal((await c.read("nickname-xp|endpoint",{...args,force:true})).value,2);
 c.invalidateActions(["nickname-xp"]);assert.equal((await c.read("nickname-xp|endpoint",args)).value,3);
 c.invalidate();assert.equal((await c.read("nickname-xp|endpoint",args)).value,4);
});

test("PF7 combined academic cache invalidates on every affected academic update",async()=>{
 const c=createDisplayReadCache(),key="nickname-academic-summary|endpoint";let calls=0;
 const args={current:()=>true,load:async()=>({ok:true,xp:++calls,badges:[],analytics:{},recommendations:[]})};
 const [a,b]=await Promise.all([c.read(key,args),c.read(key,args)]);
 assert.deepEqual(a,b);assert.equal(calls,1);
 c.invalidateActions(affectedDisplayActions({detail:{kind:"finish"}}));
 assert.equal((await c.read(key,args)).xp,2);
 c.invalidate();assert.equal((await c.read(key,args)).xp,3);
});
test("PF7 combined academic cache rejects obsolete pending projections",async()=>{
 const c=createDisplayReadCache(),key="nickname-academic-summary|endpoint";let complete;
 const args={current:()=>true,load:()=>new Promise(resolve=>complete=resolve)};
 const a=c.read(key,args),b=c.read(key,args);await Promise.resolve();
 c.invalidateActions(["nickname-performance"]);complete({ok:true,xp:1});
 assert.equal((await a).ok,false);assert.equal((await b).ok,false);
});
