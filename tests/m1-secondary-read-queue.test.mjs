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

test("PF14.4 leaving a panel before dispatch prevents the queued network request",async()=>{
 const q=createSecondaryReadQueue({limit:1}),flight=createDisplaySingleFlight(),busy=deferred(),c=new AbortController();let calls=0;
 const blocker=q.read({current:()=>true,load:()=>busy.promise});
 const read=flight.read("streak",{current:()=>true,signal:c.signal,load:current=>q.read({current,load:async()=>{calls++;return {ok:true};}})});
 await settle();c.abort();busy.resolve({ok:true});await blocker;
 assert.equal((await read).ok,false);assert.equal(calls,0);
});
test("PF14.4 one departed consumer does not cancel another live shared reader",async()=>{
 const q=createSecondaryReadQueue({limit:1}),flight=createDisplaySingleFlight(),busy=deferred(),a=new AbortController(),b=new AbortController();let calls=0;
 const blocker=q.read({current:()=>true,load:()=>busy.promise});
 const args={current:()=>true,load:current=>q.read({current,load:async()=>{calls++;return {ok:true};}})};
 const first=flight.read("streak",{...args,signal:a.signal}),second=flight.read("streak",{...args,signal:b.signal});
 await settle();a.abort();busy.resolve({ok:true});await blocker;
 assert.equal((await first).ok,false);assert.equal((await second).ok,true);assert.equal(calls,1);
});
test("PF14.4 departed consumer never receives an already-dispatched response",async()=>{
 const flight=createDisplaySingleFlight(),d=deferred(),c=new AbortController();
 const read=flight.read("challenges",{current:()=>true,signal:c.signal,load:()=>d.promise});
 await settle();c.abort();d.resolve({ok:true});assert.equal((await read).ok,false);
});

test("PF14.5 critical operations pause new secondary dispatches until every operation ends",async()=>{
 const q=createSecondaryReadQueue(),d=deferred(),order=[];
 const active=q.read({current:()=>true,load:()=>{order.push("active");return d.promise;}});
 const endA=q.beginCritical(),endB=q.beginCritical();
 const waiting=q.read({current:()=>true,load:async()=>{order.push("waiting");return {ok:true};}});
 await settle();assert.deepEqual(order,["active"]);
 d.resolve({ok:true});await active;await settle();assert.deepEqual(order,["active"]);
 endA();endA();await settle();assert.deepEqual(order,["active"]);
 endB();assert.equal((await waiting).ok,true);assert.deepEqual(order,["active","waiting"]);
});
test("PF14.5 a full paused queue rejects excess work and skips stale jobs on resume",async()=>{
 const q=createSecondaryReadQueue({maxPending:1}),end=q.beginCritical();let current=true,calls=0;
 const waiting=q.read({current:()=>current,load:async()=>{calls++;return {ok:true};}});
 assert.equal((await q.read({current:()=>true,load:async()=>({ok:true})})).status,"AUTH_UNAVAILABLE");
 current=false;end();assert.equal((await waiting).ok,false);assert.equal(calls,0);
});
