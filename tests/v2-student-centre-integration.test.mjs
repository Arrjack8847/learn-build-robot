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
import {createV2LocalDispatcher} from "../scripts/v2/local-dispatcher.mjs";
import {mapAdminAction} from "../scripts/v2/backend/admin-centre.mjs";
// The real master dispatcher now replaces the test-only route switch.
// Admission and provider evidence remain isolated fictional QA fixtures.
const origin="https://isolated.example",robotics="2026-11-30_10_robotics",drone="2026-11-30_10_drone";
const studentOps=new Set(["booking/create","booking/cancel","booking/waitlist/join","booking/waitlist/accept","learning/start"]);
// Immutable fictional assignment for isolated QA; no real curriculum is replaced.
const fixtureCatalog=()=>({levels:Array.from({length:6},(_,i)=>({level:i+1,title:"Fictional Level "+(i+1),version:"fixture-catalog-v1",approved:true,activities:[{id:"learn"+i,mode:"learning",maxPosition:10},{id:"build"+i,mode:"building",maxPosition:10},{id:"quiz"+i,mode:"quiz",questions:Array.from({length:5},(_,j)=>({id:"q"+j,prompt:"Fictional question "+j,choices:["a","b","c","d"],correctIndex:0,explanation:"Fixture review"}))}],variants:[{id:"robot"+i,registered:true}]}))});
async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),"bsr-student-centre-")),file=join(dir,"authority.sqlite");
 const store=openDevAuthority({file,scope:"isolated-local-test"}),other=openDevAuthority({file,scope:"isolated-local-test"});
 t.after(()=>{store.close();other.close();rmSync(dir,{recursive:true,force:true});});
 let now=Date.parse("2026-11-30T08:00:00+08:00");const clock=()=>now,proofs=new Map(),payments=new Map(),admin=new Request(origin+"/admin"),adminRequests=new WeakSet([admin]),observations=new Map();
 const adminPrincipal=req=>adminRequests.has(req)?{role:"admin",actorId:"admin",version:"admin-v1",permissions:["centre:operate"],canApproveFinalBuild:true,canReadAssessments:true}:null;
 const auth=await createLocalAuthRuntime({origin,env:{VERCEL_ENV:"preview",V2_LOCAL_AUTHORITY:"isolated-local-test",STUDENT_AUTH_SECRET:randomBytes(32).toString("hex")},store,clock,limits:{global:100,nickname:5,windowMs:60000,sessionMs:12*3600000},resolveParentProof:async id=>proofs.get(id),observePayment:async id=>payments.get(id),resolvePeriod:async({paidAt})=>({startAt:paidAt,endAtExclusive:paidAt+86400000}),resolveAdmin:async()=>null,initializeAcademic:({studentId})=>({ledger:createLearningLedger(studentId,randomUUID()),catalog:fixtureCatalog()})});
 const config={auth,clock,scope:"isolated-local-test",timerPolicy:"student-start",allowAdjustment:()=>true,projectGrant:grantView,resolveAdmin:async req=>adminPrincipal(req),resolveCentreAdminSnapshot:adminPrincipal,resolveAdminSnapshot:adminPrincipal,resolveVerifiedActivityEvidence:(_request,id)=>observations.get(id)};
 const centre=createLocalCentreRuntime({store,...config}),second=createLocalCentreRuntime({store:other,...config});
 function session(backend){
  let cookie="",drop=false;const calls=[],journal={value:null,read(){return this.value},write(v){this.value=v}};
  const learning=createLearningService({authority:backend.authority,boundary:learningBoundary,isCommand,principalScope});
  const dispatch=createV2LocalDispatcher({scope:"isolated-local-test",origin,auth,centre:backend,learning,clock,mapAdminAction,approveRequest:async(req,op)=>!op.startsWith("admin/")||adminRequests.has(req)});
  const fetcher=async(path,init)=>{
   calls.push([path,init.method]);const headers=new Headers(init.headers);headers.set("origin",origin);headers.set("sec-fetch-site","same-origin");if(cookie)headers.set("cookie",cookie);
   const req=new Request(origin+path,{...init,headers}),op=new URL(req.url).pathname.slice("/api/v2/".length);
   const response=await dispatch(req),set=response.headers.get("set-cookie");
   if(set)cookie=set.includes("Max-Age=0")?"":set.split(";")[0];
   if(drop&&studentOps.has(op)&&req.method==="POST"){drop=false;throw Error("simulated lost response");}
   return response;
  };
  const create=()=>createStudentClient(fetcher,randomUUID,journal,"isolated-fixture");
  const apiCommand=async(op,input,expectedVersion,requestId=randomUUID())=>(await fetcher("/api/v2/"+op,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId,expectedVersion,input})})).json();
  return {client:create(),reload:create,dropNext:()=>{drop=true},calls,journal,apiCommand,request:()=>new Request(origin+"/student",{headers:{cookie}})};
 }
 async function register(n,backend=centre){
  const a="attempt-"+n,s="student-"+n;proofs.set(a,{attemptId:a,parentId:"parent",studentId:s,consentVersion:"consent",verified:true,expiresAt:now+300000});
  assert.equal((await auth.accounts.begin(a,a)).ok,true);
  const details={attemptId:a,fullName:"Fictional Student",dob:"2014-01-01",nickname:"Robot"+n,pin:"123456"};
  assert.equal((await auth.accounts.complete(a,details)).ok,false);
  const unpaid=await store.read();assert.equal(unpaid.state.students.some(x=>x.id===s),false);assert.equal((unpaid.state.learningLedgers??[]).some(x=>x.studentId===s),false);
  payments.set(a,{environment:"sandbox",kind:"manual-membership",authenticated:true,state:"succeeded",refundedMinor:0,currency:"MYR",providerRef:"pay-"+n,evidenceRef:"evidence-"+n,paidAt:now,attemptId:a,studentId:s,parentId:"parent",amountMinor:36000});
  assert.equal((await auth.accounts.reconcile(a)).ok,true);assert.equal((await auth.accounts.complete(a,details)).ok,true);assert.equal((await auth.accounts.complete(a,details)).ok,true);
  const enrolled=(await store.read()).state;const ledgers=enrolled.learningLedgers.filter(x=>x.studentId===s),assignments=enrolled.catalogAssignments.filter(x=>x.studentId===s);assert.equal(ledgers.length,1);assert.equal(assignments.length,1);for(const k of ["progress","quizzes","builds","completedLevels","commands","audit"])assert.deepEqual(ledgers[0][k],[]);assert.equal(assignments[0].catalog.levels.length,6);
  const f=session(backend),login=await f.client.signIn("Robot"+n,"123456");assert.equal(login.ok,true);assert.equal(login.source,"fixture");return f;
 }
 const service=backend=>createLearningService({authority:backend.authority,boundary:learningBoundary,isCommand,principalScope});
 const adminDispatch=createV2LocalDispatcher({scope:"isolated-local-test",origin,auth,centre,learning:service(centre),clock,mapAdminAction,approveRequest:async req=>adminRequests.has(req)});
 async function adminHttp(path,command){
  const req=new Request(origin+"/api/v2/"+path,{method:command?"POST":"GET",headers:{origin,"sec-fetch-site":"same-origin",...(command?{"Content-Type":"application/json"}:{})},...(command?{body:JSON.stringify(command)}:{})});
  adminRequests.add(req);
  return (await adminDispatch(req)).json();
 }
 // Independent fictional server observation, deliberately NOT derived from a
 // browser checkpoint or completion flag. Bind to current real account, grant,
 // attendance and assigned catalog. The actual authority validates and commits it.
 async function observe(actor,mode){
  const snap=await store.read(),ctx=auth.resolveSnapshot(actor,snap.state,now),id=ctx?.principal.studentId;assert.ok(id);
  const g=snap.state.grants.find(x=>x.studentId===id&&x.state==="active"&&x.deviceBinding===ctx.deviceId&&x.startsAt<=now&&now<x.endsAt);assert.ok(g);
  const assigned=snap.state.catalogAssignments.find(x=>x.studentId===id).catalog.levels[0],activity=assigned.activities.find(x=>x.mode===mode);assert.ok(activity);
  const evidence={id:randomUUID(),studentId:id,level:1,activityId:activity.id,mode,contentVersion:assigned.version,grantId:g.id,attendanceId:g.attendanceId,policyVersion:"fictional-observation-v1",verified:true};
  observations.set(evidence.id,Object.freeze(evidence));return evidence.id;
 }
 async function reopenHistory(actor){const reopened=openDevAuthority({file,scope:"isolated-local-test"});try{const runtime=createLocalCentreRuntime({store:reopened,...config});return await service(runtime).history(actor);}finally{reopened.close();}}
 return {store,centre,second,register,admin,adminHttp,observe,reopenHistory,setNow:value=>{now=value},clock};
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
async function reachQuiz(t){
 const f=await setup(t),a=await f.register(1),sibling=await f.register(2);
 // Enrollment is automatic and atomic with actual account completion.
 // No student, membership, booking, grant, ledger, or progress row is seeded.
 const initial=await f.store.read(),studentId="student-1";
 assert.equal(initial.state.students.some(s=>s.id===studentId),true);
 assert.equal(initial.state.periods.some(p=>p.studentId===studentId&&p.paidPriceMinor===36000),true);
 assert.equal(initial.state.learningLedgers.length,2);assert.equal(initial.state.catalogAssignments.length,2);
 assert.equal(initial.state.learningLedgers.every(x=>x.progress.length===0&&x.completedLevels.length===0),true);
 const learning=createLearningService({authority:f.centre.authority,boundary:learningBoundary,isCommand,principalScope});
 const actor=a.request(),resolveLevel=l=>Number.isInteger(l)&&l>=1&&l<=6?{level:l}:null;
 const command=(op,input,expectedVersion)=>a.apiCommand(op,input,expectedVersion);
 assert.equal((await learning.history(actor)).value.currentLevel,1);
 const siblingInitial=await learning.history(sibling.request());assert.equal(siblingInitial.ok,true);assert.equal(siblingInitial.value.currentLevel,1);assert.deepEqual(siblingInitial.value.quizHistory,[]);
 assert.equal((await learning.authorizeCourse(actor,1,resolveLevel)).ok,false);
 const beforeCheckIn=await a.client.read("learning/grant");assert.equal(beforeCheckIn.source,"fixture");assert.equal(beforeCheckIn.value.grant,null);
 const selected=await slot(a.client,robotics);
 assert.equal((await a.client.command("booking/create",selected.id,selected.version)).status,"committed");
 let state=await f.store.read(),booking=state.state.bookings[0];f.setNow(booking.startAt);
 const checkInId=randomUUID(),checkIn={requestId:checkInId,expectedVersion:state.version,input:{action:"checkIn",targetId:booking.id,reason:"Fictional in-person attendance verified"}};
 const check=await f.adminHttp("admin/command",checkIn);assert.equal(check.ok,true);assert.equal(check.source,"fixture");assert.equal(check.requestId,checkInId);assert.equal(check.value.status,"committed");assert.equal((await f.adminHttp("commands/status?operation=admin%2Fcommand&requestId="+checkInId)).value.auditRef,check.value.auditRef);
 const attended=await f.store.read(),issued=attended.state.grants.find(x=>x.studentId===studentId);assert.ok(issued);assert.equal(attended.state.audit.find(x=>x.id===check.value.auditRef).reason,checkIn.input.reason);
 const grant={value:{id:issued.id},version:attended.version};
 assert.equal((await learning.authorizeCourse(actor,1,resolveLevel)).ok,false);
 const pendingGrant=await a.client.read("learning/grant");assert.equal(pendingGrant.ok,true);assert.deepEqual(pendingGrant.value,{status:"policy-pending",grant:null});
 // Start uses the staff-issued QA receipt, not a browser-supplied pre-start locator.
 assert.equal((await a.client.command("learning/start",grant.value.id,grant.version)).status,"committed");
 const activeGrant=await a.client.read("learning/grant");assert.equal(activeGrant.ok,true);assert.equal(activeGrant.source,"fixture");assert.equal(activeGrant.value.status,"active");assert.equal(activeGrant.value.grant.id,grant.value.id);assert.equal(activeGrant.value.grant.endsAt-activeGrant.value.grant.startsAt,3600000);assert.deepEqual(Object.keys(activeGrant.value.grant).sort(),["endsAt","id","startsAt","version"]);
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
 // A checkpoint is not proof of completion. Missing server observations still deny access.
 assert.equal((await learning.recordVerifiedActivity(actor,"unissued-evidence",result.version)).ok,false);
 assert.equal((await command("final-build/begin",{level:1},result.version)).code,"LEVEL_LOCKED");
 const history=await learning.history(actor);assert.equal(history.value.currentLevel,1);assert.equal(history.value.levels[0].completed,1);assert.equal(history.value.quizHistory[0].score,5);assert.equal(history.value.buildHistory.length,0);assert.equal(history.value.resume.length,2);
 state=await f.store.read();const own=state.state.learningLedgers.find(x=>x.studentId===studentId);assert.equal(own.progress.filter(p=>p.completed).length,1);assert.equal(own.completedLevels.length,0);
 return {f,a,sibling,studentId,learning,actor,resolveLevel,command,grant,version:result.version};
}
async function endSession({f,a,learning,actor,resolveLevel,grant}){
 const state=await f.store.read();const revoked=await f.adminHttp("admin/command",{requestId:randomUUID(),expectedVersion:state.version,input:{action:"terminate",targetId:grant.value.id,reason:"Fictional session ended"}});assert.equal(revoked.ok,true);
 assert.equal((await learning.authorizeCourse(actor,1,resolveLevel)).ok,false);assert.equal((await learning.resume(actor)).ok,false);
 assert.equal((await a.client.read("learning/grant")).value.grant,null);
 assert.equal((await learning.history(actor)).value.quizHistory[0].score,5);
}
test("registered student reaches real academic ledger through actual booking and attendance; incomplete evidence cannot unlock Final Build",async t=>{await endSession(await reachQuiz(t));});
test("continuous registration to Level 2 uses automatic enrollment, trusted completion, failed inspection and authorized pass",async t=>{
 const journey=await reachQuiz(t),{f,a,sibling,studentId,learning,actor,resolveLevel,command,grant}=journey;
 let version=journey.version;
 const learnId=await f.observe(actor,"learning");
 assert.equal((await a.apiCommand("internal/verified-activity",{evidenceId:learnId},version)).ok,false);
 assert.equal((await learning.recordVerifiedActivity(sibling.request(),learnId,version)).ok,false);
 const learned=await learning.recordVerifiedActivity(actor,learnId,version);assert.equal(learned.ok,true);version=learned.value.version;
 assert.equal((await learning.recordVerifiedActivity(actor,learnId,version)).ok,true);
 assert.equal((await command("final-build/begin",{level:1},version)).code,"LEVEL_LOCKED");
 const buildId=await f.observe(actor,"building"),built=await learning.recordVerifiedActivity(actor,buildId,version);assert.equal(built.ok,true);version=built.value.version;
 const afterEvidence=await f.store.read();assert.equal(afterEvidence.state.verifiedActivityEvidence.length,2);
 assert.deepEqual(new Set(afterEvidence.state.verifiedActivityEvidence.map(e=>e.id)),new Set([learnId,buildId]));
 assert.equal(afterEvidence.state.learningLedgers.find(x=>x.studentId===studentId).progress.filter(x=>x.completed).length,3);
 assert.equal((await learning.authorizeCourse(actor,2,resolveLevel)).code,"LEVEL_LOCKED");
 async function submitBuild(ledgerVersion){
  const begun=await command("final-build/begin",{level:1},ledgerVersion);assert.equal(begun.ok,true);assert.equal(begun.source,"fixture");assert.equal(begun.value.deadlineAt-begun.value.startedAt,900000);
  f.setNow(f.clock()+60000);
  const submitted=await command("final-build/submit",{attemptId:begun.value.id},begun.value.version);assert.equal(submitted.ok,true);assert.equal(submitted.value.state,"awaiting-inspection");
  assert.equal((await learning.authorizeCourse(actor,2,resolveLevel)).code,"LEVEL_LOCKED");
  return submitted;
 }
 async function assess(submitted,decision){
  const assessment=await f.adminHttp("admin/module/assessments");assert.equal(assessment.ok,true);assert.equal(assessment.source,"fixture");
  const row=assessment.value.rows.find(x=>x.id===submitted.value.id);assert.ok(row);assert.equal(row.version,submitted.value.version);assert.deepEqual(row.allowedActions,["pass","fail"]);
  const requestId=randomUUID(),input={action:decision,targetId:row.id,reason:"Fictional physical inspection: "+decision};
  assert.equal((await a.apiCommand("admin/command",input,row.version,requestId)).ok,false);
  const adminCommand={requestId,expectedVersion:row.version,input};
  const receipt=await f.adminHttp("admin/command",adminCommand);assert.equal(receipt.ok,true);assert.equal(receipt.requestId,requestId);assert.equal(receipt.source,"fixture");assert.equal(receipt.value.status,"committed");
  const replay=await f.adminHttp("admin/command",adminCommand);assert.deepEqual(replay.value,receipt.value);
  const status=await f.adminHttp("commands/status?operation=admin%2Fcommand&requestId="+requestId);assert.deepEqual(status.value,receipt.value);
  const snap=await f.store.read(),audit=snap.state.audit.filter(x=>x.id===receipt.value.auditRef);assert.equal(audit.length,1);assert.equal(audit[0].actorId,"admin");assert.equal(audit[0].targetId,row.id);
  assert.equal((await f.centre.commandStatus(actor,"admin/command",requestId)).status,"unconfirmed");
  return receipt;
 }
 const failedAttempt=await submitBuild(version);await assess(failedAttempt,"fail");
 const afterFail=await learning.history(actor);assert.equal(afterFail.value.currentLevel,1);assert.equal(afterFail.value.buildHistory[0].state,"failed");assert.equal((await learning.authorizeCourse(actor,2,resolveLevel)).code,"LEVEL_LOCKED");
 const ready=await learning.resume(actor);assert.equal(ready.ok,true);
 const passedAttempt=await submitBuild(ready.value.version);await assess(passedAttempt,"pass");
 const final=await learning.history(actor);assert.equal(final.value.currentLevel,2);assert.equal(final.value.levels[0].status,"complete");assert.equal(final.value.levels[1].status,"unlocked");assert.equal(final.value.completedRobots.length,1);assert.equal(final.value.buildHistory.length,2);assert.equal(final.value.quizHistory[0].score,5);
 assert.equal((await learning.authorizeCourse(actor,2,resolveLevel)).ok,true);for(let l=3;l<=6;l++)assert.equal((await learning.authorizeCourse(actor,l,resolveLevel)).code,"LEVEL_LOCKED");
 const siblingHistory=await learning.history(sibling.request());assert.equal(siblingHistory.value.currentLevel,1);assert.deepEqual(siblingHistory.value.buildHistory,[]);
 const persisted=await f.reopenHistory(actor);assert.deepEqual(persisted.value,final.value);
 await endSession(journey);
 assert.equal((await learning.authorizeCourse(actor,2,resolveLevel)).ok,false);assert.equal((await learning.history(actor)).value.currentLevel,2);
});

test("student dashboard binds verified profile, immutable assignment and ledger history",async t=>{
 const f=await setup(t),student=await f.register("dashboard");
 const result=await student.client.readDashboard();
 assert.equal(result.ok,true);assert.equal(result.source,"fixture");
 assert.equal(result.value.profile.displayName,"Fictional Student");
 assert.equal(result.value.profile.studentCode,null);
 assert.equal(typeof result.value.profile.enrolledAt,"string");
 assert.equal(typeof result.value.profile.progressVersion,"string");assert.ok(result.value.profile.progressVersion.length>0);
 assert.equal(result.value.curriculumVersion,null);
 assert.equal(result.value.curriculumAssignment.levels.length,6);
 assert.equal(result.value.curriculumAssignment.levels[0].activities.length,3);
 assert.equal(result.value.capabilities.challenges,"unavailable");
 assert.equal(result.value.capabilities.achievements,"unavailable");
 assert.equal(result.value.levels.length,6);
 assert.equal(result.value.recentFinalBuilds.length,0);
 assert.deepEqual(result.value.recentChallenges,[]);
});
