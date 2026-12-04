import {ALLOWED_HOURS} from "@/lib/centre-hours.mjs";
import {BookingHistoryPanel,type BookingHistoryReader} from "@/components/booking-history-panel";
import {WaitlistPanel} from "@/components/waitlist-panel";
import type {WaitlistAction} from "@/lib/parent-onboarding.mjs";
import {UpcomingBookingsPanel,type UpcomingReader,type CancelBooking} from "@/components/upcoming-bookings-panel";
import {useEffect,useRef,useState} from "react";
import type {BookingConfirmation} from "@/lib/parent-onboarding.mjs";
import type {BookingAvailability,UpcomingBookings} from "@/lib/student-auth-wix.mjs";
type Reader=()=>Promise<{ok:boolean;status:string;availability?:BookingAvailability}>;
const time=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"numeric",minute:"2-digit"});
type Book=(day:string,hour:number,requestId:string)=>Promise<{ok:boolean;status:string;booking?:BookingConfirmation}>;
type Reschedule=(bookingId:string,revision:string,day:string,hour:number,requestId:string)=>Promise<{ok:boolean;status:string;booking?:BookingConfirmation}>;
export function BookingAvailabilityPanel({openReader,book,openUpcomingReader,cancelBooking,rescheduleBooking,waitlist,openBookingHistory}:{openReader:()=>Reader|null;book?:Book;openUpcomingReader?:()=>UpcomingReader|null;cancelBooking?:CancelBooking;rescheduleBooking?:Reschedule;waitlist?:WaitlistAction;openBookingHistory?:()=>BookingHistoryReader|null}){
 const [data,setData]=useState<BookingAvailability|null>(null),[status,setStatus]=useState("loading"),[day,setDay]=useState(""),[rev,setRev]=useState(0);
 const generation=useRef(0),bookingLock=useRef(false),alive=useRef(true);
 const [waitTarget,setWaitTarget]=useState<{day:string;hour:number}|null>(null);
 const [moving,setMoving]=useState<UpcomingBookings["items"][number]|null>(null);
 const [selected,setSelected]=useState<{day:string;hour:number;startAt:number;endAt:number}|null>(null),[pending,setPending]=useState<{day:string;hour:number;requestId:string;original?:{bookingId:string;revision:string}}|null>(null),[bookingBusy,setBookingBusy]=useState(false),[message,setMessage]=useState(""),[confirmed,setConfirmed]=useState<BookingConfirmation|null>(null);
 // A fresh selection must still exist in the latest authoritative availability snapshot.
 const selectionAvailable=!!selected&&status==="ready"&&data?.membershipStatus==="active"&&!!data.days.find(d=>d.day===selected.day)?.slots.some(s=>s.hour===selected.hour&&s.startAt===selected.startAt&&s.endAt===selected.endAt&&s.remaining>0&&s.withinMembership);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function reserve(){
  if(!book||bookingLock.current||(!pending&&(!selected||!selectionAvailable)))return;
  const cmd=pending??{day:selected!.day,hour:selected!.hour,requestId:crypto.randomUUID(),...(moving?{original:{bookingId:moving.bookingId,revision:moving.revision}}:{})};
  bookingLock.current=true;setBookingBusy(true);setPending(cmd);setMessage("");setConfirmed(null);
  try{
   const r=cmd.original&&rescheduleBooking?await rescheduleBooking(cmd.original.bookingId,cmd.original.revision,cmd.day,cmd.hour,cmd.requestId):await book(cmd.day,cmd.hour,cmd.requestId);
   if(!alive.current)return;
   if(r.ok&&r.booking){setPending(null);setSelected(null);setMoving(null);setConfirmed(r.booking);setRev(n=>n+1);return;}
   // Only explicitly rejected commands may be discarded; unknown outcomes may have committed.
   const code=typeof r.status==="string"&&/^[A-Z][A-Z0-9_]{0,63}$/.test(r.status)?r.status:"UNRECOGNIZED_RESPONSE";
   const messages:Record<string,string>={
    RESCHEDULE_CLOSED:"Rescheduling closes two hours before the original session.",
    BOOKING_CHANGED:"Original booking changed. Refresh the list.",
    SAME_SLOT:"Choose a different session.",
    SLOT_FULL:"That session is full. Choose another time.",
    OVERLAPPING_BOOKING:"This student already has an overlapping booking.",
    UPCOMING_LIMIT:"The seven-upcoming-booking limit has been reached.",
    MEMBERSHIP_REQUIRED:"An active membership covering the session is required.",
    DEPOSIT_REQUIRED:"A previous attendance issue requires staff review.",
    INVALID_INPUT:"The booking request was rejected as invalid. Refresh availability.",
    INVALID_SLOT:"This session is no longer bookable. Select an available time.",
    SLOT_CHANGED:"Session availability changed while confirming. Select an available time."
   };
   const routeRejected=r.ok===false&&code==="BOOKING_ROUTE_UNAVAILABLE";
   // A first-attempt routing refusal cannot have committed; a later refusal cannot settle an earlier uncertain attempt.
   const rejected=r.ok===false&&!pending&&(Object.hasOwn(messages,code)||routeRejected&&!pending);
   if(rejected){setPending(null);setSelected(null);if(["BOOKING_CHANGED","RESCHEDULE_CLOSED"].includes(code))setMoving(null);}
   // Read-only refresh can reveal a persisted booking even when the response was lost.
   setRev(n=>n+1);
   const diagnostic=r.ok===true?"BOOKING_CONFIRMATION_MISSING":code;
   setMessage((routeRejected?rejected?"Booking service requires a backend update. No reservation was created.":"Booking service requires a backend update. Earlier request remains unconfirmed; retry only the same request.":rejected?messages[code]:code==="SIGN_IN_REFUSED"?"The booking service rejected this operation. It may need a backend update. Your original request is preserved; do not create a second booking.":code==="STUDENT_AUTH_REQUIRED"||code==="NOT_AUTHORIZED"?"Booking not authorized. Check your student sign-in; do not submit a new booking until the original is resolved.":"Booking is unconfirmed. Check Upcoming bookings; retry only the same request if needed.")+" ["+diagnostic+"]");
  }catch{if(alive.current){setMessage("Booking is unconfirmed. Check Upcoming bookings; retry only the same request if needed. [BOOKING_REQUEST_UNCONFIRMED]");setRev(n=>n+1);}}
  finally{bookingLock.current=false;if(alive.current)setBookingBusy(false);}
 }
 useEffect(()=>{
  const read=openReader(),g=++generation.current;setSelected(null);setData(null);setStatus("loading");
  const invalidate=()=>{generation.current++;setSelected(null);setData(null);setStatus("error");};
  window.addEventListener("bsr-s2-session-changed",invalidate);
  if(!read)setStatus("error");else void read().then(r=>{if(g!==generation.current)return;if(!r.ok||!r.availability){setStatus("error");return;}const a=r.availability;setData(a);setDay(d=>a.days.some(x=>x.day===d)?d:a.days[0]?.day??"");setStatus("ready");}).catch(()=>{if(g===generation.current)setStatus("error");});
  return()=>{generation.current++;window.removeEventListener("bsr-s2-session-changed",invalidate);};
 },[openReader,rev]);
 return <section aria-label="Robotics session availability" className="space-y-3 rounded-2xl border border-sky-100 bg-white p-4 text-[#132654]"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black">Robotics session availability</h2><button type="button" onClick={()=>{setSelected(null);setStatus("loading");setRev(n=>n+1);}} disabled={status==="loading"||bookingBusy} className="text-sm font-bold text-sky-700 disabled:opacity-40">Refresh</button></div><p className="text-xs text-slate-600">One-hour sessions · Malaysia time · {book?"Choose a session to reserve for your student.":"View only. Ask your parent to make a reservation."}</p>{moving&&<div className="rounded-xl bg-sky-50 p-3 text-sm"><p className="font-bold">Rescheduling {moving.day} · {time.format(moving.startAt)} MYT</p><p>Choose a new session below. Your old reservation stays in place unless the move succeeds.</p><button type="button" disabled={bookingBusy||!!pending} onClick={()=>{setMoving(null);setSelected(null);setMessage("");}} className="mt-2 font-bold text-sky-700 disabled:opacity-40">Keep original booking</button></div>}{status==="loading"?<p role="status">Checking Wix availability…</p>:!data?<p role="alert" className="text-sm text-rose-700">Availability could not be confirmed. Refresh to try again.</p>:<><label className="block text-sm font-bold">Choose date<select className="mt-1 w-full rounded-xl border border-sky-200 bg-white p-2" value={day} disabled={bookingBusy||!!pending} onChange={e=>{setDay(e.target.value);setSelected(null);}}>{data.days.map(d=><option key={d.day} value={d.day}>{d.day}</option>)}</select></label>{data.closures?.some(e=>e.day===day)&&<p className="text-sm text-amber-800">This date has a scheduled centre closure. Closed sessions are unavailable.</p>}{data.days.find(d=>d.day===day)?.slots.length===0&&<p className="text-sm text-slate-600">No remaining operating slots for this date.</p>}{data.membershipStatus!=="active"&&<p className="text-sm text-amber-800">Active membership is required for future reservations.</p>}<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{data.days.find(d=>d.day===day)?.slots.map(s=><div key={s.startAt} className="rounded-xl border border-sky-100 p-3"><p className="text-sm font-bold">{time.format(s.startAt)} – {time.format(s.endAt)}</p><p className={"text-xs "+(s.remaining?"text-emerald-700":"text-slate-600")}>{s.remaining?s.remaining+" places available":"Full / waitlist"}</p><p className="text-xs text-slate-500">Session capacity: {data.capacityWeek?.[(new Date(s.startAt+28800000).getUTCDay()+6)%7]?.[ALLOWED_HOURS.indexOf(s.hour)]??data.capacity}</p>{!s.withinMembership&&<p className="text-xs text-amber-800">Outside membership</p>}{book&&<button type="button" disabled={bookingBusy||!!pending||!s.withinMembership||s.remaining===0||moving?.startAt===s.startAt} onClick={()=>{setSelected({day,hour:s.hour,startAt:s.startAt,endAt:s.endAt});setConfirmed(null);setMessage("");}} className="mt-2 w-full rounded-lg border border-sky-200 p-2 text-xs font-bold text-sky-700 disabled:opacity-40">{selected?.startAt===s.startAt?"Selected":"Select session"}</button>}{waitlist&&!moving&&s.remaining===0&&s.withinMembership&&<button type="button" disabled={bookingBusy||!!pending} onClick={()=>setWaitTarget({day,hour:s.hour})} className="mt-2 w-full rounded-lg border border-sky-200 p-2 text-xs font-bold text-sky-700">Join waiting list</button>}</div>)}</div>{!data.days.find(d=>d.day===day)?.slots.length&&<p className="text-sm">No remaining sessions for this date.</p>}<p className="text-xs text-slate-500">Availability at {time.format(data.serverNow)} MYT. Availability is not a reservation.</p></>}{book&&selected&&selectionAvailable&&!pending&&<div className="rounded-xl bg-sky-50 p-3 text-sm"><p className="font-bold">Confirm {selected.day} · {time.format(selected.startAt)} – {time.format(selected.endAt)} MYT</p><p>No additional payment for this membership session.</p><button type="button" disabled={bookingBusy||!selectionAvailable} onClick={()=>void reserve()} className="mt-2 w-full rounded-xl bg-sky-600 p-3 font-bold text-white">{moving?"Confirm reschedule":"Confirm booking"}</button></div>}{pending&&<button type="button" disabled={bookingBusy} onClick={()=>void reserve()} className="w-full rounded-xl bg-sky-600 p-3 text-sm font-bold text-white disabled:opacity-40">{bookingBusy?"Confirming with Wix…":pending.original?"Retry same reschedule":"Retry same booking"}</button>}{message&&<p role="alert" className="text-sm text-rose-700">{message}</p>}{confirmed&&<div role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"><p className="font-bold">{confirmed.bookingStatus==="booked"?"Booking confirmed":"Existing booking: "+confirmed.bookingStatus}</p><p>{confirmed.day} · {time.format(confirmed.startAt)} – {time.format(confirmed.endAt)} MYT</p><p>Robotics · Wix record confirmed</p></div>}{waitlist&&<WaitlistPanel action={waitlist} target={waitTarget} clearTarget={()=>setWaitTarget(null)} refreshVersion={rev} disabled={bookingBusy||!!pending||!!moving} onChanged={()=>{setSelected(null);setConfirmed(null);setRev(n=>n+1);}}/>}{openUpcomingReader&&<UpcomingBookingsPanel openReader={openUpcomingReader} refreshVersion={rev} {...(cancelBooking?{cancelBooking}:{})} disabled={bookingBusy||!!pending||!!moving} {...(rescheduleBooking?{onReschedule:(b:UpcomingBookings["items"][number])=>{setMoving(b);setSelected(null);setConfirmed(null);setMessage("");setRev(n=>n+1);}}:{})} onCancelled={()=>{setSelected(null);setConfirmed(null);setRev(n=>n+1);}}/>}{openBookingHistory&&<BookingHistoryPanel openReader={openBookingHistory} refreshVersion={rev}/>}</section>;
}
