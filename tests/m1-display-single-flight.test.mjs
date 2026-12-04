import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createDisplaySingleFlight,affectedFlightActions} from "../src/lib/display-read-cache.mjs";
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
test("PF13 overlapping display readers share one request; later reads are fresh and output isolated",async()=>{
 const c=createDisplaySingleFlight(),d=deferred();let calls=0;
 const args={current:()=>true,load:()=>{calls++;return d.promise;}};
 const a=c.read("streak",args),b=c.read("streak",args);await Promise.resolve();assert.equal(calls,1);
 d.resolve({ok:true,value:{n:1}});const [x,y]=await Promise.all([a,b]);x.value.n=2;assert.equal(y.value.n,1);
 assert.equal((await c.read("streak",{current:()=>true,load:async()=>({ok:true,value:{n:++calls}})})).value.n,2);
});
test("PF13 invalidation rejects pending responses and permits a fresh request",async()=>{
 const c=createDisplaySingleFlight(),d=deferred(),args={current:()=>true,load:()=>d.promise};
 const a=c.read("rewards",args),b=c.read("rewards",args);await Promise.resolve();c.invalidate();
 const fresh=c.read("rewards",{current:()=>true,load:async()=>({ok:true,value:"fresh"})});
 d.resolve({ok:true,value:"stale"});assert.equal((await a).ok,false);assert.equal((await b).ok,false);assert.equal((await fresh).value,"fresh");
});
test("PF13 session switching, endpoint separation, and errors do not share results",async()=>{
 const c=createDisplaySingleFlight(),d=deferred();let session="a",calls=0;
 const a=c.read("streak|one",{current:()=>session==="a",load:()=>d.promise});await Promise.resolve();session="b";
 const args={current:()=>session==="b",load:async()=>({ok:true,n:++calls})};
 assert.equal((await c.read("streak|one",args)).n,1);assert.equal((await c.read("streak|two",args)).n,2);d.resolve({ok:true});assert.equal((await a).ok,false);
 assert.equal((await c.read("error",{current:()=>true,load:async()=>{throw Error("offline");}})).status,"AUTH_UNAVAILABLE");
 assert.equal((await c.read("error",args)).ok,true);
});
test("PF13 only the three display captures opt into single-flight",()=>{
 const src=readFileSync(new URL("../src/lib/student-auth-wix.mjs",import.meta.url),"utf8");
 assert.deepEqual([...src.matchAll(/captureDisplayFlight\(options,"(nickname-[^"]+)"\)/g)].map(m=>m[1]),["nickname-streak","nickname-challenges","nickname-level-rewards"]);
});

test("PF13.4 visit preserves pending display reads, finish supersedes only level rewards",async()=>{
 const c=createDisplaySingleFlight(),keys=["nickname-streak","nickname-challenges","nickname-level-rewards"];
 const jobs=keys.map(()=>deferred());
 const reads=keys.map((k,i)=>c.read(k+"|endpoint",{current:()=>true,load:()=>jobs[i].promise}));
 await Promise.resolve();
 c.invalidateActions(affectedFlightActions({detail:{kind:"visit"}}));
 c.invalidateActions(affectedFlightActions({detail:{kind:"finish"}}));
 jobs.forEach(x=>x.resolve({ok:true}));
 assert.deepEqual((await Promise.all(reads)).map(x=>x.ok),[true,true,false]);
});
test("PF13.4 unknown and assessment events invalidate every pending display read",async()=>{
 for(const event of [{},{detail:{kind:"quiz"}},{detail:{kind:"final"}},{detail:{kind:"practical"}}]){
  const c=createDisplaySingleFlight(),d=deferred();
  const r=c.read("nickname-streak|endpoint",{current:()=>true,load:()=>d.promise});
  await Promise.resolve();c.invalidateActions(affectedFlightActions(event));d.resolve({ok:true});
  assert.equal((await r).ok,false);
 }
});
