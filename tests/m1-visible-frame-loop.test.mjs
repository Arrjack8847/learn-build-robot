import {test} from "node:test";import assert from "node:assert/strict";import {startVisibleFrameLoop} from "../src/lib/visible-frame-loop.mjs";
function fixture(visibilityState="visible"){
 let next=0;const frames=new Map(),listeners=new Set(),doc={visibilityState,addEventListener:(type,fn)=>listeners.add(fn),removeEventListener:(type,fn)=>listeners.delete(fn)};
 const setVisible=state=>{doc.visibilityState=state;for(const f of listeners)f();};
 const request=fn=>{const id=++next;frames.set(id,fn);return id;};const cancel=id=>frames.delete(id);
 const fire=time=>{const [id,fn]=frames.entries().next().value;frames.delete(id);fn(time);};
 return {frames,listeners,doc,setVisible,request,cancel,fire};
}
test("PF8 hidden tabs stop 3D frames and resume with reset animation clock",()=>{
 const f=fixture(),times=[];let resumes=0;
 const stop=startVisibleFrameLoop({onFrame:t=>times.push(t),onResume:()=>resumes++,documentRef:f.doc,request:f.request,cancel:f.cancel});
 assert.equal(f.frames.size,1);f.fire(10);assert.deepEqual(times,[10]);assert.equal(f.frames.size,1);
 const obsolete=[...f.frames.values()][0];f.setVisible("hidden");assert.equal(f.frames.size,0);obsolete(20);assert.deepEqual(times,[10]);
 f.setVisible("visible");f.setVisible("visible");assert.equal(resumes,2);assert.equal(f.frames.size,1);f.fire(10000);assert.deepEqual(times,[10,10000]);
 stop();stop();assert.equal(f.frames.size,0);assert.equal(f.listeners.size,0);f.setVisible("visible");assert.equal(f.frames.size,0);
});
test("PF8 initially hidden view schedules no work until visible",()=>{
 const f=fixture("hidden");let rendered=0;const stop=startVisibleFrameLoop({onFrame:()=>rendered++,documentRef:f.doc,request:f.request,cancel:f.cancel});assert.equal(f.frames.size,0);f.setVisible("visible");assert.equal(f.frames.size,1);f.fire(10);assert.equal(rendered,1);stop();
});
