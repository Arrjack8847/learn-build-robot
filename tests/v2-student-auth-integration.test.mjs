// Cross-agent integration: run only with Agent 3's reviewed isolated backend present.
// The parent proof and payment observation adapters below are fixtures, not provider evidence.
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {createLocalAuthRuntime} from "../scripts/v2/backend/auth-runtime.mjs";
import {openDevAuthority} from "../scripts/v2/backend/dev-authority.mjs";
import {createStudentClient} from "../src/components/v2/student/student-api.mjs";
const origin="https://student.test.invalid";
async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),"student-client-")),store=openDevAuthority({file:join(dir,"local.sqlite"),scope:"isolated-local-test"});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const now=Date.now(),proofs=new Map(),payments=new Map();
 const runtime=await createLocalAuthRuntime({env:{VERCEL_ENV:"preview",V2_LOCAL_AUTHORITY:"isolated-local-test",STUDENT_AUTH_SECRET:randomBytes(32).toString("hex")},origin,store,clock:()=>now,limits:{global:40,nickname:4,windowMs:60000,sessionMs:120000},resolveParentProof:async token=>proofs.get(token),observePayment:async id=>payments.get(id),resolvePeriod:async({paidAt})=>({startAt:paidAt,endAtExclusive:paidAt+86400000}),resolveAdmin:async()=>null});
 async function register(nickname,studentId,attemptId){
  proofs.set(attemptId,{attemptId,parentId:"fictional-parent",studentId,consentVersion:"notice-1",verified:true,expiresAt:now+300000});
  assert.equal((await runtime.accounts.begin(attemptId,attemptId)).ok,true);
  payments.set(attemptId,{environment:"sandbox",kind:"manual-membership",authenticated:true,state:"succeeded",refundedMinor:0,currency:"MYR",providerRef:"pay-"+attemptId,evidenceRef:"proof-"+attemptId,paidAt:now,attemptId,studentId,parentId:"fictional-parent",amountMinor:36000});
  assert.equal((await runtime.accounts.reconcile(attemptId)).ok,true);
  return runtime.accounts.complete(attemptId,{attemptId,fullName:"Fictional Student",dob:"2014-01-01",nickname,pin:"012345"});
 }
 // Test-only cookie jar models browser HttpOnly handling; the actual client sees JSON only.
 let cookie="";
 const fetcher=async(path,init)=>{
  const headers=new Headers(init.headers);headers.set("origin",origin);headers.set("sec-fetch-site","same-origin");if(cookie)headers.set("cookie",cookie);
  const r=await runtime.handle(new Request(origin+path,{...init,headers}));const setCookie=r.headers.get("set-cookie");
  if(setCookie){assert.match(setCookie,/Secure; HttpOnly; SameSite=Strict/);cookie=setCookie.includes("Max-Age=0")?"":setCookie.split(";")[0];}
  return r;
 };
 const client=createStudentClient(fetcher);
 const principal=async(value=cookie)=>runtime.resolvePrincipal(new Request(origin+"/api/v2/auth/sign-out",{headers:{cookie:value}}));
 return {client,register,principal,cookie:()=>cookie,runtime};
}
test("student client authenticates via actual backend and revokes the server session",async t=>{
 const f=await setup(t);assert.equal((await f.register("Robo","student-a","attempt-a")).ok,true);
 const r=await f.client.signIn("Robo","012345");assert.equal(r.ok,true);assert.equal(r.source,"fixture");assert.deepEqual(r.value,{status:"signed-in"});assert.equal(JSON.stringify(r).includes("token"),false);assert.equal((await f.principal()).studentId,"student-a");
 const old=f.cookie();const out=await f.client.signOut();assert.equal(out.ok,true);assert.equal(out.value.status,"signed-out");assert.equal(await f.principal(old),null);
});
test("client sibling switch revokes old cookie and never returns a student ID or PIN",async t=>{
 const f=await setup(t);assert.equal((await f.register("Robo","student-a","attempt-a")).ok,true);assert.equal((await f.register("Drone","student-b","attempt-b")).ok,true);
 assert.equal((await f.client.signIn("Robo","012345")).ok,true);const old=f.cookie();const r=await f.client.signIn("Drone","012345");assert.equal(r.ok,true);assert.equal(await f.principal(old),null);assert.equal((await f.principal()).studentId,"student-b");assert.deepEqual(Object.keys(r.value),["status"]);
});
test("invalid PIN denied by actual service; unmounted dashboard is never fixture fallback",async t=>{
 const f=await setup(t);assert.equal((await f.register("Robo","student-a","attempt-a")).ok,true);
 const wrong=await f.client.signIn("Robo","999999");assert.equal(wrong.ok,false);assert.equal(wrong.code,"UNAUTHENTICATED");assert.equal(await f.principal(),null);
 const missing=await f.client.read("student/dashboard");assert.equal(missing.ok,false);assert.equal(missing.code,"FORBIDDEN");
});
