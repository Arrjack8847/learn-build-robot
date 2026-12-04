import {startVisiblePolling} from "@/lib/visible-polling.mjs";
import {MembershipExpiryReminder} from "@/components/membership-expiry-reminder";
import {MembershipHistoryPanel} from "@/components/membership-history-panel";
import {openMembershipHistoryReader} from "@/lib/m1-progress";
import {useEffect,useRef,useState} from "react";
import {CalendarCheck,RefreshCw} from "lucide-react";
import {openMembershipReader,type MembershipSnapshot} from "@/lib/m1-progress";
const malaysiaDate=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",day:"numeric",month:"long",year:"numeric",hour:"numeric",minute:"2-digit"});
const format=(n:number|null)=>n===null?"—":malaysiaDate.format(n);
export function StudentMembershipCard({initialMembership}:{initialMembership?:{snapshot:MembershipSnapshot;receivedAt:number}|undefined}={}){
 const [membership,setMembership]=useState<MembershipSnapshot|null>(null),[state,setState]=useState<"loading"|"ready"|"error">("loading"),[reload,setReload]=useState(0);
 const generation=useRef(0),seed=useRef(initialMembership);
 useEffect(()=>{
  const read=openMembershipReader();
  let disposed=false,invalidated=false,inFlight=false;
  const refresh=async()=>{
   if(disposed||invalidated||inFlight)return;
   const g=++generation.current;
   setMembership(null);setState("loading");
   if(!read){setState("error");return;}
   inFlight=true;
   try{const r=await read();if(disposed||g!==generation.current)return;if(!r.ok||!r.membership){setState("error");return;}setMembership(r.membership);setState("ready");}catch{if(!disposed&&g===generation.current)setState("error");}finally{inFlight=false;}
  };
  const invalidate=()=>{invalidated=true;generation.current++;setMembership(null);setState("error");};
  // Old captured sessions must not refresh a replacement student's membership.
  window.addEventListener("bsr-s2-session-changed",invalidate);
  const visible=()=>{if(document.visibilityState==="visible")void refresh();};
  document.addEventListener("visibilitychange",visible);window.addEventListener("focus",visible);
  const stopPolling=startVisiblePolling({poll:visible,interval:60000});
  const initial=seed.current;seed.current=undefined;
  // Consume a recent display-only dashboard observation once. Explicit refresh,
  // focus and periodic checks still fetch a new authoritative membership view.
  const age=initial?Date.now()-initial.receivedAt:Infinity;
  if(read&&reload===0&&initial&&age>=0&&age<15000&&!(initial.snapshot.status==="active"&&initial.snapshot.expiresAt!==null&&initial.snapshot.expiresAt<=initial.snapshot.observedAt+age)){setMembership(initial.snapshot);setState("ready");}else void refresh();
  return()=>{disposed=true;generation.current++;stopPolling();window.removeEventListener("bsr-s2-session-changed",invalidate);document.removeEventListener("visibilitychange",visible);window.removeEventListener("focus",visible);};
 },[reload]);
 const status=membership?.status;
 return <section aria-label="Robotics membership" className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-xl font-black"><CalendarCheck className="size-5 text-sky-600"/>Robotics membership</h2><button type="button" disabled={state==="loading"} onClick={()=>setReload(n=>n+1)} className="flex items-center gap-2 text-sm font-bold text-sky-700 disabled:opacity-50"><RefreshCw className="size-4"/>Refresh</button></div><p className="mt-2 text-xs text-slate-600">Sandbox membership · Wix verified records</p>
 {state==="loading"?<p role="status" className="mt-4 text-sm">Checking membership…</p>:state==="error"||!membership?<p role="alert" className="mt-4 text-sm text-rose-700">Membership status could not be confirmed. Refresh to try again.</p>:<><p role="status" className={"mt-4 inline-flex rounded-full px-3 py-1 text-sm font-bold "+(status==="active"?"bg-emerald-100 text-emerald-800":status==="expired"?"bg-amber-100 text-amber-900":"bg-slate-100 text-slate-700")}>{status==="active"?"Active":status==="expired"?"Expired":"Not enrolled"}</p>{status==="not_enrolled"?<p className="mt-3 text-sm text-slate-600">No verified membership is linked to this student yet. Learning activities require an active membership.</p>:<><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs font-bold text-slate-600">Started (Malaysia time)</p><p className="mt-1 text-sm font-bold">{format(membership.activatedAt)}</p></div><div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs font-bold text-slate-600">Expires (Malaysia time)</p><p className="mt-1 text-sm font-bold">{format(membership.expiresAt)}</p></div></div><p className="mt-4 text-2xl font-black">{membership.remainingDays} <span className="text-sm font-semibold">{membership.remainingDays===1?"day":"days"} remaining</span></p>{status==="expired"&&<p className="mt-2 text-sm text-slate-600">Membership has expired. Learning activities are locked until your parent renews.</p>}</>}{status!=="active"&&<a href="/parent/sign-in" className="mt-3 inline-block rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white">Parent registration / renewal</a>}<p className="mt-3 text-xs text-slate-500">Checked: {format(membership.observedAt)} (MYT)</p></>}
 {state==="ready"&&membership&&<MembershipExpiryReminder membership={membership}/>}
 <MembershipHistoryPanel openReader={openMembershipHistoryReader} refreshVersion={reload}/>
 </section>;
}
