import {test} from "node:test";
import assert from "node:assert/strict";
import {startVisiblePolling} from "../src/lib/visible-polling.mjs";
function fixture(initial="visible"){
 const listeners=new Set(),timers=new Map(),callbacks=[];let id=0,reads=0;
 const documentRef={visibilityState:initial,addEventListener:(name,fn)=>{assert.equal(name,"visibilitychange");listeners.add(fn)},removeEventListener:(name,fn)=>listeners.delete(fn)};
 const stop=startVisiblePolling({poll:()=>reads++,interval:30000,documentRef,schedule:(fn,ms)=>{assert.equal(ms,30000);callbacks.push(fn);timers.set(++id,fn);return id;},cancel:n=>timers.delete(n)});
 return {stop,timers,callbacks,listeners,reads:()=>reads,tick:()=>[...timers.values()].forEach(fn=>fn()),visibility:state=>{documentRef.visibilityState=state;[...listeners].forEach(fn=>fn());}};
}
test("PF13.5 hidden tabs have no periodic timer, returning resumes only one timer",()=>{
 const f=fixture("hidden");assert.equal(f.timers.size,0);f.tick();assert.equal(f.reads(),0);
 f.visibility("visible");f.visibility("visible");assert.equal(f.timers.size,1);f.tick();assert.equal(f.reads(),1);
 f.visibility("hidden");assert.equal(f.timers.size,0);f.callbacks[0]();assert.equal(f.reads(),1);
 f.visibility("visible");f.tick();assert.equal(f.reads(),2);f.callbacks[0]();assert.equal(f.reads(),2);
 f.stop();f.stop();assert.equal(f.timers.size,0);assert.equal(f.listeners.size,0);f.visibility("visible");assert.equal(f.timers.size,0);
});
test("PF13.5 visible mount schedules periodic work but never duplicates immediate refresh",()=>{
 const f=fixture();assert.equal(f.timers.size,1);assert.equal(f.reads(),0);f.tick();assert.equal(f.reads(),1);f.stop();
});
