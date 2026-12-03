import {useEffect,useRef,useState} from "react";
import type {BookingAvailability} from "@/lib/student-auth-wix.mjs";
type Reader=()=>Promise<{ok:boolean;status:string;availability?:BookingAvailability}>;
const time=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"numeric",minute:"2-digit"});
export function BookingAvailabilityPanel({openReader}:{openReader:()=>Reader|null}){
 const [data,setData]=useState<BookingAvailability|null>(null),[status,setStatus]=useState("loading"),[day,setDay]=useState(""),[rev,setRev]=useState(0);
 const generation=useRef(0);
 useEffect(()=>{
  const read=openReader(),g=++generation.current;setData(null);setStatus("loading");
  const invalidate=()=>{generation.current++;setData(null);setStatus("error");};
  window.addEventListener("bsr-s2-session-changed",invalidate);
  if(!read)setStatus("error");else void read().then(r=>{if(g!==generation.current)return;if(!r.ok||!r.availability){setStatus("error");return;}const a=r.availability;setData(a);setDay(d=>a.days.some(x=>x.day===d)?d:a.days[0]?.day??"");setStatus("ready");}).catch(()=>{if(g===generation.current)setStatus("error");});
  return()=>{generation.current++;window.removeEventListener("bsr-s2-session-changed",invalidate);};
 },[openReader,rev]);
 return <section aria-label="Robotics session availability" className="space-y-3 rounded-2xl border border-sky-100 bg-white p-4 text-[#132654]"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black">Robotics session availability</h2><button type="button" onClick={()=>setRev(n=>n+1)} disabled={status==="loading"} className="text-sm font-bold text-sky-700 disabled:opacity-40">Refresh</button></div><p className="text-xs text-slate-600">One-hour sessions · Malaysia time · View only. Reservations are not enabled yet.</p>{status==="loading"?<p role="status">Checking Wix availability…</p>:!data?<p role="alert" className="text-sm text-rose-700">Availability could not be confirmed. Refresh to try again.</p>:<><label className="block text-sm font-bold">Choose date<select className="mt-1 w-full rounded-xl border border-sky-200 bg-white p-2" value={day} onChange={e=>setDay(e.target.value)}>{data.days.map(d=><option key={d.day} value={d.day}>{d.day}</option>)}</select></label>{data.membershipStatus!=="active"&&<p className="text-sm text-amber-800">Active membership is required for future reservations.</p>}<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{data.days.find(d=>d.day===day)?.slots.map(s=><div key={s.startAt} className="rounded-xl border border-sky-100 p-3"><p className="text-sm font-bold">{time.format(s.startAt)} – {time.format(s.endAt)}</p><p className={"text-xs "+(s.remaining?"text-emerald-700":"text-slate-600")}>{s.remaining?s.remaining+" places available":"Full / waitlist"}</p>{!s.withinMembership&&<p className="text-xs text-amber-800">Outside membership</p>}</div>)}</div>{!data.days.find(d=>d.day===day)?.slots.length&&<p className="text-sm">No remaining sessions for this date.</p>}<p className="text-xs text-slate-500">Availability at {time.format(data.serverNow)} MYT. Places are not reserved.</p></>}</section>;
}
