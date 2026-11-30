// V2.1 learning ledger. Server only; no route, storage or competing grant lifecycle.
// authority.run(actor, operation, callback, selector) MUST resolve fresh principal/permissions,
// membership, attendance, device, grant, content and server time, then atomically
// commit the returned ledger with the same authority fence. No separate precheck/CAS.
// For reads it must also fence the returned projection. Unknown commit => reconcile.
// Selector is an untrusted locator only, never a principal or permission. For admin
// decisions resolve the target attempt via a verified unique index, then recheck its
// owning ledger within the same fence. Resolve evidence by evidenceId server-side.
// Authority must block unresolved command effects until a durable receipt is found.
// Supply the immutable curriculum assigned to this student, not a mutable latest pointer.
// Catalog and ledger are private immutable snapshots; never pass raw context to client.
import {selectQuiz,quizQuestions,gradeQuiz,FINAL_BUILD_MS} from "./v2-learning-rules.mjs";
import {randomUUID,randomInt} from "node:crypto";
import {safeWixReference} from "./v2-wix-document-policy.mjs";
import {projectAssignedCourse} from "./v2-assigned-course.mjs";
const clone=x=>JSON.parse(JSON.stringify(x));
const fail=code=>({ok:false,code});
const ok=value=>({ok:true,value});
// Carry the version and clock from the same fenced snapshot, not a later read.
const readOk=(context,value)=>({...ok(value),version:context.ledger.version,serverNow:context.now});
const token=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const level=x=>Number.isInteger(x)&&x>=1&&x<=6;
const exact=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const keys={"learning/checkpoint":["resourceId","position"],"quiz/begin":["activityId"],"quiz/submit":["attemptId","answers"],"final-build/begin":["level"],"final-build/submit":["attemptId"],"admin/final-build/decide":["attemptId","decision","reason"]};
const withDiagram=(q,original)=>["large-to-small","small-to-large"].includes(original?.diagram)?{...q,diagram:original.diagram}:q;
const safeQuestions=questions=>quizQuestions(questions).map((q,i)=>withDiagram(q,questions[i]));
const safeQuiz=a=>({id:a.id,activityId:a.activityId,level:a.level,version:a.version,state:a.state,...(a.state==="started"?{questions:safeQuestions(a.questions),...(a.draftAnswers?{answers:clone(a.draftAnswers)}:{})}:{result:clone(a.result)})});
const safeReference=v=>{if(v?.reference?.mode==="wix-link"){const reference=safeWixReference(v.reference);return reference&&typeof v.title==="string"?{title:v.title,reference}:{};}return v&&typeof v.title==="string"&&/^\/api\/dev\/j5\/pdf\/pdf-\d{4}$/.test(v.reference?.url)&&Number.isInteger(v.reference.page)&&v.reference.page>0&&v.reference.crop?{title:v.title,reference:{url:v.reference.url,page:v.reference.page,crop:{...v.reference.crop},sourceLimited:v.reference.sourceLimited===true}}:{};};
const safeBuild=a=>({id:a.id,level:a.level,variantId:a.variantId,version:a.version,state:a.state,startedAt:a.startedAt,deadlineAt:a.deadlineAt,submittedAt:a.submittedAt??null,...(a.state==="started"?safeReference(a):{})});
export function createLearningLedger(studentId,version){
 if(!token(studentId)||!token(version)||version==="absent")throw Error("INVALID_LEDGER");
 return {studentId,version,progress:[],quizzes:[],builds:[],completedLevels:[],commands:[],audit:[]};
}
// The assigned curriculum is an approved, immutable requirement snapshot per level.
// Require all three modes and exact activity IDs; do not infer missing requirements.
function requirements(catalog,l){
 const c=catalog?.levels?.find(x=>x.level===l);
 if(!c||c.approved!==true||!token(c.version)||!Array.isArray(c.activities)||!c.activities.length||c.activities.some(x=>!token(x.id)||!["learning","building","quiz"].includes(x.mode))||new Set(c.activities.map(x=>x.id)).size!==c.activities.length||!["learning","building","quiz"].every(m=>c.activities.some(x=>x.mode===m)))return null;
 return c;
}
function done(s,c,l){
 return c.activities.every(a=>s.progress.some(p=>p.activityId===a.id&&p.level===l&&p.contentVersion===c.version&&p.completed===true));
}
function current(s){
 let l=1;while(l<6&&s.completedLevels.some(x=>x.level===l))l++;return l;
}
function finishLevel(s,c,l,now){
 if(l!==current(s)||s.completedLevels.some(x=>x.level===l)||!done(s,c,l)||!s.builds.some(a=>a.level===l&&a.contentVersion===c.version&&a.state==="passed"&&token(a.approval?.actorId)))return;
 s.completedLevels.push({level:l,contentVersion:c.version,completedAt:now});
}
function mark(s,a,l,c,now,evidence,position=0){
 let p=s.progress.find(p=>p.level===l&&p.activityId===a.id&&p.contentVersion===c.version);
 if(!p){p={activityId:a.id,level:l,mode:a.mode,contentVersion:c.version,position:0,completed:false};s.progress.push(p);}
 p.position=Math.max(p.position,position);if(evidence&&!p.completed){p.completed=true;p.evidenceId=evidence;p.completedAt=now;}return p;
}
// Navigation hints are derived from the immutable assigned catalog and returned
// only by the active-grant read. They never authorize a route or PDF.
function navigation(s,cat,l,now,grantId){
 const route=a=>typeof a?.projectId==="string"&&/^[a-z0-9_-]{1,128}$/.test(a.projectId)?a.mode==="quiz"?"/quiz/"+a.projectId:"/practical/"+a.projectId+"?mode="+a.mode:null;
 const activities=(cat?.activities??[]).map(a=>{
  const p=s.progress.find(x=>x.level===l&&x.contentVersion===cat.version&&x.activityId===a.id);
  return {activityId:a.id,mode:a.mode,path:route(a),position:p?.position??0,completed:p?.completed===true};
 });
 const finalPath="/practical/level-"+l+"/final-build";
 const complete=s.completedLevels.some(x=>x.level===l);
 const ready=!!cat&&!complete&&done(s,cat,l);
 const active=s.builds.some(a=>a.level===l&&a.contentVersion===cat?.version&&(a.state==="awaiting-inspection"||a.grantId===grantId&&a.state==="started"&&now<=a.deadlineAt));
 const pendingQuiz=s.quizzes.find(a=>a.level===l&&a.contentVersion===cat?.version&&a.state==="started");
 const pendingPath=activities.find(a=>a.activityId===pendingQuiz?.activityId)?.path;
 const next=activities.find(a=>!a.completed&&a.path)?.path;
 return {activities,finalBuildPath:ready?finalPath:null,continuePath:complete?null:active?finalPath:pendingPath??next??(ready?finalPath:null)};
}
function projection(s,catalog){
 const unlocked=current(s);
 return {currentLevel:unlocked,levels:Array.from({length:6},(_,i)=>{const l=i+1,c=requirements(catalog,l),completed=s.completedLevels.find(x=>x.level===l);return {level:l,title:c?.title??"Level "+l,status:completed?"complete":l<=unlocked?"unlocked":"locked",completed:c?c.activities.filter(a=>s.progress.some(p=>p.level===l&&p.contentVersion===c.version&&p.activityId===a.id&&p.completed)).length:0,required:c?.activities.length??0};}),resume:s.progress.filter(p=>!p.completed).map(({activityId,level,position})=>({activityId,level,position})),quizHistory:s.quizzes.filter(a=>a.state==="submitted").map(a=>({attemptId:a.id,activityId:a.activityId,level:a.level,score:a.result.correctCount,passed:a.result.passed,submittedAt:a.submittedAt})),buildHistory:s.builds.map(a=>({level:a.level,variantId:a.variantId,state:a.state,submittedAt:a.submittedAt??null})),completedRobots:s.builds.filter(a=>a.state==="passed").map(a=>({level:a.level,variantId:a.variantId})).filter((a,i,all)=>all.findIndex(b=>b.level===a.level&&b.variantId===a.variantId)===i),achievements:[],progress:s.progress.map(({activityId,level,mode,contentVersion,position,completed})=>({activityId,level,mode,contentVersion,position,completed})),milestones:s.completedLevels.map(({level,contentVersion,completedAt})=>({level,contentVersion,completedAt}))};
}
export function createLearningService({authority,boundary,isCommand,principalScope,newId=randomUUID,pick=randomInt,draftCheckpointApproved=false,listDocuments=()=>[]}){
 if(typeof authority?.run!=="function"||typeof boundary!=="function"||typeof isCommand!=="function"||typeof principalScope!=="function")throw Error("AUTHORITY_REQUIRED");
 const access=c=>boundary({principal:c.principal,membership:c.membership,grant:c.grant,deviceId:c.deviceId,now:c.now})==="active"&&token(c.grant.attendanceId)&&c.attendanceVerified===true&&token(c.membership.version);
 const validContext=c=>integer(c?.now)&&token(c?.ledger?.studentId)&&token(c.ledger.version)&&c.ledger.version!=="absent";
 const version=()=>{const v=newId();if(!token(v)||v==="absent")throw Error("INVALID_VERSION");return v;};
 async function run(actor,op,fn,selector=null){
  try{const out=await authority.run(actor,op,fn,selector);return out?.status==="committed"||out?.status==="read"?out.result:out?.status==="conflict"?fail("CONFLICT"):fail("RECONCILIATION_REQUIRED");}catch{return fail("UNAVAILABLE");}
 }
 async function command(actor,op,cmd){
  const fields=op==="quiz/checkpoint"&&draftCheckpointApproved===true?["attemptId","questionId","choice"]:Object.hasOwn(keys,op)?keys[op]:null;
  if(!fields||!isCommand(cmd)||!exact(cmd.input,fields))return fail(op==="quiz/checkpoint"?"POLICY_PENDING":"INVALID_INPUT");
  return run(actor,op,c=>{
   if(!validContext(c))return {result:fail("UNAVAILABLE")};
   const admin=op==="admin/final-build/decide",p=principalScope(c.principal,admin?"admin":"student"),s=clone(c.ledger),i=cmd.input;
   if(!p||(!admin&&(p.studentId!==s.studentId||!access(c)))||(admin&&c.canApproveFinalBuild!==true))return {result:fail("FORBIDDEN")};
   const fingerprint=stable([cmd.expectedVersion,i]),scope=admin?p.actorId:p.studentId;
   const prior=s.commands.find(x=>x.scope===scope&&x.role===p.role&&x.op===op&&x.requestId===cmd.requestId);
   if(prior){
    if(prior.fingerprint!==fingerprint)return {result:fail("CONFLICT")};
    // A historical receipt must never disclose a Wix reference from an ended build
    // or another grant. Preserve the receipt version; omit the stale reference.
    const replay=clone(prior.result);
    if(op==="final-build/begin"&&replay.value?.reference?.mode==="wix-link"){
     const live=s.builds.find(x=>x.id===replay.value.id);
     if(!live||live.state!=="started"||live.grantId!==c.grant.id||c.now>live.deadlineAt){delete replay.value.reference;delete replay.value.title;}
    }
    return {result:replay};
   }
   let result,a,l,cat,activity;
   if(op==="learning/checkpoint"||op==="quiz/begin"){
    const resource=op==="quiz/begin"?i.activityId:i.resourceId;
    l=current(s);cat=requirements(c.catalog,l);activity=cat?.activities.find(x=>x.id===resource);
    if(!activity)return {result:fail("CONTENT_UNAVAILABLE")};
    if(cmd.expectedVersion!==s.version)return {result:fail("CONFLICT")};
    if(op==="learning/checkpoint"){
     if(!["learning","building"].includes(activity.mode)||!integer(i.position)||!integer(activity.maxPosition)||i.position>activity.maxPosition)return {result:fail("INVALID_INPUT")};
     const row=mark(s,activity,l,cat,c.now,null,i.position);result=ok({position:row.position});
    }else{
     if(activity.mode!=="quiz")return {result:fail("INVALID_INPUT")};
     if(s.quizzes.some(x=>x.activityId===activity.id&&x.state==="started"))return {result:fail("CONFLICT")};
     const selected=selectQuiz(activity.questions,pick);if(!selected.ok)return {result:fail("CONTENT_UNAVAILABLE")};
     a={id:version(),version:version(),activityId:activity.id,level:l,contentVersion:cat.version,questions:selected.questions,state:"started",startedAt:c.now};s.quizzes.push(a);result=ok(safeQuiz(a));
    }
   }else if(op==="quiz/submit"||op==="quiz/checkpoint"){
    a=s.quizzes.find(x=>x.id===i.attemptId);if(!a||a.state!=="started"||a.version!==cmd.expectedVersion||a.level!==current(s))return {result:fail("CONFLICT")};
    cat=requirements(c.catalog,a.level);activity=cat?.activities.find(x=>x.id===a.activityId&&x.mode==="quiz");
    if(!activity||cat.version!==a.contentVersion)return {result:fail("CONTENT_UNAVAILABLE")};
    if(op==="quiz/checkpoint"){
     if(!token(i.questionId)||!a.questions.some(q=>q.id===i.questionId)||!Number.isInteger(i.choice)||i.choice<0||i.choice>3)return {result:fail("INVALID_INPUT")};
     a.draftAnswers={...a.draftAnswers,[i.questionId]:i.choice};a.version=version();result=ok(safeQuiz(a));
    }else{
    const grade=gradeQuiz(a.questions,i.answers);if(!grade.ok)return {result:fail("INVALID_INPUT")};
    grade.review=grade.review.map((q,i)=>({...withDiagram(q,a.questions[i]),...(Number.isSafeInteger(a.questions[i].learningSlide)&&a.questions[i].learningSlide>0?{learningSlide:a.questions[i].learningSlide}:{})}));
    Object.assign(a,{state:"submitted",result:grade,submittedAt:c.now,version:version()});if(grade.passed)mark(s,activity,a.level,cat,c.now,a.id);
    result=ok(safeQuiz(a));
    }
   }else if(op==="final-build/begin"){
    l=i.level;cat=requirements(c.catalog,l);
    if(!level(l)||l!==current(s)||s.completedLevels.some(x=>x.level===l)||!cat||!done(s,cat,l))return {result:fail("LEVEL_LOCKED")};
    if(cmd.expectedVersion!==s.version||s.builds.some(x=>x.level===l&&((x.state==="started"&&c.now<=x.deadlineAt)||x.state==="awaiting-inspection")))return {result:fail("CONFLICT")};
    if(Math.min(c.grant.endsAt,c.membership.endAtExclusive)-c.now<FINAL_BUILD_MS)return {result:fail("POLICY_PENDING")};
    const pool=cat.variants;if(!Array.isArray(pool)||!pool.length||pool.some(v=>!token(v.id)||v.registered!==true)||new Set(pool.map(v=>v.id)).size!==pool.length)return {result:fail("CONTENT_UNAVAILABLE")};
    const n=pick(pool.length);if(!integer(n)||n>=pool.length)return {result:fail("UNAVAILABLE")};
    for(const old of s.builds.filter(x=>x.level===l&&x.state==="started")){old.state="expired";old.version=version();}
    a={id:version(),version:version(),level:l,contentVersion:cat.version,variantId:pool[n].id,...safeReference(pool[n]),grantId:c.grant.id,state:"started",startedAt:c.now,deadlineAt:c.now+FINAL_BUILD_MS};s.builds.push(a);result=ok(safeBuild(a));
   }else{
    a=s.builds.find(x=>x.id===i.attemptId);if(!a||a.version!==cmd.expectedVersion)return {result:fail("CONFLICT")};
    if(op==="final-build/submit"){
     if(a.state!=="started"||a.grantId!==c.grant.id||a.deadlineAt!==a.startedAt+FINAL_BUILD_MS||c.now<a.startedAt||c.now>a.deadlineAt)return {result:fail("CONFLICT")};
     Object.assign(a,{state:"awaiting-inspection",submittedAt:c.now,version:version()});
    }else{
     if(a.state!=="awaiting-inspection"||!["pass","fail"].includes(i.decision)||typeof i.reason!=="string"||!i.reason.trim()||i.reason.length>500||!integer(a.submittedAt)||a.submittedAt<a.startedAt||a.submittedAt>a.deadlineAt||c.now<a.submittedAt)return {result:fail("INVALID_INPUT")};
     cat=requirements(c.catalog,a.level);if(!cat||cat.version!==a.contentVersion)return {result:fail("CONTENT_UNAVAILABLE")};
     Object.assign(a,{state:i.decision==="pass"?"passed":"failed",approval:{actorId:p.actorId,reason:i.reason,at:c.now},version:version()});finishLevel(s,cat,a.level,c.now);
    }result=ok(safeBuild(a));
   }
   s.version=version();result.version=s.version;
   // Student command receipt and audit are committed in the same ledger CAS.
   // Admin inspection keeps the centre authority's existing outer audit receipt.
   const auditRef=admin?null:version();
   if(!admin){if(s.audit.some(a=>a.auditRef===auditRef))return {result:fail("UNAVAILABLE")};result.auditRef=auditRef;}
   s.commands.push({scope,role:p.role,op,requestId:cmd.requestId,fingerprint,result:clone(result)});
   s.audit.push({scope,role:p.role,op,requestId:cmd.requestId,at:c.now,...(admin?{}:{auditRef,version:s.version})});
   return {result,ledger:s};
  },op==="admin/final-build/decide"?{attemptId:cmd.input.attemptId}:null);
 }
 // Called only by an authorized server evidence producer, never a browser command.
 async function recordVerifiedActivity(actor,evidenceId,expectedVersion){
  if(!token(evidenceId)||!token(expectedVersion))return fail("INVALID_INPUT");
  return run(actor,"internal/verified-activity",c=>{
   if(!validContext(c)||!access(c)||c.principal.studentId!==c.ledger.studentId)return {result:fail("FORBIDDEN")};
   const s=clone(c.ledger),e=c.verifiedEvidence,l=current(s),cat=requirements(c.catalog,l),a=cat?.activities.find(x=>x.id===e?.activityId);
   if(!e||e.id!==evidenceId||e.studentId!==s.studentId||e.level!==l||e.contentVersion!==cat?.version||e.verified!==true||!a||!["learning","building"].includes(a.mode)||e.mode!==a.mode)return {result:fail("FORBIDDEN")};
   if(s.progress.some(x=>x.level===l&&x.activityId===a.id&&x.contentVersion===cat.version&&x.completed))return {result:ok({completed:true})};
   if(s.version!==expectedVersion)return {result:fail("CONFLICT")};
   mark(s,a,l,cat,c.now,e.id);s.version=version();s.audit.push({op:"internal/verified-activity",evidenceId:e.id,at:c.now});return {result:ok({completed:true,version:s.version}),ledger:s};
  },{evidenceId});
 }
 async function history(actor){return run(actor,"history",c=>{const p=principalScope(c.principal,"student");return {result:validContext(c)&&p?.studentId===c.ledger.studentId?readOk(c,projection(c.ledger,c.catalog)):fail("FORBIDDEN")};});}
 async function quizReview(actor,attemptId){if(!token(attemptId))return fail("INVALID_INPUT");return run(actor,"history",c=>{const p=principalScope(c.principal,"student");if(!validContext(c)||p?.studentId!==c.ledger.studentId)return {result:fail("FORBIDDEN")};const a=c.ledger.quizzes.find(x=>x.id===attemptId&&x.state==="submitted");return {result:a?readOk(c,safeQuiz(a)):fail("CONTENT_UNAVAILABLE")};});}
 async function resume(actor,requestedLevel){if(requestedLevel!==undefined&&!level(requestedLevel))return fail("INVALID_INPUT");return run(actor,"resume",c=>{const p=principalScope(c.principal,"student");if(!validContext(c)||p?.studentId!==c.ledger.studentId||!access(c))return {result:fail("FORBIDDEN")};const s=c.ledger,unlocked=current(s),l=requestedLevel??unlocked;if(l>unlocked)return {result:fail("LEVEL_LOCKED")};const cat=requirements(c.catalog,l);if(!cat)return {result:fail("CONTENT_UNAVAILABLE")};return {result:readOk(c,{studentId:s.studentId,level:l,currentLevel:unlocked,version:s.version,serverNow:c.now,endsAt:Math.min(c.grant.endsAt,c.membership.endAtExclusive),navigation:navigation(s,cat,l,c.now,c.grant.id),quizzes:s.quizzes.filter(a=>a.state==="started"&&a.level===l&&a.contentVersion===cat.version).map(safeQuiz),builds:s.builds.filter(a=>a.level===l&&a.contentVersion===cat.version&&(a.state==="awaiting-inspection"||a.grantId===c.grant.id&&a.state==="started"&&c.now<=a.deadlineAt)).map(safeBuild)})};});}
 // Existing course route and PDF transport consume this decision, never a browser clock.
 async function authorizeCourse(actor,resource,resolveResource){
  return run(actor,"course/read",c=>{
   const p=principalScope(c.principal,"student");
   if(!validContext(c)||p?.studentId!==c.ledger.studentId||!access(c))return {result:fail("FORBIDDEN")};
   const route=resolveResource(resource);
   if(!route||!level(route.level)||route.level>current(c.ledger))return {result:fail("LEVEL_LOCKED")};
   const cat=requirements(c.catalog,route.level);
   if(!cat)return {result:fail("CONTENT_UNAVAILABLE")};
   // Real classified routes must match the immutable assigned activities. Level-only
   // fixture resolutions retain their old envelope, but cannot render course content.
   const course=route.location===undefined?null:projectAssignedCourse({route,catalog:cat,canEnterFinalBuild:navigation(c.ledger,cat,route.level,c.now,c.grant.id).finalBuildPath!==null,listDocuments});
   if(route.location!==undefined&&!course)return {result:fail("CONTENT_UNAVAILABLE")};
   return {result:readOk(c,{validUntil:Math.min(c.grant.endsAt,c.membership.endAtExclusive),serverNow:c.now,...(course?{course}:{})})};
  });
 }
 // Read-only recovery uses the existing same-student history fence, not command replay.
 // Missing, legacy, ambiguous or unfenced evidence is never proof of non-commit.
 async function commandStatus(actor,operation,requestId){
  const unconfirmed={status:"unconfirmed"};
  if(!token(requestId)||requestId==="absent"||!(Object.hasOwn(keys,operation)&&operation!=="admin/final-build/decide"||operation==="quiz/checkpoint"))return unconfirmed;
  const result=await run(actor,"history",c=>{
   const p=principalScope(c.principal,"student"),s=c.ledger;
   if(!validContext(c)||p?.studentId!==s.studentId)return {result:fail("FORBIDDEN")};
   const matches=x=>x.scope===p.studentId&&x.role==="student"&&x.op===operation&&x.requestId===requestId;
   const receipts=s.commands.filter(matches),audits=s.audit.filter(matches),r=receipts[0]?.result,a=audits[0];
   if(receipts.length!==1||audits.length!==1||r?.ok!==true||!token(r.version)||r.version==="absent"||!token(r.auditRef)||r.auditRef==="absent"||a.auditRef!==r.auditRef||a.version!==r.version||!integer(a.at)||a.at>c.now||s.audit.filter(x=>x.auditRef===r.auditRef).length!==1)return {result:ok(unconfirmed)};
   return {result:ok({status:"committed",version:r.version,auditRef:r.auditRef})};
  });
  return result?.ok===true&&result.value?.status==="committed"?result.value:unconfirmed;
 }
 return {command,commandStatus,recordVerifiedActivity,history,quizReview,resume,authorizeCourse};
}
