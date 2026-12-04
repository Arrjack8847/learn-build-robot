import {test} from "node:test";
import assert from "node:assert/strict";
import {retryDisplayRead,boundedReadSignal,RETRYABLE_DISPLAY_ACTIONS} from "../src/lib/display-read-retry.mjs";
import {createSecondaryReadQueue} from "../src/lib/secondary-read-queue.mjs";
import {createDirectStudentAuth} from "../src/lib/student-auth-wix.mjs";
const signal=()=>new AbortController().signal,delay=async()=>{};
test("PF15 transient reads retry exactly once using the same deadline",async()=>{
 for(const failure of [new TypeError("network"),{status:502},{status:503},{status:504}]){
  let calls=0;const deadline=signal();
  const result=await retryDisplayRead({current:()=>true,signal:deadline,delay,send:async s=>{assert.equal(s,deadline);if(++calls===1){if(failure instanceof Error)throw failure;return failure;}return {status:200};}});
  assert.equal(result.status,200);assert.equal(calls,2);
 }
 let calls=0;
 assert.equal((await retryDisplayRead({current:()=>true,signal:signal(),delay,send:async()=>{calls++;return {status:503};}})).status,503);assert.equal(calls,2);
});
test("PF15 never retries denials, throttling, Retry-After, or expired/navigation-obsolete reads",async()=>{
 for(const response of [{status:400},{status:401},{status:403},{status:429},{status:503,headers:new Headers({"Retry-After":"5"})}]){
  let calls=0;assert.equal(await retryDisplayRead({current:()=>true,signal:signal(),delay,send:async()=>{calls++;return response;}}),response);assert.equal(calls,1);
 }
 let current=true,calls=0;
 await assert.rejects(retryDisplayRead({current:()=>current,signal:signal(),delay:async()=>{current=false;},send:async()=>{calls++;return {status:503};}}),{name:"AbortError"});assert.equal(calls,1);
 const c=new AbortController();c.abort();
 await assert.rejects(retryDisplayRead({current:()=>true,signal:c.signal,delay,send:async()=>{calls++;return {status:200};}}),{name:"AbortError"});assert.equal(calls,1);
});
test("PF15 queued secondary work expires without dispatching",async()=>{
 let next=0;const timers=new Map(),q=createSecondaryReadQueue({maxWaitMs:15000,schedule:(f,ms)=>{assert.equal(ms,15000);timers.set(++next,f);return next;},cancel:id=>timers.delete(id)});
 const end=q.beginCritical();let calls=0;
 const read=q.read({current:()=>true,load:async()=>{calls++;return {ok:true};}});
 assert.equal(timers.size,1);const [id,fire]=timers.entries().next().value;timers.delete(id);fire();
 assert.equal((await read).status,"AUTH_UNAVAILABLE");end();assert.equal(calls,0);
 assert.equal((await q.read({current:()=>true,load:async()=>({ok:true})})).ok,true);assert.equal(timers.size,0);
});
test("PF15 combined read deadline respects caller cancellation",()=>{
 const c=new AbortController(),s=boundedReadSignal(c.signal);assert.equal(s.aborted,false);c.abort();assert.equal(s.aborted,true);
});
test("PF15 student transport retries only allowlisted display reads, never critical mutations",async()=>{
 assert.deepEqual(RETRYABLE_DISPLAY_ACTIONS,["nickname-streak","nickname-challenges","nickname-level-rewards"]);
 const token="A".repeat(43),storage={getItem:()=>JSON.stringify({student:token,proof:""})},calls=[];
 const auth=createDirectStudentAuth({storage,request:async(_url,init)=>{calls.push(JSON.parse(init.body).action);return {ok:false,status:503,json:async()=>({ok:false,status:"AUTH_UNAVAILABLE"})};}});
 await auth("nickname-streak",{},token);assert.deepEqual(calls,["nickname-streak","nickname-streak"]);
 for(const action of ["nickname-classroom-join","nickname-booking-create","nickname-login","nickname-quiz-submit"]){calls.length=0;await auth(action,{},token);assert.deepEqual(calls,[action]);}
});
