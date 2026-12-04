import {test} from "node:test";
import assert from "node:assert/strict";
import {createDirectStudentAuth,STUDENT_AUTH_URL,captureNicknameCheckin,studentRequestTimeoutMs,captureNicknameLabOverview,captureNicknameProjectAccess} from "../src/lib/student-auth-wix.mjs";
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

test("only the exact Wix test-site route is accepted",async()=>{const target=new URL(STUDENT_AUTH_URL);assert.equal(target.search,"?rc=test-site");const s=storage();let calls=0;const request=async(url)=>{calls++;assert.equal(url,STUDENT_AUTH_URL);return response({ok:true,status:"NOT_VERIFIED"});};for(const suffix of ["","?rc=production","?rc=test-site&rc=test-site","?rc=test-site&branchId=main","?siteRevision=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&branchId=main"]){assert.throws(()=>createDirectStudentAuth({storage:s,request,url:target.origin+target.pathname+suffix}));}assert.equal((await createDirectStudentAuth({storage:s,request})("status")).status,"NOT_VERIFIED");assert.equal(calls,1);});

const ci4Booking="booking-ci4-00000001",ci4Revision="revision-ci4-00000001";
function ci4Session(){const s=storage();s.setItem("bsr.s2.student-session.v1",JSON.stringify({student:"S".repeat(43)}));return s;}
test("CI4 HTTP 409 recovers a verified pass without replaying the code",async()=>{
 const s=ci4Session(),calls=[],validUntil=1800000000000;
 const api=captureNicknameCheckin({storage:s,request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);return action==="nickname-checkin-redeem"?response({ok:false,status:"CHECKIN_REFUSED"},409):response({ok:true,status:"CHECKIN_STATUS",pass:{bookingId:ci4Booking,revision:ci4Revision,validUntil}});}});
 assert.deepEqual(await api.redeem(ci4Booking,"012345"),{ok:true,status:"CHECKED_IN",validUntil});
 assert.deepEqual(calls,["nickname-checkin-redeem","nickname-checkin-status"]);
});
test("CI4 no matching pass never fabricates successful attendance",async()=>{
 for(const pass of [null,{bookingId:"booking-ci4-other001",revision:ci4Revision,validUntil:1800000000000}]){
  const calls=[],api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);return action==="nickname-checkin-redeem"?response({ok:false,status:"CHECKIN_REFUSED"},409):response({ok:true,status:"CHECKIN_STATUS",pass});}});
  assert.deepEqual(await api.redeem(ci4Booking,"012345"),{ok:false,status:"CHECKIN_REFUSED"});
  assert.deepEqual(calls,["nickname-checkin-redeem","nickname-checkin-status"]);
 }
});
test("CI4 network failure checks status once and never resubmits the code",async()=>{
 const calls=[],api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);if(action==="nickname-checkin-redeem")throw Error("offline");return response({ok:true,status:"CHECKIN_STATUS",pass:{bookingId:ci4Booking,revision:ci4Revision,validUntil:1800000000000}});}});
 assert.equal((await api.redeem(ci4Booking,"012345")).ok,true);
 assert.deepEqual(calls,["nickname-checkin-redeem","nickname-checkin-status"]);
});
test("CI4 session replacement cannot recover an old student's check-in",async()=>{
 const s=ci4Session(),calls=[],api=captureNicknameCheckin({storage:s,request:async(_url,o)=>{calls.push(JSON.parse(o.body).action);s.setItem("bsr.s2.student-session.v1",JSON.stringify({student:"T".repeat(43)}));return response({ok:false,status:"CHECKIN_REFUSED"},409);}});
 assert.equal((await api.redeem(ci4Booking,"012345")).ok,false);assert.deepEqual(calls,["nickname-checkin-redeem"]);
});

test("CI7 manual check-in sends only the booking ID with the captured student session",async()=>{
 const calls=[],validUntil=1800000000000,api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{calls.push(JSON.parse(o.body));assert.equal(o.headers.Authorization,"Bearer "+"S".repeat(43));return response({ok:true,status:"CHECKED_IN",bookingId:ci4Booking,validUntil});}});
 assert.deepEqual(await api.claimManual(ci4Booking),{ok:true,status:"CHECKED_IN",validUntil});
 assert.deepEqual(calls,[{bookingId:ci4Booking,action:"nickname-checkin-manual-claim"}]);
});
test("CI7 manual claim refusal is reconciled by an exact-booking pass, never replayed",async()=>{
 const calls=[],validUntil=1800000000000,api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);return action==="nickname-checkin-manual-claim"?response({ok:false,status:"CHECKIN_REFUSED"},409):response({ok:true,status:"CHECKIN_STATUS",pass:{bookingId:ci4Booking,revision:ci4Revision,validUntil}});}});
 assert.deepEqual(await api.claimManual(ci4Booking),{ok:true,status:"CHECKED_IN",validUntil});
 assert.deepEqual(calls,["nickname-checkin-manual-claim","nickname-checkin-status"]);
});
test("CI7 manual claim without verified attendance cannot invent a check-in pass",async()=>{
 const calls=[],api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);return action==="nickname-checkin-manual-claim"?response({ok:false,status:"CHECKIN_REFUSED"},409):response({ok:true,status:"CHECKIN_STATUS",pass:null});}});
 assert.deepEqual(await api.claimManual(ci4Booking),{ok:false,status:"CHECKIN_REFUSED"});
 assert.deepEqual(calls,["nickname-checkin-manual-claim","nickname-checkin-status"]);
});

test("CI-N6 classroom join uses the existing nickname session and sends no booking ID",async()=>{
 const calls=[],validUntil=1800000000000,api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{calls.push(JSON.parse(o.body));assert.equal(o.headers.Authorization,"Bearer "+"S".repeat(43));return response({ok:true,status:"CHECKED_IN",bookingId:ci4Booking,validUntil});}});
 assert.deepEqual(await api.join("012345"),{ok:true,status:"CHECKED_IN",validUntil});assert.deepEqual(calls,[{code:"012345",action:"nickname-classroom-join"}]);
});
test("CI-N6 invalid or refused shared code does not replay or fabricate success",async()=>{
 const calls=[],api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{calls.push(JSON.parse(o.body).action);return response({ok:false,status:"CLASSROOM_CODE_REFUSED"},409);}});
 assert.equal((await api.join("123")).status,"INVALID_INPUT");assert.equal((await api.join("012345")).status,"CLASSROOM_CODE_REFUSED");assert.deepEqual(calls,["nickname-classroom-join"]);
});
test("CI-N6 uncertain join reconciles once against current pass without replay",async()=>{
 const calls=[],validUntil=1800000000000,api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);return action==="nickname-classroom-join"?response({ok:false,status:"COMMIT_UNCONFIRMED"},503):response({ok:true,status:"CHECKIN_STATUS",pass:{bookingId:ci4Booking,revision:ci4Revision,validUntil}});}});
 assert.equal((await api.join("012345")).ok,true);assert.deepEqual(calls,["nickname-classroom-join","nickname-checkin-status"]);
});
test("CI-N6 replacement session cannot receive old join result",async()=>{
 const s=ci4Session(),api=captureNicknameCheckin({storage:s,request:async()=>{s.setItem("bsr.s2.student-session.v1",JSON.stringify({student:"T".repeat(43)}));return response({ok:true,status:"CHECKED_IN",bookingId:ci4Booking,validUntil:1800000000000});}});
 assert.equal((await api.join("012345")).ok,false);
});

test("CI-N8 lost connection reconciles attendance once and never replays classroom code",async()=>{
 const calls=[],api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);if(action==="nickname-classroom-join")throw new DOMException("timeout","TimeoutError");return response({ok:true,status:"CHECKIN_STATUS",pass:{bookingId:ci4Booking,revision:ci4Revision,validUntil:1800000000000}});}});
 assert.equal((await api.join("012345")).ok,true);assert.deepEqual(calls,["nickname-classroom-join","nickname-checkin-status"]);
});
test("CI-N8 ambiguous response without verified pass remains unconfirmed",async()=>{
 for(const recovery of [null,"offline"]){
  const calls=[],api=captureNicknameCheckin({storage:ci4Session(),request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);if(action==="nickname-classroom-join")return response({ok:false,status:"UNKNOWN_GATEWAY_ERROR"},503);if(recovery==="offline")throw Error("offline");return response({ok:true,status:"CHECKIN_STATUS",pass:null});}});
  assert.deepEqual(await api.join("012345"),{ok:false,status:"COMMIT_UNCONFIRMED"});assert.deepEqual(calls,["nickname-classroom-join","nickname-checkin-status"]);
 }
});
test("CI-N8 session replacement during status reconciliation denies old pass",async()=>{
 const s=ci4Session(),calls=[],api=captureNicknameCheckin({storage:s,request:async(_url,o)=>{const {action}=JSON.parse(o.body);calls.push(action);if(action==="nickname-classroom-join")return response({ok:false,status:"COMMIT_UNCONFIRMED"},503);s.setItem("bsr.s2.student-session.v1",JSON.stringify({student:"T".repeat(43)}));return response({ok:true,status:"CHECKIN_STATUS",pass:{bookingId:ci4Booking,revision:ci4Revision,validUntil:1800000000000}});}});
 assert.deepEqual(await api.join("012345"),{ok:false,status:"STUDENT_AUTH_REQUIRED"});assert.deepEqual(calls,["nickname-classroom-join","nickname-checkin-status"]);
});
test("CI-N8 refreshed page restores verified pass using only a read",async()=>{
 const calls=[],s=ci4Session(),api=captureNicknameCheckin({storage:s,request:async(_url,o)=>{calls.push(JSON.parse(o.body));return response({ok:true,status:"CHECKIN_STATUS",pass:{bookingId:ci4Booking,revision:ci4Revision,validUntil:1800000000000}});}});
 assert.equal((await api.status()).pass.bookingId,ci4Booking);assert.deepEqual(calls,[{action:"nickname-checkin-status"}]);
 s.setItem("bsr.s2.student-session.v1",JSON.stringify({student:"T".repeat(43)}));assert.equal((await api.status()).status,"STUDENT_AUTH_REQUIRED");assert.equal(calls.length,1);
});

test("LS9.4 dedicated request budgets and Lab transport failures are explicit; no automatic replay",async()=>{
 assert.equal(studentRequestTimeoutMs("nickname-lab-overview"),30000);
 assert.equal(studentRequestTimeoutMs("nickname-project-access"),30000);
 assert.equal(studentRequestTimeoutMs("nickname-classroom-join"),45000);
 assert.equal(studentRequestTimeoutMs("nickname-login"),15000);
 const s=storage();s.setItem("bsr.s2.student-session.v1",JSON.stringify({student:"S".repeat(43),proof:""}));
 let calls=0;
 const capture=error=>captureNicknameLabOverview({storage:s,request:async()=>{calls++;throw error;}});
 const timeout=capture(new DOMException("deadline","TimeoutError"));
 assert.ok(timeout);assert.deepEqual(await timeout(),{ok:false,status:"LAB_TIMEOUT"});
 const network=capture(new TypeError("failed fetch"));
 assert.ok(network);assert.deepEqual(await network(),{ok:false,status:"LAB_NETWORK_ERROR"});
 assert.equal(calls,2);
});

test("LS10.2 browser route grants reuse exact targets briefly without resetting Wix expiry",async()=>{
 const s=ci4Session(),w=new EventTarget(),d=new EventTarget(),nav={onLine:true},calls=[];
 w.sessionStorage=s;d.visibilityState="visible";
 let now=1000,deny=false;
 const mockFetch=async(_url,o)=>{calls.push(JSON.parse(o.body));return deny?response({ok:false,status:"LEVEL_LOCKED"},403):response({ok:true,status:"PROJECT_ACCESS_GRANTED",observedAt:100000,endsAt:160000});};
 const mocks={window:w,document:d,navigator:nav,fetch:mockFetch,performance:{now:()=>now}};
 const originals=Object.fromEntries(Object.keys(mocks).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 try{
  for(const [k,v] of Object.entries(mocks))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
  const access=()=>captureNicknameProjectAccess({storage:s,reuseRouteGrant:true});
  const learning={kind:"learning",projectId:"funny-cat"},building={kind:"building",projectId:"funny-cat"},quiz={kind:"quiz",projectId:"funny-cat"};
  assert.equal((await access()(learning,true)).observedAt,100000);
  now+=3000;assert.equal((await access()(learning,true)).observedAt,103000);assert.equal(calls.length,1);
  assert.equal((await access()(building,true)).ok,true);assert.equal(calls.length,2);
  assert.equal((await access()(quiz,true)).ok,true);assert.equal(calls.length,3);
  await access()(learning,true,true);assert.equal(calls.length,4);
  const visit=new Event("bsr-m1-progress-saved");Object.defineProperty(visit,"detail",{value:{kind:"visit"}});w.dispatchEvent(visit);await access()(learning,true);assert.equal(calls.length,4);
  w.dispatchEvent(new Event("bsr-m1-progress-saved"));await access()(learning,true);assert.equal(calls.length,5);
  now+=10000;await access()(learning,true);assert.equal(calls.length,6);
  d.visibilityState="hidden";d.dispatchEvent(new Event("visibilitychange"));assert.equal((await access()(learning,true)).ok,false);assert.equal(calls.length,6);
  d.visibilityState="visible";d.dispatchEvent(new Event("visibilitychange"));await access()(learning,true);assert.equal(calls.length,7);
  deny=true;assert.equal((await access()(building,true)).status,"LEVEL_LOCKED");assert.equal((await access()(learning,true)).status,"LEVEL_LOCKED");assert.equal(calls.length,9);
  deny=false;await access()(learning,true);assert.equal(calls.length,10);
  const prior=access();s.setItem("bsr.s2.student-session.v1",JSON.stringify({student:"T".repeat(43)}));
  assert.equal((await prior(learning,true)).status,"STUDENT_AUTH_REQUIRED");await access()(learning,true);assert.equal(calls.length,11);
 }finally{
  for(const [k,descriptor] of Object.entries(originals)){if(descriptor)Object.defineProperty(globalThis,k,descriptor);else delete globalThis[k];}
 }
});
