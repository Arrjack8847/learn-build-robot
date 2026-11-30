import {useCallback,useEffect,useRef,useState} from "react";
import {StudentHome,NicknameSignIn,RegistrationStatus,type StudentView,type StudentAdapter} from "./StudentExperience";
import {mapDashboard} from "./canonical-student";
import {Onboarding,type OnboardingAdapter} from "./JourneyPanels";
import {accountError} from "./account-ui.mjs";
import {projectAcademicHistory,projectAcademicResume} from "./academic-ui.mjs";
import {createAcademicClient,courseFence,documentFence,projectQuizReview} from "./academic-client.mjs";
import {createNotificationClient,type PreferenceView} from "./notification-client.mjs";
import type {PreferenceActions} from "./NotificationPreferences";
import type {AcademicBindings,AcademicActions} from "./AcademicWorkspace";
import {ParentPinRecovery} from "./ParentPinRecovery";
import {CanonicalParentVerification,CanonicalParentRecovery} from "./CanonicalParentEntry";
import type {RecoveryView} from "./account-ui.mjs";
import {createStudentClient,combineReads,type Operation} from "./student-api.mjs";
import type {SafeGrant} from "../../../lib/v2/read-contracts.mjs";
type View={student:StudentView;grant:SafeGrant|null};
type Screen={kind:"loading"|"failed"|"signed-out"}|{kind:"ready";view:View};
// Master owns route activation and protected catalog navigation. This component
// is deliberately unmounted until those gates are authorized; no query-string activation.
export function ConnectedStudent({openProtectedLearning,openParentHelp,academic,qaTransport,notificationsEnabled=false}:{openProtectedLearning?:(level:number)=>Promise<void>;openParentHelp?:()=>void;academic?:AcademicBindings;qaTransport?:typeof fetch;notificationsEnabled?:boolean}){
 // Explicitly injected private QA transport is never promoted to verified.
 const mode=qaTransport?"isolated-fixture":"verified",expectedSource=qaTransport?"fixture":"verified";
 const journalKey=qaTransport?"bsr.v2.qa.pending-command":"bsr.v2.pending-command";
 const [client]=useState(()=>createStudentClient(qaTransport,undefined,{
  read:()=>window.sessionStorage.getItem(journalKey),
  write:value=>{if(value===null)window.sessionStorage.removeItem(journalKey);else window.sessionStorage.setItem(journalKey,value);}
 },mode));
 const [academicClient]=useState(()=>createAcademicClient(qaTransport,mode));
 const [notificationClient]=useState(()=>createNotificationClient(qaTransport,mode));
 const [screen,setScreen]=useState<Screen>({kind:"loading"});
 const [notice,setNotice]=useState("");
 const epoch=useRef(0),controller=useRef<AbortController|null>(null),signingOut=useRef(false),actionLock=useRef(false);
 const refresh=useCallback(async()=>{
  if(signingOut.current)return;
  const n=++epoch.current;controller.current?.abort();const c=new AbortController();controller.current=c;
  const current=()=>n===epoch.current&&!c.signal.aborted&&!signingOut.current;
  try{
   const dashboard=await client.read("student/dashboard",c.signal);
   if(!current())return;
   if(!dashboard.ok){setNotice(accountError(dashboard.code));setScreen({kind:dashboard.code==="UNAUTHENTICATED"?"signed-out":"failed"});return;}
   if(dashboard.source!==expectedSource){setScreen({kind:"failed"});return;}
   const [slots,grant]=await Promise.all([client.read("booking/slots",c.signal).catch(()=>null),client.read("learning/grant",c.signal).catch(()=>null)]);
   // Recheck authenticated dashboard identity/version after supplemental reads.
   const final=await client.read("student/dashboard",c.signal);
   if(!current())return;
   if(!final.ok||final.source!==expectedSource||final.value.studentId!==dashboard.value.studentId||final.version!==dashboard.version||final.value.grantStatus!==dashboard.value.grantStatus){setScreen({kind:"failed"});return;}
   const student=mapDashboard(final,final.value.studentId),supplement=combineReads(dashboard,slots,grant,mode);
   if(!student||!supplement){setScreen({kind:"failed"});return;}
   student.slots=supplement.slots;
   student.grant=supplement.grantStatus;
   // Latest server timestamp anchors countdown; a stale deadline is never revived.
   if(supplement.grant&&supplement.grant.endsAt>final.serverNow){
    student.grantProjection={studentId:student.studentId,state:supplement.grantStatus,endsAt:supplement.grant.endsAt,version:supplement.grant.version};
   }else if(student.grant==="active"||student.grant==="authorized"){student.grant="expired";}
   setScreen({kind:"ready",view:{student,grant:student.grantProjection?supplement.grant:null}});
  }catch{if(current())setScreen({kind:"failed"});}
 },[client,mode,expectedSource]);
 useEffect(()=>{void refresh();const onFocus=()=>{if(document.visibilityState==="visible"){setScreen({kind:"loading"});void refresh();}};const timer=window.setInterval(()=>{if(document.visibilityState==="visible"&&!actionLock.current)void refresh();},15000);window.addEventListener("focus",onFocus);document.addEventListener("visibilitychange",onFocus);return()=>{epoch.current++;controller.current?.abort();window.clearInterval(timer);window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onFocus);};},[refresh]);
 async function signIn({nickname,pin}:{nickname:string;pin:string}){
  signingOut.current=false;
  const r=await client.signIn(nickname,pin);
  if(!r.ok||r.source!==expectedSource||r.value.status!=="signed-in")return false;
  await refresh();return true;
 }
 async function signOut(){
  signingOut.current=true;epoch.current++;controller.current?.abort();setScreen({kind:"loading"});
  try{const r=await client.signOut();if(!r.ok||r.source!==expectedSource||r.value.status!=="signed-out")throw Error("UNCONFIRMED");setNotice("");setScreen({kind:"signed-out"});}
  catch{setNotice("Sign-out unconfirmed. Your private dashboard is hidden.");setScreen({kind:"failed"});}
 }
 async function mutate(operation:Operation,id:string,version:string){
  if(actionLock.current||signingOut.current||client.journalState()!=="ready")throw Error("RECONCILIATION_REQUIRED");
  actionLock.current=true;setNotice("");
  try{const result=await client.command(operation,id,version);if(result.status!=="committed"){setNotice(result.status==="conflict"?"Availability changed. Refresh before trying again.":"Request not confirmed. Check status before any further changes.");throw Error(result.status);}await refresh();}
  catch(error){if(client.journalState()!=="ready")setNotice("Request recovery required. Changes remain locked until the server confirms status.");throw error;}
  finally{actionLock.current=false;}
 }
 async function reconcile(){
  for(const record of client.pending()){try{await client.reconcile(record.requestId);}catch{}}
  setNotice(client.journalState()!=="ready"?"The previous request is still unconfirmed. Contact the centre before retrying.":"Previous request confirmed. Your account has been refreshed.");
  await refresh();
 }
 if(screen.kind==="signed-out")return <main className="mx-auto max-w-lg p-4"><NicknameSignIn signIn={signIn} {...(openParentHelp?{onParentHelp:openParentHelp}:{})}/></main>;
 if(screen.kind!=="ready")return <main className="mx-auto max-w-lg space-y-3 p-4"><p role="status">{screen.kind==="loading"?"Loading your student account…":notice||"Student service unavailable. No private data has been loaded."}</p>{screen.kind==="failed"&&<button type="button" className="rounded-xl border p-3 font-bold" onClick={()=>void(signingOut.current?signOut():refresh())}>{signingOut.current?"Retry sign out":"Retry connection"}</button>}</main>;
 const {student,grant}=screen.view;
 const recovery=client.journalState();
 // Read through injected canonical bindings only. Dashboard snapshots fence
 // identity and aggregate version; ledger and aggregate versions are distinct.
 async function academicSnapshot(signal:AbortSignal,requestedLevel?:number,intent?:{path:string;documentId?:string;coursePath?:string}|{attemptId:string}){
  if(!academic||signingOut.current||signal.aborted)throw Error("FORBIDDEN");
  const before=await client.read("student/dashboard",signal);
  if(!before.ok||before.source!==expectedSource||before.value.studentId!==student.studentId)throw Error("UNAUTHENTICATED");
  const grantReply=requestedLevel===undefined?null:await client.read("learning/grant",signal);
  const reply=requestedLevel===undefined?await academicClient.history(signal):await academicClient.resume(requestedLevel,signal);
  const initialView=mapDashboard(before,student.studentId);if(!initialView)throw Error("UNAVAILABLE");
  const initialHistory=requestedLevel===undefined?projectAcademicHistory(reply,before.source,initialView):null;
  if(intent&&"attemptId" in intent&&!initialHistory?.quizHistory.some(q=>q.attemptId===intent.attemptId))throw Error("FORBIDDEN");
  const selected=intent&&"path" in intent?(intent.documentId&&intent.coursePath?await academicClient.documentAccess(intent.coursePath,intent.documentId,signal):await academicClient.courseAccess(intent.path,signal)):intent&&"attemptId" in intent?await academicClient.quizReview(intent.attemptId,signal):null;
  const after=await client.read("student/dashboard",signal);
  const received=performance.now();
  if(signal.aborted||signingOut.current||!after.ok||after.source!==before.source||after.value.studentId!==before.value.studentId||after.version!==before.version||after.value.grantStatus!==before.value.grantStatus)throw Error("CONFLICT");
  const view=mapDashboard(before,student.studentId);if(!view)throw Error("UNAVAILABLE");
  const at=(reply as {serverNow?:unknown})?.serverNow;
  if(typeof at!=="number"||at>after.serverNow)throw Error("UNAVAILABLE");
  if(requestedLevel===undefined){
   const history=projectAcademicHistory(reply,before.source,view);
   const listed=intent&&"attemptId" in intent?history?.quizHistory.find(q=>q.attemptId===intent.attemptId):undefined;
   const review=listed&&selected?.version===reply.version?projectQuizReview(selected,before.source,listed,reply.serverNow,after.serverNow):null;
   return {history,resume:null,review,document:null};
  }
  const supplement=combineReads(before,null,grantReply,mode);
  if(!supplement?.grant||supplement.grantStatus!=="active"||after.serverNow>=supplement.grant.endsAt)throw Error("GRANT_EXPIRED");
  view.grant=supplement.grantStatus;
  const n=projectAcademicResume(reply,before.source,view,requestedLevel,supplement.grant.endsAt);
  if(!n||n.endsAt<=after.serverNow)throw Error("GRANT_EXPIRED");
  if(intent&&"path" in intent&&(!courseFence(selected,before.source,n.version,n.serverNow,after.serverNow,n.endsAt,performance.now()-received)||!(n.activities.some(a=>a.path===intent.path)||n.finalBuildPath===intent.path)))throw Error("FORBIDDEN");
  const document=intent&&"path" in intent&&intent.documentId?documentFence(selected,before.source,n.version,n.serverNow,after.serverNow,n.endsAt,performance.now()-received):null;
  if(intent&&"path" in intent&&intent.documentId&&!document)throw Error("FORBIDDEN");
  return {history:null,resume:{...n,references:n.references.filter(ref=>ref.deadlineAt>after.serverNow)},review:null,document};
 }
 const academicActions:AcademicActions|undefined=academic?{
  history:async signal=>{const h=(await academicSnapshot(signal)).history;if(!h)throw Error("UNAVAILABLE");return h;},
  resume:async (level,signal)=>{const n=(await academicSnapshot(signal,level)).resume;if(!n)throw Error("FORBIDDEN");return n;},
  quizReview:async (attemptId,signal)=>{const q=(await academicSnapshot(signal,undefined,{attemptId})).review;if(!q)throw Error("FORBIDDEN");return q;},
  open:async (level,path,signal)=>{if(client.journalState()!=="ready")throw Error("RECONCILIATION_REQUIRED");const n=(await academicSnapshot(signal,level,{path})).resume;if(!n||signal.aborted||signingOut.current||!(n.activities.some(a=>a.path===path)||n.finalBuildPath===path))throw Error("FORBIDDEN");await academic.openProtectedPath(path,signal,async (documentId,documentSignal)=>{
   // Only the opened activity\'s own registered project can request disclosure.
   const match=/^\/(?:practical|quiz)\/([a-z0-9_-]{1,128})(?:\?mode=(?:learning|building))?$/.exec(path);
   if(!match||documentSignal.aborted||signingOut.current||client.journalState()!=="ready")throw Error("FORBIDDEN");
   const result=await academicSnapshot(documentSignal,level,{path,documentId,coursePath:"/projects/"+match[1]});
   if(!result.document||documentSignal.aborted||signingOut.current)throw Error("FORBIDDEN");return result.document.url;
  });},
  ...(academic.openWixReference?{reference:async (level:number,attemptId:string,signal:AbortSignal)=>{if(client.journalState()!=="ready")throw Error("RECONCILIATION_REQUIRED");const n=(await academicSnapshot(signal,level,{path:"/practical/level-"+level+"/final-build"})).resume,ref=n?.references.find(r=>r.attemptId===attemptId);if(!ref||!/^https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[a-z0-9_]+\.pdf$/i.test(ref.url)||signal.aborted||signingOut.current)throw Error("FORBIDDEN");await academic.openWixReference!({attemptId:ref.attemptId,url:ref.url,page:ref.page},signal);}}:{})
 }:undefined;
 // Only the reviewed master mount enables this optional account surface.
 // Both reads and writes remain bound to the current authenticated dashboard.
 async function notificationDashboard(signal:AbortSignal){
  if(signingOut.current||signal.aborted)throw Error("FORBIDDEN");
  const d=await client.read("student/dashboard",signal);
  if(signal.aborted||signingOut.current||!d.ok||d.source!==expectedSource||d.value.studentId!==student.studentId)throw Error("UNAUTHENTICATED");
  return d;
 }
 async function readPreferences(signal:AbortSignal){
  const before=await notificationDashboard(signal),v=await notificationClient.read(signal),after=await notificationDashboard(signal);
  if(v.source!==expectedSource||v.version!==before.version||v.version!==after.version||v.serverNow<before.serverNow||v.serverNow>after.serverNow)throw Error("CONFLICT");
  return v;
 }
 const preferences:PreferenceActions|undefined=notificationsEnabled?{
  read:readPreferences,
  update:async (view:PreferenceView,kind:string,enabled:boolean,signal:AbortSignal)=>{
   if(actionLock.current||signingOut.current||client.journalState()!=="ready")throw Error("RECONCILIATION_REQUIRED");
   actionLock.current=true;
   try{
    const before=await readPreferences(signal);
    if(before.version!==view.version||before.policyVersion!==view.policyVersion||before.source!==view.source||before.preferences.find(p=>p.kind===kind)?.enabled!==view.preferences.find(p=>p.kind===kind)?.enabled)throw Error("CONFLICT");
    const receipt=await notificationClient.update(before,kind,enabled,signal);
    try{
     const after=await readPreferences(signal);
     if(after.version!==receipt.version||after.policyVersion!==receipt.policyVersion||after.preferences.find(p=>p.kind===kind)?.enabled!==enabled)throw Error("CONFLICT");
     return after;
    }catch{throw Error("RECONCILIATION_REQUIRED");}
   }finally{actionLock.current=false;}
  }
 }:undefined;
 const adapter:StudentAdapter={
  writesBlocked:recovery!=="ready",mode,...(preferences?{preferences}:{}),...(openParentHelp?{parentHelp:openParentHelp}:{}),continueAvailable:!!openProtectedLearning||!!academicActions,...(academicActions?{academic:academicActions}:{}),
  ...(openProtectedLearning&&!academicActions?{openLevel:async (level:number)=>{if(student.grant!=="active"||!grant||signingOut.current||client.journalState()!=="ready"||!student.levels.some(l=>l.level===level&&l.level<=student.currentLevel&&l.status!=="locked"))throw Error("FORBIDDEN");await openProtectedLearning(level);}}:{}),
  startLearning:async()=>{if(!grant||student.grant!=="authorized")throw Error("LOCKED");await mutate("learning/start",grant.id,grant.version);},
  continueLearning:async()=>{if(student.grant!=="active"||!grant)throw Error("LOCKED");if(academicActions){const c=new AbortController(),n=await academicActions.resume(student.currentLevel,c.signal);if(!n.continuePath)throw Error("CONTENT_UNAVAILABLE");await academicActions.open(student.currentLevel,n.continuePath,c.signal);return;}if(!openProtectedLearning)throw Error("CONTENT_UNAVAILABLE");await openProtectedLearning(student.currentLevel);},
  book:async()=>{document.getElementById("v2-calendar")?.scrollIntoView({block:"start"});},
  cancel:(id,version)=>mutate("booking/cancel",id,version),
  acceptOffer:(id,version)=>mutate("booking/waitlist/accept",id,version),
  refresh,
  journey:{reserve:command=>mutate(command.kind==="book"?"booking/create":"booking/waitlist/join",command.slotId,command.version),signOut,refresh}
 };
 return <>{(notice||recovery!=="ready")&&<aside role="status" className="mx-auto max-w-5xl bg-amber-50 p-3">{recovery==="unavailable"?"Request recovery storage is unavailable. Changes are locked; contact the centre if a request was interrupted.":notice||"A previous request needs confirmation before you can make changes."}{recovery==="pending"&&<button type="button" className="ml-2 font-bold underline" onClick={()=>void reconcile()}>Check request status</button>}</aside>}<StudentHome key={student.studentId} state={{kind:"ready",student}} expectedStudentId={student.studentId} adapter={adapter}/></>;
}
// Master owns the protected parent entry and provides the approved mutation
// adapter. This reader only uses the existing canonical registration/status.
export function ConnectedRegistrationStatus(props:{expectedAttemptId?:string;onboarding?:OnboardingAdapter}={}){
 return <RegistrationBody key={props.expectedAttemptId??"read-only"} {...props}/>;
}
function RegistrationBody({expectedAttemptId,onboarding}:{expectedAttemptId?:string;onboarding?:OnboardingAdapter}){
 const [status,setStatus]=useState<Parameters<typeof RegistrationStatus>[0]|null>(null),[message,setMessage]=useState("Checking registration…"),[checking,setChecking]=useState(false);
 const request=useRef<AbortController|null>(null),epoch=useRef(0);
 const refresh=useCallback(async()=>{
  const n=++epoch.current;request.current?.abort();const c=new AbortController();request.current=c;setChecking(true);
  try{
   const r=await createStudentClient().read("registration/status",c.signal);
   if(c.signal.aborted||n!==epoch.current)return;
   if(!r.ok||r.source!=="verified"||!r.value?.id||expectedAttemptId&&r.value.id!==expectedAttemptId){setStatus(null);setMessage(!r.ok?accountError(r.code):"Registration status unavailable. Verify parent authorization first.");return;}
   setStatus({attempt:{...r.value,source:r.source},expectedAttemptId:r.value.id});setMessage("");
  }catch{if(!c.signal.aborted&&n===epoch.current){setStatus(null);setMessage("Registration status unavailable. Do not start a new payment.");}}
  finally{if(!c.signal.aborted&&n===epoch.current)setChecking(false);}
 },[expectedAttemptId]);
 useEffect(()=>{void refresh();return()=>{epoch.current++;request.current?.abort();};},[refresh]);
 // The server, not successful button dispatch, supplies the next registration
 // step. A status refresh is read-only and does not resend checkout or OTP.
 const bound:OnboardingAdapter|undefined=onboarding&&expectedAttemptId?{
  ...onboarding,
  verifyEmail:async (email,code)=>{await onboarding.verifyEmail(email,code);await refresh();},
  consent:async input=>{if(input.attemptId!==expectedAttemptId)throw Error("FORBIDDEN");await onboarding.consent(input);await refresh();},
  resume:async()=>{await onboarding.resume();await refresh();},
  complete:async payload=>{await onboarding.complete(payload);await refresh();},
  ...(onboarding.reconcileCheckout?{reconcileCheckout:async()=>{await onboarding.reconcileCheckout!();await refresh();}}:{})
 }:undefined;
 return <section className="mx-auto max-w-2xl space-y-3 p-4">
 {status&&(!expectedAttemptId||status.expectedAttemptId===expectedAttemptId)?bound&&expectedAttemptId?<Onboarding attempt={status.attempt} principalAttemptId={expectedAttemptId} adapter={bound}/>:<RegistrationStatus {...status}/>:<p role="status" className="break-words">{message}</p>}
 <button type="button" disabled={checking} className="min-h-11 rounded-xl border border-sky-200 px-4 font-bold text-sky-800 disabled:opacity-40" onClick={()=>void refresh()}>{checking?"Checking status…":"Refresh registration status"}</button>
 </section>;
}

// Entry phase is selected by the master-owned protected parent route, never by query parameters.
export function ProtectedParentAccount({phase,attemptId,onboarding,recovery,parentHttp}:{phase:"verify"|"registration"|"recovery";attemptId:string;onboarding:OnboardingAdapter;parentHttp?:{qaTransport?:typeof fetch};recovery?:{view:RecoveryView|null;expectedProofId:string;recover?:(input:{proofId:string;pin:string})=>Promise<void>;checkStatus?:()=>Promise<void>}}){
 if(!attemptId||attemptId==="absent"||!/^[A-Za-z0-9_-]{1,128}$/.test(attemptId)||!["verify","registration","recovery"].includes(phase))return <p role="status">Parent account authorization is unavailable.</p>;
 if(parentHttp&&phase==="verify")return <CanonicalParentVerification attemptId={attemptId} onboarding={onboarding} {...(parentHttp.qaTransport?{qaTransport:parentHttp.qaTransport}:{})}/>;
 if(parentHttp&&phase==="recovery"&&recovery)return <CanonicalParentRecovery proofId={recovery.expectedProofId} {...(parentHttp.qaTransport?{qaTransport:parentHttp.qaTransport}:{})}/>;
 if(phase==="verify")return <Onboarding attempt={null} principalAttemptId={attemptId} adapter={onboarding} initialVerification/>;
 if(phase==="recovery")return recovery?<ParentPinRecovery {...recovery}/>:<p role="status">Verified parent recovery is unavailable.</p>;
 return <ConnectedRegistrationStatus expectedAttemptId={attemptId} onboarding={onboarding}/>;
}
