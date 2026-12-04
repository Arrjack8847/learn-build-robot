import {test} from "node:test";
import assert from "node:assert/strict";
import {captureNicknameBookingActions,createDirectStudentAuth} from "../src/lib/student-auth-wix.mjs";
const key="bsr.s2.student-session.v1";
test("PF13.3 stable booking callbacks are limited to the same browser session and options",async()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const previous=globalThis.window;
 globalThis.window={sessionStorage:storage};
 const set=student=>storage.setItem(key,JSON.stringify({student,proof:""}));
 try{
  set("A".repeat(43));
  const a=captureNicknameBookingActions({storage,reconcileUnconfirmed:true});
  assert.ok(a);assert.equal(captureNicknameBookingActions({storage,reconcileUnconfirmed:true}),a);
  assert.notEqual(captureNicknameBookingActions({storage}),a);
  const b=captureNicknameBookingActions({storage,reconcileUnconfirmed:true});
  set("B".repeat(43));
  const c=captureNicknameBookingActions({storage,reconcileUnconfirmed:true});
  assert.notEqual(c,b);
  assert.equal((await b.waitlist()).status,"STUDENT_AUTH_REQUIRED");
  assert.equal((await b.book("2026-12-04",10,"request-000000000001")).status,"STUDENT_AUTH_REQUIRED");
  const auth=createDirectStudentAuth({storage,request:async()=>({ok:true,json:async()=>({ok:true,status:"SIGNED_OUT"})})});
  await auth("nickname-logout",{});set("B".repeat(43));
  assert.notEqual(captureNicknameBookingActions({storage,reconcileUnconfirmed:true}),c);
  assert.equal((await c.waitlist()).status,"STUDENT_AUTH_REQUIRED");
 }finally{if(previous===undefined)delete globalThis.window;else globalThis.window=previous;}
});
