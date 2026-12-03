import {useEffect,useRef,useState} from "react";
import type {UpcomingBookings} from "@/lib/student-auth-wix.mjs";
export type UpcomingReader=()=>Promise<{ok:boolean;status:string;bookings?:UpcomingBookings}>;
const time=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"numeric",minute:"2-digit"});
const date=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",weekday:"short",day:"numeric",month:"short",year:"numeric"});
export function UpcomingBookingsPanel({openReader,refreshVersion}:{openReader:()=>UpcomingReader|null;refreshVersion:number}){
 const [data,setData]=useState<UpcomingBookings|null>(null),[status,setStatus]=useState("loading"),[rev,setRev]=useState(0);const generation=useRef(0);
 useEffect(()=>{
  const read=openReader();let disposed=false;
  const invalidate=()=>{generation.current++;setData(null);setStatus("error");};
  const load=async()=>{const g=++generation.current;setData(null);setStatus("loading");if(!read){setStatus("error");return;}try{const r=await read();if(disposed||g!==generation.current)return;if(!r.ok||!r.bookings){setStatus("error");return;}setData(r.bookings);setStatus("ready");}catch{if(!disposed&&g===generation.current)setStatus("error");}};
  const visible=()=>{if(document.visibilityState==="visible")void load();};
  window.addEventListener("bsr-s2-session-changed",invalidate);document.addEventListener("visibilitychange",visible);const timer=window.setInterval(visible,60000);void load();
  return()=>{disposed=true;generation.current++;window.clearInterval(timer);window.removeEventListener("bsr-s2-session-changed",invalidate);document.removeEventListener("visibilitychange",visible);};
 },[openReader,refreshVersion,rev]);
 return <div aria-label="Upcoming bookings" className="mt-4 space-y-3 border-t border-sky-100 pt-4"><div className="flex items-center justify-between gap-2"><h3 className="font-bold">Upcoming Robotics bookings</h3><button type="button" disabled={status==="loading"} onClick={()=>setRev(n=>n+1)} className="text-xs font-bold text-sky-700 disabled:opacity-40">Refresh bookings</button></div>{status==="loading"?<p role="status" className="text-sm">Checking bookings…</p>:!data?<p role="alert" className="text-sm text-rose-700">Bookings could not be confirmed. Refresh to try again.</p>:<><p className="text-sm font-bold">{data.items.length} upcoming Robotics sessions · {data.usedUpcoming}/{data.maxUpcoming} reservation limit used</p>{!data.items.length?<p className="text-sm text-slate-600">No upcoming Robotics reservations.</p>:data.items.map(b=><article key={b.bookingId} className="space-y-1 rounded-xl border border-sky-100 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{date.format(b.startAt)}</strong><span className={b.bookingStatus==="booked"?"text-emerald-700":"text-amber-800"}>{b.bookingStatus==="booked"?"Confirmed":"On hold"}</span></div><p>{time.format(b.startAt)} – {time.format(b.endAt)} MYT</p><p className="text-xs text-slate-500">Robotics · 60 minutes</p></article>)}<p className="text-xs text-slate-500">Checked with Wix at {time.format(data.serverNow)} MYT. Cancel and reschedule controls are not enabled yet.</p></>}</div>;
}
