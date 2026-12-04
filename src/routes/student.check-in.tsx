import {m1ProgressEnabled} from "@/lib/m1-progress";
import {captureNicknameCheckin,captureNicknameBookingHistory,type BookingHistory} from "@/lib/student-auth-wix.mjs";
import {createFileRoute,useNavigate} from "@tanstack/react-router";
declare const __J12345_STUDENT_PREVIEW__:boolean;
import {useState,useEffect,useRef} from "react";
import {KeyRound,Clock,ShieldAlert} from "lucide-react";
export const Route=createFileRoute("/student/check-in")({component:()=>m1ProgressEnabled?<M1CheckIn/>:__J12345_STUDENT_PREVIEW__?<main className="p-6 text-center"><h1 className="text-xl font-bold">Lab check-in</h1><p>Open your verified student profile to enter the code from staff.</p><a className="mt-4 inline-block rounded-xl bg-sky-700 px-4 py-3 font-bold text-white" href="/student/dashboard">My student profile</a></main>:<CheckIn/>,head:()=>({meta:[{title:"Lab check-in | BE STEM READY"},{name:"robots",content:"noindex, nofollow"}]})});
function CheckIn(){
 const [code,setCode]=useState("");
 return <main className="grid h-full place-items-center overflow-y-auto bg-[#f3faff] px-4 py-6 text-[#132654]"><section className="w-full max-w-md space-y-5 rounded-3xl border border-sky-100 bg-white p-6 shadow-sm">
 <img src="/home/be-stem-ready-logo.svg" alt="BE STEM READY" className="mx-auto h-14 max-w-full object-contain"/><div className="mx-auto grid size-16 place-items-center rounded-2xl bg-sky-50 text-sky-600"><KeyRound className="size-8"/></div>
 <div className="text-center"><h1 className="text-2xl font-black">Check in to the Lab</h1><p className="mt-2 text-sm leading-6 text-slate-600">Ask a member of staff for your eight-digit code when you arrive for your booking.</p></div>
 <div className="space-y-3"><label htmlFor="lab-code" className="block text-sm font-bold">Your check-in code</label><input id="lab-code" inputMode="numeric" autoComplete="off" maxLength={8} value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,"").slice(0,8))} className="min-h-14 w-full rounded-xl border border-sky-200 px-3 text-center text-2xl font-bold tracking-widest" placeholder="00000000"/><button type="button" disabled className="min-h-12 w-full cursor-not-allowed rounded-xl bg-slate-200 px-4 font-bold text-slate-600">Check in &amp; open course</button></div>
 <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><ShieldAlert className="size-5 shrink-0"/><p>Development interface only. The server-side code service and course lock are not connected. This screen does not protect existing course pages or files.</p></div>
 <p className="flex items-center justify-center gap-2 text-center text-xs text-slate-500"><Clock className="size-4"/> Access will be limited to your booked session.</p>
 </section></main>;
}

function M1CheckIn(){
 const navigate=useNavigate();
 const [code,setCode]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[until,setUntil]=useState<number|null>(null),[fallback,setFallback]=useState(false),[signedIn,setSignedIn]=useState(false),[rev,setRev]=useState(0);
 const [verified,setVerified]=useState(false),[online,setOnline]=useState(true);
 const lock=useRef(false),alive=useRef(false),generation=useRef(0),refreshPending=useRef(false);
 const time=(n:number)=>new Date(n).toLocaleTimeString("en-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"2-digit",minute:"2-digit"});
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
 useEffect(()=>{
  const changed=()=>{generation.current++;setUntil(null);setVerified(false);setSignedIn(false);setCode("");setFallback(false);setMessage("Sign in again to check in.");setLoading(false);setRev(n=>n+1);};
  const invalidate=()=>{generation.current++;setUntil(null);setVerified(false);setCode("");setLoading(false);};
  const refresh=()=>{invalidate();if(lock.current){refreshPending.current=true;return;}setRev(n=>n+1);};
  const offline=()=>{invalidate();setOnline(false);setFallback(false);setMessage("Connection lost. Reconnect to verify attendance. Your code will not be resubmitted.");};
  const connected=()=>{setOnline(true);refresh();};
  const visible=()=>{if(document.visibilityState==="visible"&&navigator.onLine)refresh();};
  setOnline(navigator.onLine);
  window.addEventListener("bsr-s2-session-changed",changed);window.addEventListener("offline",offline);window.addEventListener("online",connected);document.addEventListener("visibilitychange",visible);
  return()=>{window.removeEventListener("bsr-s2-session-changed",changed);window.removeEventListener("offline",offline);window.removeEventListener("online",connected);document.removeEventListener("visibilitychange",visible);};
 },[]);
 useEffect(()=>{
  let active=true;const run=++generation.current;
  const a=captureNicknameCheckin({storage:sessionStorage});
  setSignedIn(Boolean(a));setUntil(null);setVerified(false);setLoading(true);
  if(!navigator.onLine){setOnline(false);setLoading(false);setMessage("You are offline. Reconnect to verify attendance.");return;}
  if(!a){setMessage("Sign in with your student nickname first.");setLoading(false);return;}
  setMessage("Checking attendance…");
  void a.status().then(r=>{
   if(!active||run!==generation.current)return;
   if(r.ok&&r.status==="CHECKIN_STATUS"){setVerified(true);if(r.pass&&r.pass.validUntil>Date.now()){setUntil(r.pass.validUntil);setMessage("Check-in confirmed by Wix.");}else if(r.pass){setVerified(false);setMessage("Session time could not be confirmed. Refresh or ask your instructor.");}else setMessage("Enter the six-digit classroom code from your instructor.");}
   else if(r.status==="STUDENT_AUTH_REQUIRED"){setSignedIn(false);setMessage("Sign in again to check in.");}
   else setMessage("Wix could not verify attendance. Refresh status before entering a code.");
  }).catch(()=>{if(active&&run===generation.current)setMessage("Connection unavailable. Refresh status before entering a code.");}).finally(()=>{if(active&&run===generation.current)setLoading(false);});
  return()=>{active=false;};
 },[rev]);
 useEffect(()=>{if(until!==null)void navigate({to:"/student/lab-session",replace:true});},[until,navigate]);
 useEffect(()=>{if(!until)return;const timer=window.setTimeout(()=>{setUntil(null);setRev(n=>n+1);},Math.min(3600000,Math.max(1000,until-Date.now())));return()=>window.clearTimeout(timer);},[until]);
 async function join(){
  if(lock.current||loading||!signedIn||!verified||!online||!navigator.onLine||until||!/^\d{6}$/.test(code))return;
  const a=captureNicknameCheckin({storage:sessionStorage});if(!a){setSignedIn(false);setMessage("Sign in again.");return;}
  lock.current=true;setBusy(true);setMessage("Checking in with Wix…");const run=generation.current;
  try{const r=await a.join(code,true);if(!alive.current||run!==generation.current)return;
   setCode("");
   if(r.ok&&r.status==="CHECKED_IN"&&r.validUntil&&r.validUntil>Date.now()){setUntil(r.validUntil);setMessage("Check-in confirmed by Wix.");return;}
   const messages:Record<string,string>={CLASSROOM_NOT_OPEN:"Ask your instructor to open the classroom and generate a code.",CLASSROOM_BOOKING_REQUIRED:"Your account could not be verified for this class. Ask your instructor.",SLOT_FULL:"This class is full. Ask your instructor about another session.",OVERLAPPING_BOOKING:"You already have an overlapping booking. Ask your instructor.",UPCOMING_LIMIT:"Your booking limit has been reached. Ask your instructor.",DEPOSIT_REQUIRED:"Your attendance deposit must be resolved before joining.",CLASSROOM_CODE_REFUSED:"Incorrect or replaced classroom code. Ask your instructor for the current code.",CLASSROOM_ATTEMPT_LIMIT:"Too many attempts. Wait five minutes or ask your instructor for help.",MEMBERSHIP_REQUIRED:"Your membership is not active. Ask your instructor.",CLASSROOM_STAFF_REQUIRED:"Your attendance or device needs staff assistance. Ask your instructor.",CLASSROOM_CHANGED:"Classroom details changed. Refresh before trying again.",STUDENT_AUTH_REQUIRED:"Sign in again.",COMMIT_UNCONFIRMED:"Check-in could not be confirmed. Refresh status before trying again.",LAB_TIMEOUT:"Wix did not confirm check-in within 45 seconds. Refresh status before entering the code again.",LAB_NETWORK_ERROR:"Connection to Wix failed. Refresh attendance status before retrying."};
   setMessage(messages[r.status]??"Wix could not confirm check-in. Refresh status or ask your instructor.");
   if(r.status==="STUDENT_AUTH_REQUIRED")setSignedIn(false);
   if(!["CLASSROOM_CODE_REFUSED","CLASSROOM_NOT_OPEN","CLASSROOM_BOOKING_REQUIRED","CLASSROOM_ATTEMPT_LIMIT","MEMBERSHIP_REQUIRED","CLASSROOM_STAFF_REQUIRED","INVALID_INPUT","SLOT_FULL","OVERLAPPING_BOOKING","UPCOMING_LIMIT","DEPOSIT_REQUIRED"].includes(r.status))setVerified(false);
  }catch{if(alive.current&&run===generation.current){setCode("");setVerified(false);setMessage("Check-in could not be confirmed. Refresh status before retrying.");}}
  finally{lock.current=false;if(alive.current){setBusy(false);if(refreshPending.current){refreshPending.current=false;setRev(n=>n+1);}}}
 }
 if(fallback)return <div className="space-y-2"><button type="button" className="p-3 font-semibold text-sky-700" onClick={()=>{setFallback(false);setRev(n=>n+1);}}>Back to classroom code</button><IndividualCheckIn/></div>;
 return <main className="grid h-full place-items-center overflow-y-auto bg-sky-50 p-4"><section className="w-full max-w-md space-y-4 rounded-2xl border border-sky-100 bg-white p-6 shadow-sm">
 <KeyRound className="mx-auto size-10 text-sky-600" aria-hidden="true"/><h1 className="text-center text-2xl font-black">Join your robotics class</h1>
 <p className="text-center text-sm text-slate-600">Booked students and walk-ins can join with the same code, subject to availability, until the class ends. If you sign in again, enter the current code to recover eligible attendance without resetting your learning time.</p><p role="status" aria-live="polite" className="text-sm">{message}</p>
 {until?<><p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">Attendance confirmed until {time(until)} MYT</p><a href="/student/lab-session" className="block rounded-xl bg-sky-700 p-3 text-center font-bold text-white">Continue to Lab Session</a><p className="text-sm">Your Lab Session opens automatically after Wix verifies your attendance.</p></>:signedIn?<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void join();}}><label htmlFor="classroom-code" className="font-bold">Classroom code</label><input id="classroom-code" className="w-full rounded-xl border border-sky-200 p-4 text-center text-3xl font-bold tracking-widest" type="text" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="000000" value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6))} disabled={busy||loading||!verified||!online}/><button type="submit" disabled={busy||loading||!verified||!online||!/^\d{6}$/.test(code)} className="rounded-xl bg-sky-700 p-3 font-bold text-white disabled:opacity-40">{busy?"Checking in…":"Join Class"}</button></form>:null}
 {!signedIn&&!loading&&<a href="/auth/" className="block rounded-xl bg-sky-700 p-3 text-center font-bold text-white">Sign in to join classroom</a>}
 <button type="button" className="font-bold text-sky-700" disabled={busy||loading||!online} onClick={()=>{setVerified(false);setRev(n=>n+1);}}>Refresh status</button>
 {!until&&signedIn&&<button type="button" className="block text-sm font-semibold text-sky-700 underline" disabled={busy||loading||!online||!verified} onClick={()=>setFallback(true)}>Individual code or staff check-in</button>}
 <a href="/student/dashboard?section=booking" className="block text-sm font-bold text-sky-700 underline">Back to booking and attendance</a>
 </section></main>;
}

function IndividualCheckIn(){
 const [code,setCode]=useState(""),[items,setItems]=useState<BookingHistory["items"]>([]),[selected,setSelected]=useState(""),[message,setMessage]=useState("Checking booking…"),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[until,setUntil]=useState<number|null>(null),[rev,setRev]=useState(0);
 const lock=useRef(false),alive=useRef(false),deadline=useRef(0),serverClock=useRef<{started:number;serverNow:number}|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;setLoading(true);setItems([]);setSelected("");setUntil(null);deadline.current=0;serverClock.current=null;setCode("");
  const a=captureNicknameCheckin({storage:sessionStorage}),h=captureNicknameBookingHistory({storage:sessionStorage});
  if(!a||!h){setMessage("Sign in with your student nickname first.");setLoading(false);return;}
  const started=performance.now();
  void Promise.all([a.status(),h()]).then(([s,r])=>{
   if(!active)return;
   if(!s.ok||!r.ok||!r.bookingHistory){setMessage("Wix could not confirm your check-in or booking. Refresh status before trying again.");return;}
   const v=r.bookingHistory;serverClock.current={started,serverNow:v.serverNow};
   const rows=v.items.filter(b=>["booked","attended"].includes(b.bookingStatus)&&v.serverNow>=b.startAt&&v.serverNow<b.endAt);
   if(s.pass&&s.pass.validUntil>v.serverNow){deadline.current=started+s.pass.validUntil-v.serverNow;if(deadline.current>performance.now()){setUntil(s.pass.validUntil);setMessage("Check-in confirmed by Wix.");return;}}
   setItems(rows);setSelected(rows[0]?.bookingId??"");setMessage(rows.length?"Enter your six-digit code, or continue after staff confirms your attendance.":"No current Robotics booking. You can check in during your booked session.");
  }).catch(()=>{if(active)setMessage("Wix is unavailable. Refresh status to retry.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[rev]);
 useEffect(()=>{if(until!==null)window.location.replace("/student/lab-session");},[until]);
 useEffect(()=>{if(!until)return;const timer=setTimeout(()=>{setUntil(null);setRev(n=>n+1);},Math.max(0,deadline.current-performance.now()));return()=>clearTimeout(timer);},[until]);
 async function submitCheckin(method:"code"|"manual"){
  const booking=items.find(b=>b.bookingId===selected);
  if(lock.current||loading||until||!booking||(method==="code"?!/^\d{6}$/.test(code):booking.bookingStatus!=="attended"))return;
  const a=captureNicknameCheckin({storage:sessionStorage});if(!a){setMessage("Sign in again before checking in.");return;}
  lock.current=true;setBusy(true);setMessage(method==="manual"?"Confirming staff check-in with Wix…":"Verifying code with Wix…");
  try{const r=await (method==="manual"?a.claimManual(selected):a.redeem(selected,code));if(!alive.current)return;setCode("");
   if(r.ok&&r.status==="CHECKED_IN"&&r.validUntil){
    // The transport already validates the exact booking receipt or reconciles it
    // against a fresh verified pass. Anchor the display to the earlier server
    // observation, conservatively subtracting all elapsed request time.
    const sample=serverClock.current;
    const remainingDeadline=sample?sample.started+r.validUntil-sample.serverNow:0;
    if(remainingDeadline>performance.now()){
     deadline.current=remainingDeadline;setItems([]);setSelected("");setUntil(r.validUntil);setMessage("Check-in confirmed by Wix.");
    }else{setMessage("Check-in confirmed. Refreshing your session…");setLoading(true);setRev(n=>n+1);}
   }
   else setMessage(method==="manual"?"Manual check-in access could not be confirmed. Refresh status or ask your instructor for help.":"Code refused or unconfirmed. Refresh status, ask for a new code, or request manual check-in.");
  }catch{if(alive.current){setCode("");setMessage("Check-in could not be confirmed. Refresh status before retrying.");}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const manualReady=items.some(b=>b.bookingId===selected&&b.bookingStatus==="attended");
 const time=(n:number)=>new Date(n).toLocaleTimeString("en-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"2-digit",minute:"2-digit"});
 return <main className="grid h-full place-items-center overflow-y-auto bg-sky-50 p-4"><section className="w-full max-w-md space-y-4 rounded-2xl border border-sky-100 bg-white p-6 shadow-sm">
 <KeyRound className="mx-auto size-10 text-sky-600" aria-hidden="true"/><h1 className="text-center text-2xl font-black">Robotics lab check-in</h1>
 <p className="text-center text-sm text-slate-600">Use the code from your instructor, or continue after your instructor confirms your attendance manually.</p><p role="status" aria-live="polite">{message}</p>
 {until?<><p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">Checked in until {time(until)} MYT</p><a href="/student/lab-session" className="block rounded-xl bg-sky-700 p-3 text-center font-bold text-white">Continue to Lab Session</a></>:items.length>0&&!loading?<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void submitCheckin("code");}}>
 <label htmlFor="current-booking">Current booking</label><select id="current-booking" className="w-full rounded-lg border p-3" value={selected} onChange={e=>{setSelected(e.target.value);setCode("");}} disabled={busy}>{items.map(b=><option key={b.bookingId} value={b.bookingId}>{time(b.startAt)} – {time(b.endAt)} MYT</option>)}</select>
 <label htmlFor="checkin-code" className="font-bold">Six-digit code</label><input id="checkin-code" className="w-full rounded-xl border border-sky-200 p-4 text-center text-3xl font-bold tracking-widest" type="text" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="000000" value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6))} disabled={busy} aria-describedby="code-help"/>
 <p id="code-help" className="text-xs text-slate-600">Your code is single-use and expires after up to five minutes.</p><button type="submit" disabled={busy||!selected||!/^\d{6}$/.test(code)} className="rounded-xl bg-sky-700 p-3 font-bold text-white disabled:opacity-40">{busy?"Checking in…":"Check in with code"}</button>
 <div className="space-y-2 rounded-xl border border-slate-200 p-3">
  <p className="font-bold">Staff check-in</p>
  <p className="text-xs text-slate-600">{manualReady?"Attendance is recorded. Wix will verify manual access before continuing.":"Ask your instructor to confirm your attendance, then refresh status."}</p>
  <button type="button" disabled={busy||!manualReady} onClick={()=>void submitCheckin("manual")} className="w-full rounded-xl border border-sky-700 p-3 font-bold text-sky-700 disabled:opacity-40">Continue without code</button>
 </div></form>:null}
 <button type="button" className="font-bold text-sky-700" onClick={()=>{setLoading(true);setRev(n=>n+1);}} disabled={busy||loading}>Refresh status</button>
 <p className="text-xs text-slate-600">Verified attendance automatically opens your Lab Session for the remaining booked time.</p><a href="/student/dashboard?section=booking" className="block text-sm font-bold text-sky-700 underline">Back to booking and attendance</a></section></main>;
}
