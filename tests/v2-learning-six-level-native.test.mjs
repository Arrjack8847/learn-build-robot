import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createLearningLedger,createLearningService} from '../scripts/j12345/v2-learning-ledger.mjs';
import {credentialPlan,rewardPlan} from '../scripts/j12345/v2-learning-rewards.mjs';

// Actual SQLite transactions with explicitly fictional centre authority and curriculum.
// Not the production store, real catalog, physical inspection, or provider acceptance.
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE ledger (id TEXT PRIMARY KEY, version TEXT NOT NULL, body TEXT NOT NULL)');
 const initial=createLearningLedger('student-a','v0');db.prepare('INSERT INTO ledger VALUES(?,?,?)').run(initial.studentId,initial.version,JSON.stringify(initial));
 let now=1000000,endsAt=90000000,memberEnd=90000000,revoked=false,evidence=null,seq=0,denyAdmin=false,conflict=false,lost=false;
 const catalog={levels:Array.from({length:6},(_,i)=>{const level=i+1,projectId='robot-'+level;return {level,approved:true,title:'Level '+level,version:'catalog-'+level,activities:[{id:'learn-'+level,mode:'learning',projectId,maxPosition:10},{id:'build-'+level,mode:'building',projectId,maxPosition:10},{id:'quiz-'+level,mode:'quiz',projectId,questions:Array.from({length:8},(_,j)=>({id:'q'+j,prompt:'Question '+j,choices:['a','b','c','d'],correctIndex:0,explanation:'Review'}))}],variants:[{id:'variant-'+level,registered:true,title:'Robot '+level,reference:{mode:'wix-link',url:'https://fe3fa828-9f74-45e8-97f7-8d00cbb7fba0.usrfiles.com/ugd/robot_'+level+'.pdf',page:1,crop:{x:0,y:0,width:1,height:1},sourceLimited:true}}]};})};
 const read=()=>JSON.parse(db.prepare('SELECT body FROM ledger WHERE id=?').get('student-a').body);
 const authority={async run(actor,op,fn,selector){
  db.exec('BEGIN IMMEDIATE');
  try{
   const row=read(),principal=actor==='admin'?{role:'admin',actorId:'staff-a'}:{role:'student',studentId:actor==='sibling'?'student-b':'student-a'};
   const ctx={ledger:row,principal,now,catalog,membership:{id:'period',studentId:'student-a',status:'active',startAt:0,endAtExclusive:memberEnd,version:'m1'},grant:{id:'grant',studentId:'student-a',membershipPeriodId:'period',attendanceId:'att',version:'g1',state:revoked?'revoked':'active',startsAt:0,endsAt,deviceId:'device'},deviceId:'device',attendanceVerified:true,canApproveFinalBuild:actor==='admin'&&!denyAdmin,verifiedEvidence:selector?.evidenceId===evidence?.id?evidence:null};
   const out=fn(ctx);
   if(conflict){conflict=false;db.exec('ROLLBACK');return {status:'conflict'};}
   if(out.ledger){const changed=db.prepare('UPDATE ledger SET body=?,version=? WHERE id=? AND version=?').run(JSON.stringify(out.ledger),out.ledger.version,row.studentId,row.version);assert.equal(changed.changes,1);}
   db.exec('COMMIT');if(lost&&out.ledger){lost=false;return {status:'unconfirmed'};}return {status:out.ledger?'committed':'read',result:out.result};
  }catch(error){db.exec('ROLLBACK');throw error;}
 }};
 const boundary=({principal,membership,grant,deviceId,now})=>principal.role==='student'&&principal.studentId===membership.studentId&&grant.studentId===principal.studentId&&grant.membershipPeriodId===membership.id&&membership.status==='active'&&membership.startAt<=now&&now<membership.endAtExclusive&&grant.state==='active'&&grant.startsAt<=now&&now<grant.endsAt&&grant.deviceId===deviceId?'active':'unavailable';
 const service=()=>createLearningService({authority,boundary,isCommand:c=>typeof c?.requestId==='string'&&typeof c?.expectedVersion==='string'&&!!c?.input,principalScope:(p,role)=>p.role===role?p:null,newId:()=>'id'+(++seq),pick:()=>0});
 const cmd=(op,input,expectedVersion=read().version,actor='student',requestId='req'+(++seq))=>service().command(actor,op,{input,expectedVersion,requestId});
 const mark=async(level,mode)=>{evidence={id:'ev-'+level+'-'+mode,studentId:'student-a',level,activityId:(mode==='learning'?'learn-':'build-')+level,mode,contentVersion:'catalog-'+level,verified:true};return service().recordVerifiedActivity('student',evidence.id,read().version);};
 const quiz=async(level,wrong=0)=>{const start=await cmd('quiz/begin',{activityId:'quiz-'+level});assert.equal(start.ok,true);const q=start.value;assert.equal(JSON.stringify(q).includes('correctIndex'),false);assert.equal(JSON.stringify(q).includes('explanation'),false);assert.equal((await service().quizReview('student',q.id)).ok,false);const answers=Object.fromEntries(q.questions.map((x,i)=>[x.id,i<wrong?1:0]));return (await cmd('quiz/submit',{attemptId:q.id,answers},q.version)).value;};
 const prepare=async level=>{assert.equal((await mark(level,'learning')).ok,true);assert.equal((await mark(level,'building')).ok,true);assert.equal((await quiz(level)).result.passed,true);};
 const build=async level=>{const r=await cmd('final-build/begin',{level});assert.equal(r.ok,true);assert.equal(r.value.deadlineAt-r.value.startedAt,900000);return r.value;};
 const submit=a=>cmd('final-build/submit',{attemptId:a.id},a.version);
 const decide=(a,decision='pass',actor='admin')=>cmd('admin/final-build/decide',{attemptId:a.id,decision,reason:'Fictional physical inspection'},a.version,actor);
 return {catalog,read,service,cmd,mark,quiz,prepare,build,submit,decide,at:v=>{now=v;},expireGrant:()=>{endsAt=now;},expireMembership:()=>{memberEnd=now;},revoke:()=>{revoked=true;},denyAdmin:()=>{denyAdmin=true;},conflict:()=>{conflict=true;},loseReply:()=>{lost=true;},editLedger:edit=>{const row=read();edit(row);db.prepare('UPDATE ledger SET body=? WHERE id=?').run(JSON.stringify(row),row.studentId);}};
}
test('six sequential levels persist through native SQLite; completed Level 6 cannot begin another Final Build',async t=>{
 const f=fixture(t);
 for(let l=1;l<=6;l++){
  assert.equal((await f.service().history('student')).value.currentLevel,l);
  assert.equal((await f.cmd('final-build/begin',{level:l})).code,'LEVEL_LOCKED');
  if(l<6)assert.equal((await f.service().resume('student',l+1)).code,'LEVEL_LOCKED');
  await f.prepare(l);const a=await f.build(l);f.at(a.deadlineAt);const b=(await f.submit(a)).value;
  assert.equal(b.state,'awaiting-inspection');assert.equal(b.reference,undefined);
  assert.equal((await f.decide(b,'pass','student')).ok,false);
  assert.equal((await f.decide(b)).ok,true);
  assert.equal((await f.service().history('student')).value.levels[l-1].status,'complete');
 }
 const before=f.read();assert.equal(before.completedLevels.length,6);assert.equal(before.builds.length,6);
 assert.equal((await f.cmd('final-build/begin',{level:6})).code,'LEVEL_LOCKED');assert.deepEqual(f.read(),before);
 const r=await f.service().resume('student',6);assert.equal(r.value.navigation.finalBuildPath,null);assert.equal(r.value.navigation.continuePath,null);
 assert.deepEqual((await f.service().history('student')).value.achievements,[]);
});
test('failed quiz and physical assessment permit retry, never self-unlock; SQLite conflict rolls back',async t=>{
 const f=fixture(t);await f.mark(1,'learning');await f.mark(1,'building');
 assert.equal((await f.quiz(1,2)).result.passed,false);assert.equal((await f.cmd('final-build/begin',{level:1})).code,'LEVEL_LOCKED');
 assert.equal((await f.quiz(1,1)).result.passed,true);const a=await f.build(1),b=(await f.submit(a)).value;
 const before=f.read();f.conflict();assert.equal((await f.decide(b)).code,'CONFLICT');assert.deepEqual(f.read(),before);
 assert.equal((await f.decide(b,'fail')).value.state,'failed');assert.equal((await f.service().history('student')).value.currentLevel,1);
 const c=await f.build(1),d=(await f.submit(c)).value;assert.notEqual(c.id,a.id);f.denyAdmin();assert.equal((await f.decide(d)).ok,false);assert.equal(f.read().completedLevels.length,0);
});
test('expired grants and memberships deny reference/resume and submissions while private submitted history remains',async t=>{
 for(const expire of ['expireGrant','expireMembership','revoke']){
  const f=fixture(t);await f.prepare(1);const a=await f.build(1);assert.equal(a.reference.mode,'wix-link');const q=f.read().quizzes[0];f[expire]();const before=f.read();
  assert.equal((await f.service().resume('student')).ok,false);assert.equal((await f.submit(a)).ok,false);assert.deepEqual(f.read(),before);
  assert.equal((await f.service().quizReview('student',q.id)).value.result.passed,true);assert.equal((await f.service().quizReview('sibling',q.id)).ok,false);assert.equal((await f.service().history('sibling')).ok,false);
  assert.equal(JSON.stringify((await f.service().history('student')).value).includes('.pdf'),false);
 }
});
test('trusted learning evidence, assigned mode and certificate policy gates remain fail closed',async t=>{
 const f=fixture(t),route=(kind,fields)=>({kind,level:1,location:{kind,scope:'protected',...fields}}),auth=r=>f.service().authorizeCourse('student','fixture',()=>r);
 assert.equal((await auth(route('activity',{projectId:'robot-1',mode:'learning'}))).ok,true);
 assert.equal((await auth(route('activity',{projectId:'robot-2',mode:'building'}))).ok,false);
 assert.equal((await f.cmd('learning/checkpoint',{resourceId:'learn-1',position:10,completed:true})).ok,false);
 assert.equal((await f.service().recordVerifiedActivity('student','invented',f.read().version)).ok,false);
 assert.equal((await f.cmd('learning/checkpoint',{resourceId:'learn-1',position:10})).ok,true);assert.equal(f.read().progress[0].completed,false);
 assert.equal((await f.mark(1,'learning')).ok,true);assert.equal(f.read().progress[0].completed,true);
 assert.equal(credentialPlan({achievement:{id:'award-a',studentId:'student-a',verified:true}}).code,'POLICY_PENDING');assert.equal(rewardPlan({event:{id:'ev',studentId:'student-a',verified:true}}).code,'POLICY_PENDING');
});

test('lost committed quiz response is recovered by read-only receipt after expiry without replay or answer disclosure',async t=>{
 const f=fixture(t),begin=await f.cmd('quiz/begin',{activityId:'quiz-1'}),q=begin.value;
 const answers=Object.fromEntries(q.questions.map(x=>[x.id,0]));f.loseReply();
 assert.equal((await f.cmd('quiz/submit',{attemptId:q.id,answers},q.version,'student','lost-grade')).code,'RECONCILIATION_REQUIRED');
 const before=f.read(),receipt=before.commands.find(x=>x.requestId==='lost-grade');f.expireGrant();
 const status=await f.service().commandStatus('student','quiz/submit','lost-grade');
 assert.deepEqual(status,{status:'committed',version:receipt.result.version,auditRef:receipt.result.auditRef});
 assert.deepEqual(Object.keys(status).sort(),['auditRef','status','version']);assert.deepEqual(f.read(),before);
 assert.equal((await f.service().quizReview('student',q.id)).value.result.correctCount,5);
 assert.deepEqual(await f.service().commandStatus('sibling','quiz/submit','lost-grade'),{status:'unconfirmed'});
 assert.deepEqual(await f.service().commandStatus('admin','quiz/submit','lost-grade'),{status:'unconfirmed'});
 assert.deepEqual(await f.service().commandStatus('student','quiz/begin','lost-grade'),{status:'unconfirmed'});
});
test('lost Final Build receipt is minimal and status cannot redisclose its Wix reference after grant revocation',async t=>{
 const f=fixture(t);await f.prepare(1);f.loseReply();assert.equal((await f.cmd('final-build/begin',{level:1},f.read().version,'student','lost-build')).code,'RECONCILIATION_REQUIRED');
 const before=f.read();assert.equal(before.builds.length,1);assert.match(before.commands.at(-1).result.value.reference.url,/\.pdf$/);f.revoke();
 const status=await f.service().commandStatus('student','final-build/begin','lost-build');assert.equal(status.status,'committed');assert.deepEqual(Object.keys(status).sort(),['auditRef','status','version']);assert.deepEqual(f.read(),before);
 assert.equal((await f.service().resume('student')).ok,false);assert.equal(JSON.stringify(status).includes('.pdf'),false);
});
test('missing or inconsistent audit and duplicate receipts never clear uncertain academic operations',async t=>{
 const f=fixture(t),r=await f.cmd('learning/checkpoint',{resourceId:'learn-1',position:3},f.read().version,'student','checkpoint');assert.equal(r.ok,true);
 const read=()=>f.service().commandStatus('student','learning/checkpoint','checkpoint');const original=f.read();
 assert.deepEqual(await read(),{status:'committed',version:r.version,auditRef:r.auditRef});
 for(const corrupt of [s=>{s.audit=[];},s=>{s.audit[0].version='wrong';},s=>{s.audit[0].auditRef='wrong';},s=>{s.commands.push(s.commands[0]);},s=>{s.audit.push(s.audit[0]);},s=>{delete s.commands[0].result.auditRef;delete s.audit[0].auditRef;},s=>{s.audit[0].at=99999999;}]){
  f.editLedger(s=>{Object.assign(s,structuredClone(original));corrupt(s);});const before=f.read();assert.deepEqual(await read(),{status:'unconfirmed'});assert.deepEqual(f.read(),before);
 }
 f.editLedger(s=>Object.assign(s,structuredClone(original)));f.conflict();assert.deepEqual(await read(),{status:'unconfirmed'});
 assert.deepEqual(await f.service().commandStatus('student','admin/final-build/decide','checkpoint'),{status:'unconfirmed'});
});
test('rolled-back command leaves no receipt and a later valid status read cannot create one',async t=>{
 const f=fixture(t);f.conflict();const before=f.read();assert.equal((await f.cmd('learning/checkpoint',{resourceId:'learn-1',position:1},before.version,'student','rolled-back')).code,'CONFLICT');
 assert.deepEqual(await f.service().commandStatus('student','learning/checkpoint','rolled-back'),{status:'unconfirmed'});assert.deepEqual(f.read(),before);
});
