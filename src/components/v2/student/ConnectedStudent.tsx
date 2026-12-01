import {useCallback,useEffect,useRef,useState} from "react";
import {StudentHome,NicknameSignIn,RegistrationStatus,type StudentView,type StudentAdapter} from "./StudentExperience";
import {mapDashboard} from "./canonical-student";
import {Onboarding,type OnboardingAdapter} from "./JourneyPanels";
import {accountError} from "./account-ui.mjs";
import {createStudentClient,combineReads,type Operation} from "./student-api.mjs";
import type {SafeGrant} from "../../../lib/v2/read-contracts.mjs";
type View={student:StudentView;grant:SafeGrant|null};
type Screen={kind:"loading"|"failed"|"signed-out"}|{kind:"ready";view:View};
// Master owns route activation and protected catalog navigation. This component
// is deliberately unmounted until those gates are authorized; no query-string activation.
export function ConnectedStudent({openProtectedLearning,openParentHelp,qaTransport}:{openProtectedLearning?:(level:number)=>Promise<void>;openParentHelp?:()=>void;qaTransport?:typeof fetch}){
 // Only the separate private QA entry injects a scoped request wrapper.
 const mode=qaTransport?"isolated-fixture":"verified",expectedSource=qaTransport?"fixture":"verified";
 const journalKey=qaTransport?"bsr.v2.qa.pending-command":"bsr.v2.pending-command";
 const [client]=useState(()=>createStudentClient(qaTransport,undefined,{
  read:()=>window.sessionStorage.getItem(journalKey),
  write:value=>{if(value===null)window.sessionStorage.removeItem(journalKey);else window.sessionStorage.setItem(journalKey,value);}
 },mode));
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
 const adapter:StudentAdapter={
  writesBlocked:recovery!=="ready",mode,...(openParentHelp?{parentHelp:openParentHelp}:{}),continueAvailable:!!openProtectedLearning,
  ...(openProtectedLearning?{openLevel:async (level:number)=>{if(student.grant!=="active"||!grant||signingOut.current||client.journalState()!=="ready"||!student.levels.some(l=>l.level===level&&l.level<=student.currentLevel&&l.status!=="locked"))throw Error("FORBIDDEN");await openProtectedLearning(level);}}:{}),
  startLearning:async()=>{if(!grant||student.grant!=="authorized")throw Error("LOCKED");await mutate("learning/start",grant.id,grant.version);},
  continueLearning:async()=>{if(!openProtectedLearning||student.grant!=="active"||!grant)throw Error("LOCKED");await openProtectedLearning(student.currentLevel);},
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
 const reconcileCheckout = onboarding?.reconcileCheckout;
 const bound:OnboardingAdapter|undefined=onboarding&&expectedAttemptId?{
  ...onboarding,
  verifyEmail:async code=>{await onboarding.verifyEmail(code);await refresh();},
  consent:async version=>{await onboarding.consent(version);await refresh();},
  resume:async()=>{await onboarding.resume();await refresh();},
  complete:async payload=>{await onboarding.complete(payload);await refresh();},
  ...(reconcileCheckout?{reconcileCheckout:async()=>{await reconcileCheckout();await refresh();}}:{})
 }:undefined;
 return <section className="mx-auto max-w-2xl space-y-3 p-4">
 {status&&(!expectedAttemptId||status.expectedAttemptId===expectedAttemptId)?bound&&expectedAttemptId?<Onboarding attempt={status.attempt} principalAttemptId={expectedAttemptId} adapter={bound}/>:<RegistrationStatus {...status}/>:<p role="status" className="break-words">{message}</p>}
 <button type="button" disabled={checking} className="min-h-11 rounded-xl border border-sky-200 px-4 font-bold text-sky-800 disabled:opacity-40" onClick={()=>void refresh()}>{checking?"Checking status…":"Refresh registration status"}</button>
 </section>;
}
