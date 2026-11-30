// Integration-only test: requires Agent 3's reviewed dev-authority and master contracts.
// Uses one disposable SQLite aggregate, fictional actors/content, not Wix or production.
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {openDevAuthority} from "../scripts/v2/backend/dev-authority.mjs";
import {createAssessmentAuthority} from "../scripts/v2/backend/assessment-authority.mjs";
import {learningBoundary,isCommand,principalScope} from "../src/lib/v2/contracts.mjs";
import {createLearningLedger,createLearningService} from "../scripts/j12345/v2-learning-ledger.mjs";
const catalog={levels:Array.from({length:6},(_,i)=>({level:i+1,title:"Level "+(i+1),version:"content-v1",approved:true,activities:[{id:"learn"+i,mode:"learning",maxPosition:10},{id:"build"+i,mode:"building",maxPosition:10},{id:"quiz"+i,mode:"quiz",questions:Array.from({length:5},(_,j)=>({id:"q"+j,prompt:"Question "+j,choices:["a","b","c","d"],correctIndex:0,explanation:"Review"}))}],variants:[{id:"robot"+i,registered:true}]}))};
async function fixture(t,{canonicalAdmin=false}={}){
 const dir=mkdtempSync(join(tmpdir(),"stem-shared-")),file=join(dir,"authority.sqlite");
 const open=()=>openDevAuthority({file,scope:"isolated-local-test"});let db=open(),other=open(),now=1000000,afterRead=async()=>{},unknown=false,seq=0;
 t.after(()=>{db.close();other.close();rmSync(dir,{recursive:true,force:true});});
 const write=async(store,fn)=>{const snap=await store.read();fn(snap.state);assert.equal((await store.compareAndSet(snap.version,snap.state)).status,"committed");};
 await write(db,s=>{
  s.students.push({id:"student-a",normalizedNickname:"fixture-a"},{id:"student-b",normalizedNickname:"fixture-b"});
  s.periods.push({id:"period-a",studentId:"student-a",status:"active",startAt:0,endAtExclusive:9000000,version:"p1"});
  s.attendance.push({id:"att-a",studentId:"student-a",periodId:"period-a",adminActorId:"staff"});
  s.grants.push({id:"grant-a",studentId:"student-a",membershipPeriodId:"period-a",attendanceId:"att-a",state:"active",startsAt:0,endsAt:8000000,deviceId:"device-a",version:"g1"});
  s.learningLedgers=[createLearningLedger("student-a","ledger-v1"),createLearningLedger("student-b","ledger-v1")];
  if(canonicalAdmin)s.catalogAssignments=[{studentId:"student-a",catalog}];
 });
 // Local harness adapter only; production must resolve real sessions and enforce time at transaction commit.
 const adminAuthority=()=>createAssessmentAuthority({store:db,clock:()=>now,resolveAdminSnapshot:actor=>actor==="staff"?{role:"admin",actorId:"staff",version:"admin-v1",canReadAssessments:true,canApproveFinalBuild:true}:null});
 const authority={async run(actor,op,fn,selector){
  if(canonicalAdmin&&op==="admin/final-build/decide")return adminAuthority().run(actor,op,fn,selector);
  const snap=await db.read(),s=snap.state,admin=actor==="staff",studentId=admin?s.learningLedgers.find(l=>l.builds.some(a=>a.id===selector?.attemptId))?.studentId:actor==="sibling"?"student-b":"student-a";
  const ledger=s.learningLedgers.find(x=>x.studentId===studentId),membership=s.periods.find(p=>p.studentId===studentId),grant=s.grants.find(g=>g.studentId===studentId),attendance=s.attendance.find(a=>a.id===grant?.attendanceId);
  const c={now,principal:admin?{role:"admin",actorId:"staff",version:"admin-v1"}:{role:"student",studentId,version:"student-v1"},ledger,membership,grant,deviceId:actor==="other-device"?"device-b":"device-a",attendanceVerified:!!attendance&&attendance.studentId===studentId&&attendance.periodId===membership?.id,canApproveFinalBuild:admin,catalog,verifiedEvidence:s.fixtureEvidence};
  const out=fn(c);await afterRead();if((await db.read()).version!==snap.version)return {status:"conflict"};
  if(!out.ledger)return {status:"read",result:out.result};
  s.learningLedgers=s.learningLedgers.map(x=>x.studentId===studentId?out.ledger:x);
  const saved=await db.compareAndSet(snap.version,s);if(saved.status!=="committed")return saved;
  if(unknown){unknown=false;return {status:"unknown"};}
  return {status:"committed",result:out.result};
 }};
 const svc=()=>createLearningService({authority,boundary:learningBoundary,isCommand,principalScope,newId:()=>"id"+(++seq),pick:()=>0,draftCheckpointApproved:true});
 const version=async()=> (await db.read()).state.learningLedgers[0].version;
 const cmd=async(op,input,expectedVersion,actor="student",requestId="req"+(++seq))=>svc().command(actor,op,{requestId,expectedVersion:expectedVersion??await version(),input});
 const evidence=async(mode)=>{const evidenceId="evidence-"+mode;await write(db,s=>{s.fixtureEvidence={id:evidenceId,studentId:"student-a",activityId:mode==="learning"?"learn0":"build0",level:1,contentVersion:"content-v1",mode,verified:true};});return svc().recordVerifiedActivity("student",evidenceId,await version());};
 return {svc,cmd,evidence,version,adminRead:actor=>adminAuthority().read(actor),adminStatus:(actor,requestId)=>adminAuthority().commandStatus(actor,requestId),reopen:()=>{db.close();db=open();},unknown:()=>{unknown=true;},after:f=>{afterRead=f;},revoke:()=>write(other,s=>{s.grants[0].state="revoked";s.grants[0].version="g2";}),expire:()=>{now=8000000;}};
}
test("shared SQLite authority persists checkpoint, answer, result, inspection and level unlock across reopen",async t=>{
 const f=await fixture(t);assert.equal((await f.cmd("learning/checkpoint",{resourceId:"learn0",position:7})).ok,true);
 const q=(await f.cmd("quiz/begin",{activityId:"quiz0"})).value;
 const saved=(await f.cmd("quiz/checkpoint",{attemptId:q.id,questionId:q.questions[0].id,choice:0},q.version)).value;
 f.reopen();assert.equal((await f.svc().resume("student")).value.quizzes[0].answers[q.questions[0].id],0);
 const answers=Object.fromEntries(q.questions.map(x=>[x.id,0]));assert.equal((await f.cmd("quiz/submit",{attemptId:q.id,answers},saved.version)).value.result.correctCount,5);
 assert.equal((await f.evidence("learning")).ok,true);assert.equal((await f.evidence("building")).ok,true);
 const a=(await f.cmd("final-build/begin",{level:1})).value;assert.equal(a.deadlineAt-a.startedAt,900000);
 const b=(await f.cmd("final-build/submit",{attemptId:a.id},a.version)).value;
 assert.equal((await f.cmd("admin/final-build/decide",{attemptId:a.id,decision:"pass",reason:"Inspected"},b.version,"staff")).ok,true);
 f.reopen();assert.equal((await f.svc().history("student")).value.currentLevel,2);assert.equal((await f.svc().history("sibling")).value.quizHistory.length,0);f.expire();
 assert.equal((await f.svc().resume("student")).ok,false);assert.equal((await f.svc().history("student")).value.quizHistory.length,1);
});
test("second SQLite connection revokes grant before write; stale learning CAS cannot persist",async t=>{
 const f=await fixture(t);f.after(async()=>{f.after(async()=>{});await f.revoke();});assert.equal((await f.cmd("learning/checkpoint",{resourceId:"learn0",position:6})).code,"CONFLICT");
 f.reopen();assert.equal((await f.svc().history("student")).value.resume.length,0);assert.equal((await f.svc().resume("other-device")).ok,false);
});
test("lost committed receipt survives SQLite reopen and exact replay deduplicates",async t=>{
 const f=await fixture(t),v=await f.version(),input={resourceId:"learn0",position:4};f.unknown();assert.equal((await f.cmd("learning/checkpoint",input,v,"student","same")).code,"RECONCILIATION_REQUIRED");f.reopen();assert.equal((await f.cmd("learning/checkpoint",input,v,"student","same")).ok,true);assert.equal((await f.cmd("learning/checkpoint",{...input,position:5},v,"student","same")).code,"CONFLICT");assert.equal((await f.svc().history("student")).value.resume.length,1);
});

test("actual backend assessment authority commits learning ledger approval and receipt in the same SQLite aggregate",async t=>{
 const f=await fixture(t,{canonicalAdmin:true});
 // This remains the existing fictional academic fixture, not the registration journey.
 assert.equal((await f.evidence("learning")).ok,true);assert.equal((await f.evidence("building")).ok,true);
 const q=(await f.cmd("quiz/begin",{activityId:"quiz0"})).value;
 assert.equal((await f.cmd("quiz/submit",{attemptId:q.id,answers:Object.fromEntries(q.questions.map(x=>[x.id,0]))},q.version)).value.result.passed,true);
 const build=async()=>{const a=(await f.cmd("final-build/begin",{level:1})).value;return (await f.cmd("final-build/submit",{attemptId:a.id},a.version)).value;};
 const first=await build();const reject={attemptId:first.id,decision:"fail",reason:"Fictional inspection"};
 assert.equal((await f.cmd("admin/final-build/decide",reject,first.version,"student")).code,"FORBIDDEN");
 assert.equal((await f.cmd("admin/final-build/decide",reject,first.version,"staff","decision-fail")).ok,true);
 assert.equal((await f.svc().history("student")).value.currentLevel,1);
 const next=await build();const rows=await f.adminRead("staff");assert.deepEqual(rows.value.rows.find(x=>x.id===next.id).allowedActions,["pass","fail"]);
 const approve={attemptId:next.id,decision:"pass",reason:"Fictional inspection"};
 const result=await f.cmd("admin/final-build/decide",approve,next.version,"staff","decision-pass");assert.equal(result.ok,true);
 f.reopen();const receipt=await f.adminStatus("staff","decision-pass");assert.equal(receipt.status,"committed");assert.equal(receipt.version,result.version);assert.equal(typeof receipt.auditRef,"string");
 assert.equal((await f.adminStatus("student","decision-pass")).status,"unconfirmed");
 assert.deepEqual(await f.cmd("admin/final-build/decide",approve,next.version,"staff","decision-pass"),result);
 assert.equal((await f.svc().history("student")).value.currentLevel,2);assert.equal((await f.svc().history("sibling")).value.currentLevel,1);
});
