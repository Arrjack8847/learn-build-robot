import {LabExpiryWarning} from "@/components/practical/LabExpiryWarning";
import {consumeLabHandoff,captureNicknameLabOverview,captureNicknameProjectAccess} from "@/lib/student-auth-wix.mjs";
import {projectAccessTarget} from "@/lib/project-access.mjs";
import {captureNicknameLearning} from "@/lib/student-auth-wix.mjs";
import {createContext,useContext,useEffect,useState,useRef,type ReactNode} from "react";
import {useRouterState} from "@tanstack/react-router";
import {Lock,RefreshCw} from "lucide-react";
import {m1ProgressEnabled,openMembershipReader} from "@/lib/m1-progress";
import {validLabOverview,type LabOverview} from "@/lib/lab-overview.mjs";
import {mergeLabClock,type LabClockAnchor,type LabClockReceipt} from "@/lib/learning-countdown.mjs";
import {membershipProtectedPath} from "@/lib/membership-route-policy.mjs";
const VerifiedLabDeadline=createContext<number|null>(null);
export function useVerifiedLabDeadline(){return useContext(VerifiedLabDeadline);}
const LabOverviewContext=createContext<{snapshot:LabOverview|null;refresh:()=>void;status:string}>({snapshot:null,refresh:()=>{},status:"checking"});
export function useLabOverview(){return useContext(LabOverviewContext);}
export function MembershipCourseGate({children}:{children:ReactNode}){
 const path=useRouterState({select:s=>s.location.pathname});
 const mode=useRouterState({select:s=>(s.location.search as Record<string,unknown>)["mode"]});
 if(!m1ProgressEnabled||!membershipProtectedPath(path))return <>{children}</>;
 return <ContinuousLabGate path={path} mode={mode}>{children}</ContinuousLabGate>;
}
function ContinuousLabGate({path,mode,children}:{path:string;mode:unknown;children:ReactNode}){
 // This owner survives protected route navigation, but unmounts outside the lab.
 const clock=useRef<LabClockAnchor|null>(null);
 useEffect(()=>{const reset=()=>{clock.current=null;};window.addEventListener("bsr-s2-session-changed",reset,true);return()=>window.removeEventListener("bsr-s2-session-changed",reset,true);},[]);
 // LS10.1: level and category routes have the same Wix authorization target.
 // Keep that grant and its expiry timer mounted while navigating inside the target.
 const target=projectAccessTarget(path,mode);
 const authorizationKey=target.scope==="target"?"target:"+JSON.stringify(target.target):target.scope==="shell"&&["/student/lab-session","/student/lab-session/","/practical/levels","/practical/levels/"].includes(path)?"lab-overview":"route:"+path+":"+String(mode??"");
 return <CheckedCourse key={authorizationKey} routePath={path} routeMode={mode} clock={clock}>{children}</CheckedCourse>;
}
function CheckedCourse({children,routePath,routeMode,clock}:{children:ReactNode;routePath:string;routeMode:unknown;clock:{current:LabClockAnchor|null}}){
 // The parent key guarantees that the initial route and mode describe the same
 // authorization target throughout this mount. Distinct targets remount fail closed.
 const [{path,mode}]=useState(()=>({path:routePath,mode:routeMode}));
 const [status,setStatus]=useState("checking");
 const generation=useRef(0),[deadline,setDeadline]=useState<number|null>(null),[overview,setOverview]=useState<LabOverview|null>(null);
 const refreshRef=useRef<()=>void>(()=>{});
 const labLanding=["/student/lab-session","/student/lab-session/","/practical/levels","/practical/levels/"].includes(path)&&projectAccessTarget(path,mode).scope==="shell";
 useEffect(()=>{
  const reader=openMembershipReader(),learning=captureNicknameLearning({storage:sessionStorage}),access=captureNicknameProjectAccess({storage:sessionStorage,reuseRouteGrant:true}),target=projectAccessTarget(path,mode),isLab=target.scope==="shell"&&["/student/lab-session","/student/lab-session/","/practical/levels","/practical/levels/"].includes(path),lab=captureNicknameLabOverview({storage:sessionStorage});let firstTargetCheck=true,disposed=false,inFlight=false,queued=false,invalidated=false,suspended=!navigator.onLine||document.visibilityState!=="visible",expiryTimer:number|undefined,pollTimer:number|undefined;
  const clearExpiry=()=>{if(expiryTimer!==undefined)window.clearTimeout(expiryTimer);expiryTimer=undefined;if(pollTimer!==undefined)window.clearTimeout(pollTimer);pollTimer=undefined;};
  function admit(remaining:number,receipt:LabClockReceipt|null=null){
   clearExpiry();const now=performance.now();
   clock.current=mergeLabClock(clock.current,now+remaining,receipt);
   const effective=clock.current?.deadline??now;
   remaining=effective-now;
   if(remaining<=0){setDeadline(null);setOverview(null);setStatus("session_expired");return;}
   setDeadline(effective);setStatus("active");
   expiryTimer=window.setTimeout(()=>{generation.current++;queued=false;clearExpiry();setDeadline(null);setOverview(null);setStatus("session_expired");},remaining);
   if(remaining>1000)pollTimer=window.setTimeout(()=>void check(),Math.min(isLab?60000:15000,Math.max(1000,remaining/2)));
  }
  async function check(){
   if(disposed||invalidated||inFlight)return;
   const g=++generation.current;
   if(!navigator.onLine||document.visibilityState!=="visible"){suspended=true;clearExpiry();setStatus(navigator.onLine?"unavailable":"offline");return;}
   if(target.scope==="invalid"){clearExpiry();setStatus("ACTIVITY_UNAVAILABLE");return;}
   if(!reader){setStatus("sign_in");return;}
   const started=performance.now();inFlight=true;
   try{
    if(isLab){
     const r=await lab?.();if(disposed||generation.current!==g)return;
     if(!r?.ok||!validLabOverview(r.labOverview)){clearExpiry();setOverview(null);setStatus(r?.status==="CHECKIN_REQUIRED"?"checkin_required":r?.status==="CLASSROOM_STAFF_REQUIRED"?"staff_required":r?.status==="LEARNING_READY"?"learning_required":r?.status==="STUDENT_AUTH_REQUIRED"?"sign_in":r?.status==="MEMBERSHIP_REQUIRED"?"not_enrolled":r?.status==="MEMBERSHIP_EXPIRED"?"expired":r?.status==="LEARNING_NOT_AUTHORIZED"?"staff_required":r?.status==="LEARNING_EXPIRED"?"session_expired":r?.status==="LAB_TIMEOUT"?"timeout":r?.status==="LAB_NETWORK_ERROR"?"network_error":"unavailable");return;}
     const s=r.labOverview,remaining=s.endsAt-s.observedAt-(performance.now()-started);setOverview(s);admit(remaining,{fresh:true,endsAt:s.endsAt,observedAt:s.observedAt});return;
    }
    // LS8.3: project admission already verifies identity, membership,
    // attendance, learning and prerequisites. Use its bounded deadline.
    if(target.scope==="target"){
     const initial=firstTargetCheck;firstTargetCheck=false;
     const a=initial?await access?.(target.target,true):await access?.(target.target,true,true);if(disposed||generation.current!==g)return;
     if(!a?.ok||a.status!=="PROJECT_ACCESS_GRANTED"||!a.observedAt||!a.endsAt){
      clearExpiry();setStatus(a?.status==="STUDENT_AUTH_REQUIRED"?"sign_in":a?.status==="MEMBERSHIP_REQUIRED"?"not_enrolled":a?.status==="MEMBERSHIP_EXPIRED"?"expired":a?.status==="LEARNING_SESSION_REQUIRED"?"learning_required":a?.status==="PROJECT_ACCESS_GRANTED"?"unavailable":a?.status==="LAB_TIMEOUT"?"timeout":a?.status==="LAB_NETWORK_ERROR"?"network_error":a?.status??"unavailable");return;
     }
     admit(a.endsAt-a.observedAt-(performance.now()-started),{fresh:!initial,endsAt:a.endsAt,observedAt:a.observedAt});return;
    }
    const r=await reader();
    if(disposed||generation.current!==g)return;
    if(!r.ok||!r.membership){clearExpiry();setStatus(r.status==="STUDENT_AUTH_REQUIRED"?"sign_in":"unavailable");return;}
    const m=r.membership;
    if(m.status!=="active"||m.expiresAt===null){clearExpiry();setStatus(m.status);return;}
    const l=await learning?.status();if(disposed||generation.current!==g)return;
    if(!l?.ok||l.status!=="LEARNING_RUNNING"||!l.endsAt||!l.observedAt){clearExpiry();setStatus(l?.status==="CHECKIN_REQUIRED"?"checkin_required":l?.status==="STUDENT_AUTH_REQUIRED"?"sign_in":l?.status==="LEARNING_NOT_AUTHORIZED"?"staff_required":l?.status==="LEARNING_EXPIRED"?"session_expired":"learning_required");return;}

    admit(Math.min(m.expiresAt-m.observedAt,l.endsAt-l.observedAt)-(performance.now()-started));
   }catch{if(!disposed&&g===generation.current){clearExpiry();setStatus("unavailable");}}finally{inFlight=false;if(queued&&!disposed&&!invalidated&&!suspended){queued=false;void check();}}
  }
  // LS9.4: invalidate stale replies without releasing the in-flight slot.
  // A visible/online transition queues at most one replacement after settlement.
  const invalidate=()=>{invalidated=true;queued=false;generation.current++;clearExpiry();setDeadline(null);setOverview(null);setStatus("sign_in");};
  const visible=()=>{
   if(disposed||invalidated)return;
   const hidden=document.visibilityState!=="visible"||!navigator.onLine;
   if(hidden){if(!suspended){suspended=true;queued=false;generation.current++;clearExpiry();setDeadline(null);setOverview(null);}setStatus(navigator.onLine?"unavailable":"offline");return;}
   if(!suspended)return;
   suspended=false;setStatus("checking");
   if(inFlight){queued=true;return;}
   void check();
  };
  window.addEventListener("bsr-s2-session-changed",invalidate);window.addEventListener("online",visible);window.addEventListener("offline",visible);document.addEventListener("visibilitychange",visible);
  const refresh=()=>{if(!disposed&&!invalidated&&!inFlight&&!suspended){if(pollTimer!==undefined)window.clearTimeout(pollTimer);setStatus(s=>s==="active"?s:"checking");void check();}};
  refreshRef.current=refresh;
  const progressRefresh=(event:Event)=>{
   // A checkpoint can change the Lab resume card but not activity prerequisites.
   if(!isLab&&(event as CustomEvent<{kind?:string}>).detail?.kind==="visit")return;
   if(inFlight&&!disposed&&!invalidated&&!suspended){queued=true;return;}refresh();
  };
  window.addEventListener("bsr-m1-progress-saved",progressRefresh);
  const handoff=labLanding&&reader&&navigator.onLine&&document.visibilityState==="visible"?consumeLabHandoff(sessionStorage):null;
  if(handoff){setOverview(handoff.snapshot);admit(handoff.deadline-performance.now(),{fresh:true,endsAt:handoff.snapshot.endsAt,observedAt:handoff.snapshot.observedAt});}else void check();
  return()=>{refreshRef.current=()=>{};window.removeEventListener("bsr-m1-progress-saved",progressRefresh);disposed=true;generation.current++;clearExpiry();window.removeEventListener("bsr-s2-session-changed",invalidate);window.removeEventListener("online",visible);window.removeEventListener("offline",visible);document.removeEventListener("visibilitychange",visible);};
 },[path,mode,labLanding,clock]);
 if(status==="active"&&deadline!==null)return <VerifiedLabDeadline.Provider value={deadline}><div className="flex h-full min-h-0 flex-col"><LabExpiryWarning deadline={deadline} showCountdown={!labLanding}/><div className="min-h-0 flex-1 overflow-hidden"><LabOverviewContext.Provider value={{snapshot:overview,refresh:()=>refreshRef.current(),status}}>{children}</LabOverviewContext.Provider></div></div></VerifiedLabDeadline.Provider>;
 // LS9.1: keep the public curriculum shell visible for pending, denied and expired sessions.
 // Never pass a stale deadline or private progress to the inactive shell.
 if(labLanding)return <VerifiedLabDeadline.Provider value={null}><LabOverviewContext.Provider value={{snapshot:null,status,refresh:()=>refreshRef.current()}}>{children}</LabOverviewContext.Provider></VerifiedLabDeadline.Provider>;
 if(status==="checking")return <div className="flex h-full min-h-0 flex-col">{clock.current&&clock.current.deadline>performance.now()&&<LabExpiryWarning deadline={clock.current.deadline} pending/>}<main className="grid flex-1 place-items-center bg-[#f4fbff] p-4"><p role="status" className="flex items-center gap-2 text-sm font-semibold text-sky-800"><RefreshCw aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none"/>Opening learning activity…</p></main></div>;
 return <main className="grid h-full overflow-y-auto place-items-center bg-[#f3faff] p-6 text-[#132654]"><section className="w-full max-w-md space-y-4 rounded-3xl border border-sky-100 bg-white p-6 text-center shadow-sm"><Lock className="mx-auto size-10 text-sky-600"/><h1 className="text-2xl font-black">{status==="LEVEL_LOCKED"?"Level locked":status==="LEARNING_PREREQUISITE_REQUIRED"?"Complete project learning first":status==="COURSEWORK_REQUIRED"?"Complete coursework first":status==="ACTIVITY_UNAVAILABLE"?"Activity unavailable":status==="checkin_required"?"Check-in required":status==="staff_required"?"Learning access unavailable":status==="session_expired"?"Learning session ended":status==="learning_required"?"Learning session required":status==="timeout"?"Connection timed out":status==="network_error"||status==="offline"?"Connection unavailable":status==="expired"?"Membership expired":status==="not_enrolled"?"Membership required":status==="sign_in"?"Student sign-in required":labLanding?"Lab Session unavailable":"Membership unavailable"}</h1><p role="status" className="text-sm text-slate-600">{status==="LEVEL_LOCKED"?"Complete the previous level and its verified final assessment.":status==="LEARNING_PREREQUISITE_REQUIRED"?"Finish this project’s learning activity before building or taking its quiz.":status==="COURSEWORK_REQUIRED"?"Finish all required learning, building and quizzes before the final build.":status==="ACTIVITY_UNAVAILABLE"?"This activity is not available in the approved curriculum.":status==="checkin_required"?"Enter the six-digit code from your instructor before opening a level.":status==="staff_required"?"Your attendance or learning session needs instructor assistance. If you signed in again, return to check-in and enter the current classroom code.":status==="session_expired"?"Your session time has ended. Wix-confirmed learning progress is preserved. Unsubmitted work may not have been saved.":status==="learning_required"?"Check in first. Learning access starts automatically once Wix confirms your session.":status==="timeout"?"Wix did not respond within 30 seconds. Check again.":status==="network_error"||status==="offline"?"Check your internet connection and try again.":status==="expired"?"Ask your parent to renew. Your saved learning progress is preserved.":status==="not_enrolled"?"An active Robotics membership is required to open learning activities.":status==="sign_in"?"Sign in to your student account.":labLanding?"Wix could not confirm your Lab Session. Try again.":"Wix could not verify your membership. Try again."}</p>{<><a href={status==="checkin_required"||status==="staff_required"||status==="learning_required"?"/student/check-in":status==="sign_in"?"/auth/":status==="expired"||status==="not_enrolled"?"/student/dashboard?section=membership":"/student/dashboard?section=learning"} className="block rounded-xl bg-sky-600 p-3 font-bold text-white">{status==="checkin_required"||status==="staff_required"||status==="learning_required"?"Enter check-in code":status==="sign_in"?"Log in":status==="expired"||status==="not_enrolled"?"View membership":"Back to learning dashboard"}</a>{["LEVEL_LOCKED","LEARNING_PREREQUISITE_REQUIRED","COURSEWORK_REQUIRED","ACTIVITY_UNAVAILABLE"].includes(status)&&<a href="/practical/levels" className="block font-bold text-sky-700">Back to Robotics levels</a>}{(status==="expired"||status==="not_enrolled")&&<a href="/student/dashboard?section=payments" className="block font-bold text-sky-700">Manage membership payments</a>}{status==="learning_required"&&<a href="/student/dashboard?section=booking" className="block font-bold text-sky-700">Booking and check-in</a>}<button type="button" onClick={()=>refreshRef.current()} className="mx-auto flex items-center gap-2 text-sm font-bold text-sky-700"><RefreshCw className="size-4"/>Check again</button></>}</section></main>;
}
