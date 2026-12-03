import {captureNicknameLearning} from "@/lib/student-auth-wix.mjs";
import {useEffect,useState,useRef,type ReactNode} from "react";
import {useRouterState} from "@tanstack/react-router";
import {Lock,RefreshCw} from "lucide-react";
import {m1ProgressEnabled,openMembershipReader} from "@/lib/m1-progress";
import {membershipProtectedPath} from "@/lib/membership-route-policy.mjs";
export function MembershipCourseGate({children}:{children:ReactNode}){
 const path=useRouterState({select:s=>s.location.pathname});
 if(!m1ProgressEnabled||!membershipProtectedPath(path))return <>{children}</>;
 return <CheckedCourse key={path}>{children}</CheckedCourse>;
}
function CheckedCourse({children}:{children:ReactNode}){
 const [status,setStatus]=useState("checking"),[reload,setReload]=useState(0);
 const generation=useRef(0);
 useEffect(()=>{
  const reader=openMembershipReader(),learning=captureNicknameLearning({storage:sessionStorage});let disposed=false,expiryTimer:number|undefined,pollTimer:number|undefined;
  const clearExpiry=()=>{if(expiryTimer!==undefined)window.clearTimeout(expiryTimer);expiryTimer=undefined;if(pollTimer!==undefined)window.clearTimeout(pollTimer);pollTimer=undefined;};
  async function check(){
   const g=++generation.current;
   if(!reader){setStatus("sign_in");return;}
   const started=performance.now();
   try{
    const r=await reader();
    if(disposed||generation.current!==g)return;
    if(!r.ok||!r.membership){setStatus(r.status==="STUDENT_AUTH_REQUIRED"?"sign_in":"unavailable");return;}
    const m=r.membership;
    if(m.status!=="active"||m.expiresAt===null){setStatus(m.status);return;}
    const l=await learning?.status();if(disposed||generation.current!==g)return;
    if(!l?.ok||l.status!=="LEARNING_RUNNING"||!l.endsAt||!l.observedAt){setStatus("learning_required");return;}
    clearExpiry();
    const remaining=Math.min(m.expiresAt-m.observedAt,l.endsAt-l.observedAt)-(performance.now()-started);
    if(remaining<=0){setStatus("expired");return;}
    setStatus("active");
    // A monotonic timer only removes UI access; only a new server result can grant it.
    expiryTimer=window.setTimeout(()=>setStatus("learning_required"),remaining);
    if(remaining>15000)pollTimer=window.setTimeout(()=>void check(),15000);
   }catch{if(!disposed&&g===generation.current){clearExpiry();setStatus("unavailable");}}
  }
  const invalidate=()=>{generation.current++;clearExpiry();setStatus("sign_in");};
  const visible=()=>{if(document.visibilityState==="visible"){setStatus("checking");void check();}};
  window.addEventListener("bsr-s2-session-changed",invalidate);window.addEventListener("online",visible);document.addEventListener("visibilitychange",visible);
  void check();
  return()=>{disposed=true;generation.current++;clearExpiry();window.removeEventListener("bsr-s2-session-changed",invalidate);window.removeEventListener("online",visible);document.removeEventListener("visibilitychange",visible);};
 },[reload]);
 if(status==="active")return <>{children}</>;
 return <main className="grid h-full overflow-y-auto place-items-center bg-[#f3faff] p-6 text-[#132654]"><section className="w-full max-w-md space-y-4 rounded-3xl border border-sky-100 bg-white p-6 text-center shadow-sm"><Lock className="mx-auto size-10 text-sky-600"/><h1 className="text-2xl font-black">{status==="learning_required"?"Learning session required":status==="checking"?"Checking membership":status==="expired"?"Membership expired":status==="not_enrolled"?"Membership required":status==="sign_in"?"Student sign-in required":"Membership unavailable"}</h1><p role="status" className="text-sm text-slate-600">{status==="learning_required"?"Check in, obtain staff authorization and click Start Learning on your dashboard.":status==="checking"?"Verifying your membership with Wix.":status==="expired"?"Ask your parent to renew. Your saved learning progress is preserved.":status==="not_enrolled"?"An active Robotics membership is required to open learning activities.":status==="sign_in"?"Sign in to your student account.":"Wix could not verify your membership. Try again."}</p>{status!=="checking"&&<><a href={status==="sign_in"?"/auth/":"/student/dashboard"} className="block rounded-xl bg-sky-600 p-3 font-bold text-white">{status==="sign_in"?"Student login":"Student dashboard"}</a>{status!=="sign_in"&&<a href="/parent/sign-in" className="block font-bold text-sky-700">Parent registration / renewal</a>}<button type="button" onClick={()=>{setStatus("checking");setReload(n=>n+1);}} className="mx-auto flex items-center gap-2 text-sm font-bold text-sky-700"><RefreshCw className="size-4"/>Check again</button></>}</section></main>;
}
