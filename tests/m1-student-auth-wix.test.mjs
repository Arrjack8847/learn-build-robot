import {test} from "node:test";
import assert from "node:assert/strict";
import {createDirectStudentAuth,STUDENT_AUTH_URL} from "../src/lib/student-auth-wix.mjs";
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
test("direct Wix login, session restore, and logout",async()=>{
 const s=storage(),proof="P".repeat(43),student="S".repeat(43);let calls=[];
 const request=async(url,o)=>{calls.push({url,o});let {action}=JSON.parse(o.body);if(action==="verify")return response({ok:true,status:"EMAIL_VERIFIED",proofToken:proof});if(action==="sign-in")return response({ok:true,status:"VERIFIED",studentToken:student});if(action==="status")return response({ok:true,status:"VERIFIED",student:{id:"student-a",name:"A"}});return response({ok:true,status:"SIGNED_OUT"});};
 const auth=createDirectStudentAuth({storage:s,request});assert.deepEqual(await auth("verify",{email:"a@example.com",code:"123456"}),{ok:true,status:"EMAIL_VERIFIED"});assert.equal((await auth("sign-in",{studentId:"student-a",pin:"123457"})).ok,true);assert.equal(calls[1].o.headers["X-BSR-Student-Proof"],proof);
 const restored=createDirectStudentAuth({storage:s,request});assert.equal((await restored("status")).student.id,"student-a");assert.equal(calls[2].o.headers.Authorization,"Bearer "+student);assert.equal(calls[2].o.headers["X-BSR-Student-Proof"],undefined);assert.equal(calls[2].url,STUDENT_AUTH_URL);assert.equal(calls[2].o.credentials,"omit");assert.equal(calls[2].o.redirect,"error");assert.equal((await restored("logout")).ok,true);assert.equal(s.getItem("bsr.m1.student-session.v1"),null);
});
test("reject foreign host and unverified session response",async()=>{assert.throws(()=>createDirectStudentAuth({storage:storage(),url:"https://evil.example/"}));const auth=createDirectStudentAuth({storage:storage(),request:async()=>response({ok:true,status:"VERIFIED",student:{id:"fake",name:"fake"}})});assert.equal((await auth("status")).ok,false);});
test("network error does not fall back or fabricate success",async()=>{let n=0;const auth=createDirectStudentAuth({storage:storage(),request:async()=>{n++;throw Error("offline");}});assert.deepEqual(await auth("status"),{ok:false,status:"AUTH_UNAVAILABLE"});assert.equal(n,1);});
