import {LabExpiryWarning} from "@/components/practical/LabExpiryWarning";
import {captureNicknameProjectAccess} from "@/lib/student-auth-wix.mjs";
import {projectAccessTarget} from "@/lib/project-access.mjs";
import {captureNicknameLearning} from "@/lib/student-auth-wix.mjs";
import {createContext,useContext,useEffect,useState,useRef,type ReactNode} from "react";
import {useRouterState} from "@tanstack/react-router";
import {Lock,RefreshCw} from "lucide-react";
import {m1ProgressEnabled,openMembershipReader} from "@/lib/m1-progress";
import {membershipProtectedPath} from "@/lib/membership-route-policy.mjs";
const VerifiedLabDeadline=createContext<number|null>(null);
export function useVerifiedLabDeadline(){return useContext(VerifiedLabDeadline);}
export function MembershipCourseGate({children}:{children:ReactNode}){
 const path=useRouterState({select:s=>s.location.pathname});
 const mode=useRouterState({select:s=>(s.location.search as Record<string,unknown>)["mode"]});
 if(!m1ProgressEnabled||!membershipProtectedPath(path))return <>{children}</>;
 return <CheckedCourse key={path+":"+String(mode??"")} path={path} mode={mode}>{children}</CheckedCourse>;
}
function CheckedCourse({children,path,mode}:{children:ReactNode;path:string;mode:unknown}){
 const [status,setStatus]=useState("checking"),[reload,setReload]=useState(0);
 const generation=useRef(0),[deadline,setDeadline]=useState<number|null>(null);
 useEffect(()=>{
  const reader=openMembershipReader(),learning=captureNicknameLearning({storage:sessionStorage}),access=captureNicknameProjectAccess({storage:sessionStorage}),target=projectAccessTarget(path,mode);let disposed=false,expiryTimer:number|undefined,pollTimer:number|undefined;
  const clearExpiry=()=>{if(expiryTimer!==undefined)window.clearTimeout(expiryTimer);expiryTimer=undefined;if(pollTimer!==undefined)window.clearTimeout(pollTimer);pollTimer=undefined;};
  async function check(){
   const g=++generation.current;
   if(!navigator.onLine||document.visibilityState!=="visible"){clearExpiry();setStatus("unavailable");return;}
   if(target.scope==="invalid"){clearExpiry();setStatus("ACTIVITY_UNAVAILABLE");return;}
   if(!reader){setStatus("sign_in");return;}
   const started=performance.now();
   try{
    const r=await reader();
    if(disposed||generation.current!==g)return;
    if(!r.ok||!r.membership){clearExpiry();setStatus(r.status==="STUDENT_AUTH_REQUIRED"?"sign_in":"unavailable");return;}
    const m=r.membership;
    if(m.status!=="active"||m.expiresAt===null){clearExpiry();setStatus(m.status);return;}
    const l=await learning?.status();if(disposed||generation.current!==g)return;
    if(!l?.ok||l.status!=="LEARNING_RUNNING"||!l.endsAt||!l.observedAt){clearExpiry();setStatus(l?.status==="CHECKIN_REQUIRED"?"checkin_required":l?.status==="STUDENT_AUTH_REQUIRED"?"sign_in":l?.status==="LEARNING_NOT_AUTHORIZED"?"staff_required":l?.status==="LEARNING_EXPIRED"?"session_expired":"learning_required");return;}
    if(target.scope==="target"){
     const a=await access?.(target.target);if(disposed||generation.current!==g)return;
     if(!a?.ok||a.status!=="PROJECT_ACCESS_GRANTED"){clearExpiry();setStatus(a?.status??"unavailable");return;}
    }
    clearExpiry();
    const remaining=Math.min(m.expiresAt-m.observedAt,l.endsAt-l.observedAt)-(performance.now()-started);
    if(remaining<=0){setStatus("session_expired");return;}
    setDeadline(performance.now()+remaining);
    setStatus("active");
    // A monotonic timer only removes UI access; only a new server result can grant it.
    expiryTimer=window.setTimeout(()=>{generation.current++;clearExpiry();setStatus("session_expired");},remaining);
    if(remaining>1000)pollTimer=window.setTimeout(()=>void check(),Math.min(15000,Math.max(1000,remaining/2)));
   }catch{if(!disposed&&g===generation.current){clearExpiry();setStatus("unavailable");}}
  }
  const invalidate=()=>{generation.current++;clearExpiry();setStatus("sign_in");};
  const visible=()=>{generation.current++;clearExpiry();setStatus("checking");if(document.visibilityState==="visible"&&navigator.onLine)void check();else setStatus("unavailable");};
  window.addEventListener("bsr-s2-session-changed",invalidate);window.addEventListener("online",visible);window.addEventListener("offline",visible);document.addEventListener("visibilitychange",visible);
  void check();
  return()=>{disposed=true;generation.current++;clearExpiry();window.removeEventListener("bsr-s2-session-changed",invalidate);window.removeEventListener("online",visible);window.removeEventListener("offline",visible);document.removeEventListener("visibilitychange",visible);};
 },[reload,path,mode]);
 if(status==="active"&&deadline!==null)return <VerifiedLabDeadline.Provider value={deadline}><div className="flex h-full min-h-0 flex-col"><LabExpiryWarning deadline={deadline}/><div className="min-h-0 flex-1 overflow-hidden">{children}</div></div></VerifiedLabDeadline.Provider>;
 return <main className="grid h-full overflow-y-auto place-items-center bg-[#f3faff] p-6 text-[#132654]"><section className="w-full max-w-md space-y-4 rounded-3xl border border-sky-100 bg-white p-6 text-center shadow-sm"><Lock className="mx-auto size-10 text-sky-600"/><h1 className="text-2xl font-black">{status==="LEVEL_LOCKED"?"Level locked":status==="LEARNING_PREREQUISITE_REQUIRED"?"Complete project learning first":status==="COURSEWORK_REQUIRED"?"Complete coursework first":status==="ACTIVITY_UNAVAILABLE"?"Activity unavailable":status==="checkin_required"?"Check-in required":status==="staff_required"?"Learning access unavailable":status==="session_expired"?"Learning session ended":status==="learning_required"?"Learning session required":status==="checking"?"Checking membership":status==="expired"?"Membership expired":status==="not_enrolled"?"Membership required":status==="sign_in"?"Student sign-in required":"Membership unavailable"}</h1><p role="status" className="text-sm text-slate-600">{status==="LEVEL_LOCKED"?"Complete the previous level and its verified final assessment.":status==="LEARNING_PREREQUISITE_REQUIRED"?"Finish this project’s learning activity before building or taking its quiz.":status==="COURSEWORK_REQUIRED"?"Finish all required learning, building and quizzes before the final build.":status==="ACTIVITY_UNAVAILABLE"?"This activity is not available in the approved curriculum.":status==="checkin_required"?"Enter the six-digit code from your instructor before opening a level.":status==="staff_required"?"Your learning session is closed or cannot be verified. Ask your instructor for help.":status==="session_expired"?"Your session time has ended. Wix-confirmed learning progress is preserved. Unsubmitted work may not have been saved.":status==="learning_required"?"Check in first. Learning access starts automatically once Wix confirms your session.":status==="checking"?"Verifying your membership with Wix.":status==="expired"?"Ask your parent to renew. Your saved learning progress is preserved.":status==="not_enrolled"?"An active Robotics membership is required to open learning activities.":status==="sign_in"?"Sign in to your student account.":"Wix could not verify your membership. Try again."}</p>{status!=="checking"&&<><a href={status==="checkin_required"?"/student/check-in":status==="sign_in"?"/auth/":status==="expired"||status==="not_enrolled"?"/student/dashboard?section=membership":"/student/dashboard?section=learning"} className="block rounded-xl bg-sky-600 p-3 font-bold text-white">{status==="checkin_required"?"Enter check-in code":status==="sign_in"?"Log in":status==="expired"||status==="not_enrolled"?"View membership":"Back to learning dashboard"}</a>{["LEVEL_LOCKED","LEARNING_PREREQUISITE_REQUIRED","COURSEWORK_REQUIRED","ACTIVITY_UNAVAILABLE"].includes(status)&&<a href="/practical/levels" className="block font-bold text-sky-700">Back to Robotics levels</a>}{(status==="expired"||status==="not_enrolled")&&<a href="/student/dashboard?section=payments" className="block font-bold text-sky-700">Manage membership payments</a>}{status==="learning_required"&&<a href="/student/dashboard?section=booking" className="block font-bold text-sky-700">Booking and check-in</a>}<button type="button" onClick={()=>{setStatus("checking");setReload(n=>n+1);}} className="mx-auto flex items-center gap-2 text-sm font-bold text-sky-700"><RefreshCw className="size-4"/>Check again</button></>}</section></main>;
}
