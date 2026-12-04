import {useEffect,useRef,useState} from "react";
import type {BookingConfirmation} from "@/lib/parent-onboarding.mjs";
import type {UpcomingBookings} from "@/lib/student-auth-wix.mjs";
export type UpcomingReader=()=>Promise<{ok:boolean;status:string;bookings?:UpcomingBookings}>;
const time=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"numeric",minute:"2-digit"});
const date=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",weekday:"short",day:"numeric",month:"short",year:"numeric"});
export type CancelBooking=(bookingId:string,revision:string,requestId:string)=>Promise<{ok:boolean;status:string;booking?:BookingConfirmation}>;
export function UpcomingBookingsPanel({openReader,refreshVersion,cancelBooking,onCancelled,disabled,onReschedule,onSnapshot}:{openReader:()=>UpcomingReader|null;refreshVersion:number;cancelBooking?:CancelBooking;onCancelled?:()=>void;disabled?:boolean;onReschedule?:(b:UpcomingBookings["items"][number])=>void;onSnapshot?:(snapshot:UpcomingBookings|null)=>void}){
 const [data,setData]=useState<UpcomingBookings|null>(null),[status,setStatus]=useState("loading"),[rev,setRev]=useState(0);const generation=useRef(0);
 const [pending,setPending]=useState<{bookingId:string;revision:string;requestId:string}|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[confirmId,setConfirmId]=useState("");
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function cancel(b?:UpcomingBookings["items"][number]){
  if(!cancelBooking||lock.current||disabled||(!pending&&!b))return;
  const cmd=pending??{bookingId:b!.bookingId,revision:b!.revision,requestId:crypto.randomUUID()};
  lock.current=true;setBusy(true);setPending(cmd);setConfirmId("");setMessage("");
  try{const r=await cancelBooking(cmd.bookingId,cmd.revision,cmd.requestId);
   if(!alive.current)return;
   if(r.ok&&r.booking?.bookingStatus==="cancelled"){setPending(null);setMessage("Booking cancelled. Your reservation has been released.");setRev(n=>n+1);onCancelled?.();return;}
   const terminal=!pending&&!r.ok&&["CANCELLATION_CLOSED","BOOKING_CHANGED","INVALID_INPUT","BOOKING_ROUTE_UNAVAILABLE"].includes(r.status);
   if(terminal)setPending(null);
   setRev(n=>n+1);onCancelled?.();
   setMessage(!terminal?"Cancellation unconfirmed. Check updated bookings; retry only the same request if needed.":r.status==="CANCELLATION_CLOSED"?"Cancellation closes two hours before the session.":r.status==="BOOKING_CHANGED"?"Booking changed. Check the updated list.":"Cancellation could not be completed.");
  }catch{if(alive.current){setMessage("Cancellation unconfirmed. Check updated bookings; retry only the same request if needed.");setRev(n=>n+1);onCancelled?.();}}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{
  const read=openReader();let disposed=false;
  const invalidate=()=>{generation.current++;onSnapshot?.(null);setData(null);setStatus("error");setConfirmId("");setMessage("");};
  const load=async()=>{const g=++generation.current;onSnapshot?.(null);setData(null);setStatus("loading");if(!read){setStatus("error");return;}try{const r=await read();if(disposed||g!==generation.current)return;if(!r.ok||!r.bookings){setStatus("error");return;}setData(r.bookings);onSnapshot?.(r.bookings);setStatus("ready");}catch{if(!disposed&&g===generation.current)setStatus("error");}};
  const visible=()=>{if(document.visibilityState==="visible")void load();};
  window.addEventListener("bsr-s2-session-changed",invalidate);document.addEventListener("visibilitychange",visible);const timer=window.setInterval(visible,60000);void load();
  return()=>{disposed=true;generation.current++;window.clearInterval(timer);window.removeEventListener("bsr-s2-session-changed",invalidate);document.removeEventListener("visibilitychange",visible);};
 },[openReader,refreshVersion,rev,onSnapshot]);
 return <div aria-label="Upcoming bookings" className="mt-4 space-y-3 border-t border-sky-100 pt-4"><div className="flex items-center justify-between gap-2"><h3 className="font-bold">Upcoming Robotics bookings</h3><button type="button" disabled={status==="loading"||busy} onClick={()=>setRev(n=>n+1)} className="text-xs font-bold text-sky-700 disabled:opacity-40">Refresh bookings</button></div>{status==="loading"?<p role="status" className="text-sm">Checking bookings…</p>:!data?<p role="alert" className="text-sm text-rose-700">Bookings could not be confirmed. Refresh to try again.</p>:<><p className="text-sm font-bold">{data.items.length} upcoming Robotics sessions · {data.usedUpcoming}/{data.maxUpcoming} reservation limit used</p>{!data.items.length?<p className="text-sm text-slate-600">No upcoming Robotics reservations.</p>:data.items.map(b=><article key={b.bookingId} className="space-y-1 rounded-xl border border-sky-100 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{date.format(b.startAt)}</strong><span className={b.bookingStatus==="booked"?"text-emerald-700":"text-amber-800"}>{b.bookingStatus==="booked"?"Confirmed":"On hold"}</span></div><p>{time.format(b.startAt)} – {time.format(b.endAt)} MYT</p><p className="text-xs text-slate-500">Robotics · 60 minutes</p>{cancelBooking&&b.canModify&&!pending&&<>{confirmId===b.bookingId?<div className="space-y-2"><p>Cancel this reservation?</p><div className="flex gap-3"><button type="button" disabled={busy||disabled} onClick={()=>void cancel(b)} className="font-bold text-rose-700">Confirm cancellation</button><button type="button" onClick={()=>setConfirmId("")} className="font-bold text-sky-700">Keep booking</button></div></div>:<button type="button" disabled={busy||disabled} onClick={()=>setConfirmId(b.bookingId)} className="font-bold text-rose-700 disabled:opacity-40">Cancel booking</button>}</>}{onReschedule&&b.canModify&&!pending&&!confirmId&&<button type="button" disabled={busy||disabled} onClick={()=>onReschedule(b)} className="ml-3 font-bold text-sky-700 disabled:opacity-40">Reschedule</button>}{cancelBooking&&!b.canModify&&<p className="text-xs text-slate-500">Cancellation unavailable.</p>}</article>)}<p className="text-xs text-slate-500">Checked with Wix at {time.format(data.serverNow)} MYT. {cancelBooking?"Cancel or reschedule at least two hours before start.":"Ask your parent to manage reservations."}</p></>}{pending&&<button type="button" disabled={busy||disabled} onClick={()=>void cancel()} className="w-full rounded-xl border border-rose-200 p-2 text-sm font-bold text-rose-700">{busy?"Confirming cancellation…":"Retry same cancellation"}</button>}{message&&<p role="status" className="text-sm">{message}</p>}</div>;
}
