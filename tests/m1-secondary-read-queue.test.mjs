import {test} from "node:test";
import assert from "node:assert/strict";
import {createSecondaryReadQueue} from "../src/lib/secondary-read-queue.mjs";
import {createDisplaySingleFlight} from "../src/lib/display-read-cache.mjs";
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const settle=()=>new Promise(r=>setImmediate(r));
test("PF14.3 at most two secondary requests run simultaneously and queued work starts in order",async()=>{
 const q=createSecondaryReadQueue(),jobs=Array.from({length:4},deferred),started=[];
 const reads=jobs.map((d,i)=>q.read({current:()=>true,load:()=>{started.push(i);return d.promise;}}));
 await settle();assert.deepEqual(started,[0,1]);
 jobs[1].resolve({ok:true});await settle();assert.deepEqual(started,[0,1,2]);
 jobs[0].resolve({ok:true});await settle();assert.deepEqual(started,[0,1,2,3]);
 jobs[2].resolve({ok:true});jobs[3].resolve({ok:true});assert.ok((await Promise.all(reads)).every(r=>r.ok));
});
test("PF14.3 invalidated queued work never dispatches, even after single-flight replacement",async()=>{
 const q=createSecondaryReadQueue({limit:1}),flight=createDisplaySingleFlight(),busy=deferred();let dispatched=0;
 const blocker=q.read({current:()=>true,load:()=>busy.promise});
 const args={current:()=>true,load:current=>q.read({current,load:async()=>{dispatched++;return {ok:true};}})};
 const old=flight.read("nickname-level-rewards|endpoint",args);
 await settle();flight.invalidateActions(["nickname-level-rewards"]);
 const next=flight.read("nickname-level-rewards|endpoint",args);await settle();
 busy.resolve({ok:true});await blocker;
 assert.equal((await old).ok,false);assert.equal((await next).ok,true);assert.equal(dispatched,1);
});
test("PF14.3 queue is bounded and a failing request releases its slot",async()=>{
 const q=createSecondaryReadQueue({limit:1,maxPending:1}),d=deferred();
 const first=q.read({current:()=>true,load:()=>d.promise});
 const second=q.read({current:()=>true,load:async()=>{throw Error("offline");}});
 const third=await q.read({current:()=>true,load:async()=>({ok:true})});
 assert.equal(third.status,"AUTH_UNAVAILABLE");
 d.resolve({ok:true});await first;assert.equal((await second).status,"AUTH_UNAVAILABLE");
 assert.equal((await q.read({current:()=>true,load:async()=>({ok:true})})).ok,true);
});
