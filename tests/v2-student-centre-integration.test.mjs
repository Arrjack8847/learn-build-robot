import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes,randomUUID} from "node:crypto";
import {openDevAuthority} from "../scripts/v2/backend/dev-authority.mjs";
import {createLocalAuthRuntime} from "../scripts/v2/backend/auth-runtime.mjs";
import {createLocalCentreRuntime} from "../scripts/v2/backend/centre-runtime.mjs";
import {createStudentClient} from "../src/components/v2/student/student-api.mjs";
import {createLearningLedger,createLearningService} from "../scripts/j12345/v2-learning-ledger.mjs";
import {learningBoundary,isCommand,principalScope} from "../src/lib/v2/contracts.mjs";
import {grantView} from "../src/lib/v2/read-contracts.mjs";
// Test-only transport composition, not a mounted dispatcher. Actual centre
// operations and committed receipts come from Agent 3's shared SQLite authority.
const origin="https://isolated.example",robotics="2026-11-30_10_robotics",drone="2026-11-30_10_drone";
const studentOps=new Set(["booking/create","booking/cancel","booking/waitlist/join","booking/waitlist/accept","learning/start"]);
async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),"bsr-student-centre-")),file=join(dir,"authority.sqlite");
 const store=openDevAuthority({file,scope:"isolated-local-test"}),other=openDevAuthority({file,scope:"isolated-local-test"});
 t.after(()=>{store.close();other.close();rmSync(dir,{recursive:true,force:true});});
 let now=Date.parse("2026-11-30T08:00:00+08:00");const clock=()=>now,proofs=new Map(),payments=new Map(),admin=new Request(origin+"/admin");
 const auth=await createLocalAuthRuntime({origin,env:{VERCEL_ENV:"preview",V2_LOCAL_AUTHORITY:"isolated-local-test",STUDENT_AUTH_SECRET:randomBytes(32).toString("hex")},store,clock,limits:{global:100,nickname:5,windowMs:60000,sessionMs:12*3600000},resolveParentProof:async id=>proofs.get(id),observePayment:async id=>payments.get(id),resolvePeriod:async({paidAt})=>({startAt:paidAt,endAtExclusive:paidAt+86400000}),resolveAdmin:async()=>null});
 const config={auth,clock,projectGrant:grantView,scope:"isolated-local-test",timerPolicy:"student-start",allowAdjustment:()=>true,resolveAdmin:async req=>req===admin?{role:"admin",actorId:"admin",version:"admin-v1",permissions:["centre:operate"]}:null};
 const centre=createLocalCentreRuntime({store,...config}),second=createLocalCentreRuntime({store:other,...config});
 const json=(body,requestId=randomUUID())=>new Response(JSON.stringify({...body,requestId,serverNow:now}),{status:body.ok?200:body.code==="CONFLICT"?409:403,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
 function session(backend){
  let cookie="",drop=false;const calls=[],journal={value:null,read(){return this.value},write(v){this.value=v}};
  const fetcher=async(path,init)=>{
   calls.push([path,init.method]);const headers=new Headers(init.headers);headers.set("origin",origin);headers.set("sec-fetch-site","same-origin");if(cookie)headers.set("cookie",cookie);
   const req=new Request(origin+path,{...init,headers}),url=new URL(req.url),op=url.pathname.slice("/api/v2/".length);
   if(op.startsWith("auth/")){const r=await auth.handle(req);const set=r.headers.get("set-cookie");if(set)cookie=set.includes("Max-Age=0")?"":set.split(";")[0];return r;}
   if(op==="booking/slots"&&req.method==="GET"){const r=await backend.slots(req);return json(r.ok?{...r,source:"fixture"}:r);}
   if(op==="learning/grant"&&req.method==="GET"){const r=await backend.readGrant(req);return json(r.ok?{...r,source:"fixture"}:r);}
   if(op==="commands/status"&&req.method==="GET"){const value=await backend.commandStatus(req,url.searchParams.get("operation"),url.searchParams.get("requestId"));return json({ok:true,source:"fixture",version:(await store.read()).version,value});}
   if(studentOps.has(op)&&req.method==="POST"){const cmd=await req.json(),r=await backend.command(req,op,cmd);
    if(drop){drop=false;throw Error("simulated lost response");}
    if(!r.ok)return json(r,cmd.requestId);
    const receipt=await backend.commandStatus(req,op,cmd.requestId);return json({ok:true,source:"fixture",version:r.version,value:receipt},cmd.requestId);}
   return json({ok:false,code:"UNAVAILABLE"});
  };
  const create=()=>createStudentClient(fetcher,randomUUID,journal,"isolated-fixture");
  return {client:create(),reload:create,dropNext:()=>{drop=true},calls,journal,request:()=>new Request(origin+"/student",{headers:{cookie}})};
 }
 async function register(n,backend=centre){
  const a="attempt-"+n,s="student-"+n;proofs.set(a,{attemptId:a,parentId:"parent",studentId:s,consentVersion:"consent",verified:true,expiresAt:now+300000});
  assert.equal((await auth.accounts.begin(a,a)).ok,true);
  const details={attemptId:a,fullName:"Fictional Student",dob:"2014-01-01",nickname:"Robot"+n,pin:"123456"};
  assert.equal((await auth.accounts.complete(a,details)).ok,false);
  payments.set(a,{environment:"sandbox",kind:"manual-membership",authenticated:true,state:"succeeded",refundedMinor:0,currency:"MYR",providerRef:"pay-"+n,evidenceRef:"evidence-"+n,paidAt:now,attemptId:a,studentId:s,parentId:"parent",amountMinor:36000});
  assert.equal((await auth.accounts.reconcile(a)).ok,true);assert.equal((await auth.accounts.complete(a,details)).ok,true);
  const f=session(backend),login=await f.client.signIn("Robot"+n,"123456");assert.equal(login.ok,true);assert.equal(login.source,"fixture");return f;
 }
 return {store,centre,second,register,admin,setNow:value=>{now=value}};
}
async function slot(client,id){const r=await client.read("booking/slots");assert.equal(r.ok,true);assert.equal(r.source,"fixture");const s=r.value.find(x=>x.id===id);assert.ok(s);return s;}
test("isolated receipt mode cannot be enabled with the ordinary browser fetch",()=>{assert.throws(()=>createStudentClient(undefined,undefined,undefined,"isolated-fixture"),/INVALID_SCOPE/);});
test("actual student client booking, lost response, reload reconciliation, cancellation and account-bound learning",async t=>{
 const f=await setup(t),a=await f.register(1),b=await f.register(2);
 const first=await slot(a.client,robotics);assert.equal(first.remaining,5);a.dropNext();
 const pending=await a.client.command("booking/create",first.id,first.version);assert.equal(pending.status,"unconfirmed");
 const reloaded=a.reload();assert.equal(reloaded.journalState(),"pending");await assert.rejects(reloaded.command("booking/create",first.id,first.version),/RECONCILIATION_REQUIRED/);
 assert.equal((await reloaded.reconcile(pending.requestId)).status,"committed");assert.equal(reloaded.journalState(),"ready");assert.equal((await slot(b.client,robotics)).remaining,4);
 let state=await f.store.read();const booking=state.state.bookings[0];
 assert.equal((await reloaded.command("booking/cancel",booking.id,state.version)).status,"committed");assert.equal((await slot(b.client,robotics)).remaining,5);
 const next=await slot(reloaded,drone);assert.equal((await reloaded.command("booking/create",next.id,next.version)).status,"committed");
 state=await f.store.read();const booked=state.state.bookings.find(x=>x.activity==="drone");f.setNow(booked.startAt);
 const grant=await f.centre.command(f.admin,"admin/attendance/confirm",{requestId:randomUUID(),expectedVersion:state.version,input:{bookingId:booked.id}});assert.equal(grant.ok,true);
 assert.equal((await reloaded.command("learning/start",grant.value.id,grant.version)).status,"committed");
 state=await f.store.read();assert.equal(state.state.grants[0].state,"active");assert.equal(state.state.grants[0].studentId,"student-1");assert.equal(state.state.bookings.length,2);
 assert.equal((await b.client.read("booking/slots")).ok,true);
 assert.equal((await reloaded.signOut()).value.status,"signed-out");assert.equal((await reloaded.read("booking/slots")).code,"UNAUTHENTICATED");
});
test("actual concurrent final robotics seat and separate drone capacity; waitlist entry persisted",async t=>{
 const f=await setup(t),students=[];for(let n=1;n<=6;n++)students.push(await f.register(n,n===6?f.second:f.centre));
 for(let i=0;i<4;i++){const s=await slot(students[i].client,robotics);assert.equal((await students[i].client.command("booking/create",s.id,s.version)).status,"committed");}
 const [a,b]=await Promise.all([slot(students[4].client,robotics),slot(students[5].client,robotics)]);assert.equal(a.remaining,1);assert.equal(b.remaining,1);
 const outcomes=await Promise.all([students[4].client.command("booking/create",a.id,a.version),students[5].client.command("booking/create",b.id,b.version)]);
 assert.equal(outcomes.filter(x=>x.status==="committed").length,1);
 const loser=students[outcomes[0].status==="committed"?5:4];assert.equal(loser.client.journalState(),"ready");
 const full=await slot(loser.client,robotics);assert.equal(full.remaining,0);assert.equal((await loser.client.command("booking/waitlist/join",full.id,full.version)).status,"committed");
 const other=await slot(students[0].client,drone);assert.equal(other.remaining,5);
 const s=(await f.store.read()).state;assert.equal(s.bookings.filter(x=>x.activity==="robotics").length,5);assert.equal(s.waitlist.length,1);assert.equal(s.v2Receipts.length,6);
});
test("registered student reaches real academic ledger through actual booking and attendance; incomplete evidence cannot unlock Final Build",async t=>{
 const f=await setup(t),a=await f.register(1),sibling=await f.register(2);
 // Only initialize the empty server-owned ledger and fictional assigned catalog.
 // No completed activity, assessment, student, membership, booking or grant is seeded.
 const initial=await f.store.read(),studentId="student-1";
 assert.equal(initial.state.students.some(s=>s.id===studentId),true);
 assert.equal(initial.state.periods.some(p=>p.studentId===studentId&&p.paidPriceMinor===36000),true);
 const catalog={levels:Array.from({length:6},(_,i)=>({level:i+1,title:"Fictional Level "+(i+1),version:"fixture-catalog-v1",approved:true,activities:[{id:"learn"+i,mode:"learning",maxPosition:10},{id:"build"+i,mode:"building",maxPosition:10},{id:"quiz"+i,mode:"quiz",questions:Array.from({length:5},(_,j)=>({id:"q"+j,prompt:"Fictional question "+j,choices:["a","b","c","d"],correctIndex:0,explanation:"Fixture review"}))}],variants:[{id:"robot"+i,registered:true}]}))};
 initial.state.learningLedgers=[createLearningLedger(studentId,randomUUID())];initial.state.catalogAssignments=[{studentId,catalog}];
 assert.equal((await f.store.compareAndSet(initial.version,initial.state)).status,"committed");
 const learning=createLearningService({authority:f.centre.authority,boundary:learningBoundary,isCommand,principalScope});
 const actor=a.request(),resolveLevel=l=>Number.isInteger(l)&&l>=1&&l<=6?{level:l}:null;
 const command=(op,input,expectedVersion)=>learning.command(actor,op,{requestId:randomUUID(),expectedVersion,input});
 assert.equal((await learning.history(actor)).value.currentLevel,1);
 assert.equal((await learning.history(sibling.request())).ok,false);
 assert.equal((await learning.authorizeCourse(actor,1,resolveLevel)).ok,false);
 const beforeCheckIn=await a.client.read("learning/grant");assert.equal(beforeCheckIn.source,"fixture");assert.equal(beforeCheckIn.value.grant,null);
 const selected=await slot(a.client,robotics);
 assert.equal((await a.client.command("booking/create",selected.id,selected.version)).status,"committed");
 let state=await f.store.read(),booking=state.state.bookings[0];f.setNow(booking.startAt);
 const grant=await f.centre.command(f.admin,"admin/attendance/confirm",{requestId:randomUUID(),expectedVersion:state.version,input:{bookingId:booking.id}});assert.equal(grant.ok,true);
 assert.equal((await learning.authorizeCourse(actor,1,resolveLevel)).ok,false);
 const beforeStart=await a.client.read("learning/grant");assert.deepEqual(beforeStart.value,{status:"policy-pending",grant:null});
 // Start uses the staff-issued QA receipt, NOT an invented pre-start browser projection.
 assert.equal((await a.client.command("learning/start",grant.value.id,grant.version)).status,"committed");
 const active=await a.client.read("learning/grant");assert.equal(active.source,"fixture");assert.equal(active.value.status,"active");assert.equal(active.value.grant.id,grant.value.id);assert.equal(active.value.grant.endsAt-active.value.grant.startsAt,3600000);assert.deepEqual(Object.keys(active.value.grant).sort(),["endsAt","id","startsAt","version"]);
 assert.equal((await sibling.client.read("learning/grant")).value.grant,null);
 assert.equal((await learning.authorizeCourse(actor,1,resolveLevel)).ok,true);
 for(let l=2;l<=6;l++)assert.equal((await learning.authorizeCourse(actor,l,resolveLevel)).code,"LEVEL_LOCKED");
 assert.equal((await learning.authorizeCourse(sibling.request(),1,resolveLevel)).ok,false);
 let resume=await learning.resume(actor);assert.equal(resume.ok,true);
 const learn=await command("learning/checkpoint",{resourceId:"learn0",position:10},resume.value.version);assert.equal(learn.ok,true);
 const build=await command("learning/checkpoint",{resourceId:"build0",position:10},learn.version);assert.equal(build.ok,true);
 const quiz=await command("quiz/begin",{activityId:"quiz0"},build.version);assert.equal(quiz.ok,true);assert.equal(quiz.value.questions.length,5);assert.equal(quiz.value.questions.some(q=>Object.hasOwn(q,"correctIndex")),false);
 const answers=Object.fromEntries(quiz.value.questions.map(q=>[q.id,0]));
 const result=await command("quiz/submit",{attemptId:quiz.value.id,answers},quiz.value.version);assert.equal(result.ok,true);assert.equal(result.value.result.correctCount,5);
 // A checkpoint is not proof of completion. The trusted evidence operation is
 // not yet bound in the centre authority. Never fabricate the missing evidence.
 assert.equal((await learning.recordVerifiedActivity(actor,"unissued-evidence",result.version)).ok,false);
 assert.equal((await command("final-build/begin",{level:1},result.version)).code,"LEVEL_LOCKED");
 const history=await learning.history(actor);assert.equal(history.value.currentLevel,1);assert.equal(history.value.levels[0].completed,1);assert.equal(history.value.quizHistory[0].score,5);assert.equal(history.value.buildHistory.length,0);assert.equal(history.value.resume.length,2);
 state=await f.store.read();assert.equal(state.state.learningLedgers[0].progress.filter(p=>p.completed).length,1);assert.equal(state.state.learningLedgers[0].completedLevels.length,0);
 const revoked=await f.centre.command(f.admin,"admin/grant/revoke",{requestId:randomUUID(),expectedVersion:state.version,input:{grantId:grant.value.id,reason:"Fictional session ended"}});assert.equal(revoked.ok,true);
 assert.equal((await learning.authorizeCourse(actor,1,resolveLevel)).ok,false);assert.equal((await learning.resume(actor)).ok,false);
 assert.equal((await a.client.read("learning/grant")).value.grant,null);
 assert.equal((await learning.history(actor)).value.quizHistory[0].score,5);
});
