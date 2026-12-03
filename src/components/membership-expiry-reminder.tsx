import {useEffect,useRef,useState} from "react";
import {BellRing} from "lucide-react";
import {membershipExpiryReminder} from "@/lib/membership-expiry-reminder.mjs";
import type {MembershipSnapshot,MembershipHistory} from "@/lib/student-auth-wix.mjs";
const format=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",dateStyle:"medium",timeStyle:"short"});
export function MembershipExpiryReminder({membership,parent=false}:{membership:MembershipSnapshot|null;parent?:boolean}){
 const r=membershipExpiryReminder(membership);if(!r)return null;
 return <aside aria-label="Membership expiry reminder" className={"mt-3 space-y-2 rounded-xl border p-3 text-sm "+(r.kind==="expired"?"border-rose-200 bg-rose-50 text-rose-900":"border-amber-200 bg-amber-50 text-amber-900")}><h3 className="flex items-center gap-2 font-bold"><BellRing className="h-5 w-5"/>{r.kind==="expired"?"Robotics membership expired":r.kind==="urgent"?"Membership expires within 24 hours":"Membership expires soon"}</h3><p>{r.kind==="expired"?"Expired on":"Expires on"} {format.format(r.expiresAt)} MYT.</p>{r.kind!=="expired"&&<p>{r.remainingDays} {r.remainingDays===1?"day":"days"} remaining (rounded up).</p>}<p>{parent?"Use the existing sandbox renewal controls below.":"Ask your parent to review renewal."} Early renewal preserves remaining paid time.</p>{!parent&&<a href="/parent/sign-in" className="inline-block font-bold underline">Parent renewal</a>}<p className="text-xs">Wix checked {format.format(r.observedAt)} MYT · In-app only · No automatic charge</p></aside>;
}
type Reader=()=>Promise<{ok:boolean;status:string;history?:MembershipHistory}>;
export function ParentExpiryReminder({read}:{read:Reader}){
 const [membership,setMembership]=useState<MembershipSnapshot|null>(null),[status,setStatus]=useState("loading");
 const generation=useRef(0);
 useEffect(()=>{let disposed=false,invalidated=false;
  const invalidate=()=>{invalidated=true;generation.current++;setMembership(null);setStatus("unavailable");};
  const refresh=async()=>{if(invalidated||disposed)return;const g=++generation.current;setMembership(null);setStatus("loading");try{const r=await read();if(disposed||invalidated||g!==generation.current)return;if(!r.ok||!r.history){setStatus("unavailable");return;}setMembership(r.history.membership);setStatus("ready");}catch{if(!disposed&&g===generation.current)setStatus("unavailable");}};
  const visible=()=>{if(document.visibilityState==="visible")void refresh();};
  window.addEventListener("bsr-s2-session-changed",invalidate);document.addEventListener("visibilitychange",visible);window.addEventListener("focus",visible);const timer=window.setInterval(visible,60000);void refresh();
  return()=>{disposed=true;generation.current++;window.clearInterval(timer);window.removeEventListener("bsr-s2-session-changed",invalidate);document.removeEventListener("visibilitychange",visible);window.removeEventListener("focus",visible);};
 },[read]);
 return status==="unavailable"?<p className="text-xs text-slate-600" role="status">Expiry reminder could not be verified in Wix.</p>:<MembershipExpiryReminder membership={membership} parent/>;
}
