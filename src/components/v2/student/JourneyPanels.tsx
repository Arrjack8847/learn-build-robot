import {useEffect,useRef,useState} from "react";
import {CalendarDays,Clock3,Radio,Bot,ShieldCheck,Trophy} from "lucide-react";
import {slotList,slotCommand,grantDisplay,completionPayload,visibleAwards,type Activity,type CalendarView,type GrantProjection,type Award,type Slot,type SlotCommand,type Details} from "./student-journey.mjs";
import {registrationStep,type Attempt,type ViewBoundary} from "./student-state.mjs";
const primary="min-h-12 rounded-xl bg-sky-700 px-4 py-3 font-bold text-white disabled:opacity-40";
const outline="min-h-12 rounded-xl border border-sky-200 bg-white px-3 py-2 font-bold disabled:opacity-40";
const panel="space-y-3 rounded-2xl border border-sky-100 bg-white p-4";
const field="mt-1 block min-h-12 w-full rounded-xl border border-slate-300 px-3";
const fmt=(t:number)=>new Date(t).toLocaleTimeString("en-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"numeric",minute:"2-digit"});
export type JourneyAdapter={reserve:(command:SlotCommand)=>Promise<void>;signOut:()=>Promise<void>;refresh:()=>Promise<void>};
export function SessionCalendar({view,principal,reserve}:{view:CalendarView;principal:string;reserve?:JourneyAdapter["reserve"]}){
 return <CalendarBody key={principal} view={view} principal={principal} reserve={reserve}/>;
}
function CalendarBody({view,principal,reserve}:{view:CalendarView;principal:string;reserve?:JourneyAdapter["reserve"]}){
 const days=[...new Set(view.studentId===principal?view.slots.map(s=>s.day):[])].sort();
 const [day,setDay]=useState(""),[activity,setActivity]=useState<Activity>("robotics"),[selected,setSelected]=useState<Slot|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false);
 const [heldSnapshot,setHeldSnapshot]=useState<number|null>(null);
 const activeDay=days.includes(day)?day:days[0]??"";
 const slots=slotList(view,activeDay,activity,principal);
 const current=selected&&slots.find(s=>s.id===selected.id&&s.version===selected.version)||null;
 const command=slotCommand(view,current,principal);
 async function confirm(){if(!reserve||!command||lock.current||heldSnapshot===view.serverNow)return;lock.current=true;setHeldSnapshot(view.serverNow);setBusy(true);setMessage("");try{await reserve(command);setSelected(null);setMessage("Request received. Refresh for the confirmed reservation or waiting-list status.");}catch{setMessage("Request unconfirmed. Refresh before retrying.");}finally{lock.current=false;setBusy(false);}}
 return <section className={panel}><div className="flex items-center gap-2"><CalendarDays className="size-5 text-sky-700"/><h2 className="text-lg font-black">Choose your next adventure</h2></div>
 <div className="grid grid-cols-2 gap-2" aria-label="Activity">{(["robotics","drone"] as const).map(a=><button type="button" key={a} className={outline+(activity===a?" ring-2 ring-sky-600":"")} aria-pressed={activity===a} disabled={busy} onClick={()=>{setActivity(a);setSelected(null);}}>{a==="robotics"?<Bot className="mx-auto mb-1 size-5"/>:<Radio className="mx-auto mb-1 size-5"/>}{a==="robotics"?"Robotics":"Drone"}</button>)}</div>
 <p className="text-sm text-slate-600">Available dates and capacity are supplied by the scheduling service. Malaysia time.</p>
 <div className="flex flex-wrap gap-2" aria-label="Available dates">{days.map(d=><button type="button" key={d} className={outline+(activeDay===d?" ring-2 ring-sky-600":"")} aria-pressed={activeDay===d} disabled={busy} onClick={()=>{setDay(d);setSelected(null);}}>{d}</button>)}</div>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{slots.map(s=><button key={s.id} type="button" disabled={busy} aria-pressed={current?.id===s.id} onClick={()=>setSelected(s)} className={outline+(current?.id===s.id?" ring-2 ring-sky-600":"")}><span className="block">{fmt(s.startAt)}</span><span className="block text-xs font-medium">{s.remaining? s.remaining+" of "+s.capacity+" available":"Full · waiting list"}</span></button>)}</div>
 {!slots.length&&<p role="status">No available sessions for this selection.</p>}{current&&<div className="rounded-xl bg-sky-50 p-3"><p className="font-bold">{current.activity} · {current.day} · {fmt(current.startAt)}</p><p>{current.remaining?"Confirm your session":"Join the waiting list; an offer is valid for 30 minutes."}</p><button type="button" disabled={busy||!reserve||!command||heldSnapshot===view.serverNow} onClick={()=>void confirm()} className={primary+" mt-2"}>{current.remaining?"Confirm booking":"Join waiting list"}</button>{(!command||!reserve)&&<p className="mt-2 text-xs">Preview or policy unavailable — no reservation will be made.</p>}</div>}{heldSnapshot===view.serverNow&&<p role="status">Refresh your account before another booking request.</p>}{message&&<p role="status">{message}</p>}</section>;
}
export function LearningClock({view,grant,principal,onExpire}:{view:ViewBoundary;grant:GrantProjection|null;principal:string;onExpire?:()=>void}){
 return <ClockBody key={principal+":"+grant?.version+":"+view.serverNow} view={view} grant={grant} principal={principal} onExpire={onExpire}/>;
}
function ClockBody({view,grant,principal,onExpire}:{view:ViewBoundary;grant:GrantProjection|null;principal:string;onExpire?:()=>void}){
 const [elapsed,setElapsed]=useState(0);const reported=useRef(false);
 useEffect(()=>{const start=performance.now();const timer=window.setInterval(()=>setElapsed(Math.max(0,performance.now()-start)),250);return()=>window.clearInterval(timer);},[]);
 const display=grantDisplay(view,grant,principal,elapsed);
 useEffect(()=>{if(display.state==="expired"&&!reported.current){reported.current=true;onExpire?.();}},[display.state,onExpire]);
 return <section className="rounded-2xl border border-sky-100 bg-sky-50 p-4"><div className="flex gap-2 items-center"><Clock3 className="size-5"/><h2 className="font-black">Learning access</h2></div>{display.state==="active"?<><p className="mt-2 text-3xl font-black tabular-nums">{Math.floor(display.seconds/60)}:{String(display.seconds%60).padStart(2,"0")}</p><p className="text-xs">Estimated remaining time from server snapshot. The server enforces access.</p></>:<p role="status" className="mt-2">{display.state==="expired"?"Session ended. Learning is locked.":display.state==="other-device"?"Learning is active on another device.":display.state==="pending"?"Session timing policy is awaiting approval.":"Waiting for centre-authorized learning access."}</p>}</section>;
}
export function AwardPreview({view,principal}:{view:{studentId:string;awards:Award[]};principal:string}){
 const awards=visibleAwards(view,principal);
 return <section className={panel}><h2 className="flex items-center gap-2 font-black"><Trophy className="size-5 text-amber-500"/> Badges and certificates</h2>{awards.length?<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{awards.map(a=><div key={a.id} className="rounded-xl bg-amber-50 p-3"><p className="text-xs uppercase">{a.kind}</p><p className="font-bold">{a.title}</p></div>)}</div>:<p>No awards yet. Keep exploring!</p>}<p className="text-xs text-slate-600">Monthly and all-time rankings await the approved scoring policy.</p></section>;
}
// Parent proof and attempt are server-owned; this is not an OTP/payment authority.
export type OnboardingAdapter={consentNotice?:{version:string;text:string};requestEmail:(email:string)=>Promise<void>;verifyEmail:(code:string)=>Promise<void>;consent:(version:string)=>Promise<void>;checkout:(attemptId:string)=>Promise<void>;resume:()=>Promise<void>;complete:(payload:Details&{attemptId:string})=>Promise<void>;recover:()=>Promise<void>};
export function Onboarding({attempt,principalAttemptId,adapter}:{attempt:Attempt|null;principalAttemptId:string;adapter?:OnboardingAdapter}){
 return <OnboardingBody key={principalAttemptId} attempt={attempt} principalAttemptId={principalAttemptId} adapter={adapter}/>;
}
function OnboardingBody({attempt,principalAttemptId,adapter}:{attempt:Attempt|null;principalAttemptId:string;adapter?:OnboardingAdapter}){
 const [email,setEmail]=useState(""),[code,setCode]=useState(""),[accepted,setAccepted]=useState(false),[details,setDetails]=useState<Details>({name:"",dob:"",nickname:"",pin:""}),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false);
 const step=registrationStep(attempt,principalAttemptId);
 const live=!!adapter&&(!attempt||attempt.source==="verified");
 async function run(fn:()=>Promise<void>){if(lock.current||!live)return;lock.current=true;setBusy(true);setMessage("");try{await fn();setMessage("Request received. Refresh to confirm registration status.");}catch{setMessage("Request unconfirmed. Resume registration before retrying.");}finally{lock.current=false;setBusy(false);}}
 const disabled=busy||!live;
 return <section className={panel}><h1 className="text-2xl font-black">Begin your STEM journey</h1><p>One-time parent assistance, then your own nickname and PIN.</p><ol className="grid gap-2 text-sm sm:grid-cols-2">{["Parent verification & consent","RM360 monthly membership","Student details & nickname","Account confirmation"].map((s,i)=><li key={s} className="rounded-xl bg-sky-50 p-3"><strong>{i+1}.</strong> {s}</li>)}</ol>
 {!live&&<p role="status" className="rounded-xl bg-amber-50 p-3">Fictional design preview. No real email, identity, payment or PIN should be entered.</p>}
 {(step==="unavailable"||step==="consent")&&<><label className="block font-bold">Parent email<input type="email" autoComplete="email" value={email} disabled={disabled} onChange={e=>setEmail(e.target.value)} className={field}/></label><button type="button" className={primary} disabled={disabled||!email.includes("@")} onClick={()=>adapter&&void run(()=>adapter.requestEmail(email.trim()))}>Send verification code</button><label className="block font-bold">Verification code<input value={code} inputMode="numeric" autoComplete="one-time-code" disabled={disabled} onChange={e=>setCode(e.target.value)} className={field}/></label><button type="button" className={outline} disabled={disabled||!code} onClick={()=>{const value=code;setCode("");if(adapter)void run(()=>adapter.verifyEmail(value));}}>Verify email</button>{step==="consent"&&<>{adapter?.consentNotice?<><p className="whitespace-pre-wrap rounded-xl bg-sky-50 p-3">{adapter.consentNotice.text}</p><label className="flex gap-2"><input type="checkbox" disabled={disabled} checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> Parent acknowledges the displayed consent notice</label><button type="button" className={primary} disabled={disabled||!accepted} onClick={()=>{const version=adapter.consentNotice?.version;if(version)void run(()=>adapter.consent(version));}}>Confirm consent</button></>:<p role="status">Approved consent notice not available. Consent cannot be submitted.</p>}</>}</>}
 {step==="payment"&&<><p>RM360 per student per month · manual renewal · no deposit.</p><button type="button" className={primary} disabled={disabled} onClick={()=>adapter&&void run(()=>adapter.checkout(principalAttemptId))}>Continue to parent payment</button></>}
 {step==="payment-pending"&&<p role="status">Payment confirmation pending. Do not start another checkout.</p>}
 {step==="student-details"&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();const payload=completionPayload(attempt,principalAttemptId,details);setDetails(x=>({...x,pin:""}));if(payload&&adapter)void run(()=>adapter.complete(payload));}}><p className="flex items-center gap-2 text-emerald-800"><ShieldCheck className="size-5"/> Verified consent and payment</p>{(["name","dob","nickname","pin"] as const).map(k=><label className="block font-bold" key={k}>{({name:"Full name",dob:"Date of birth",nickname:"Unique nickname",pin:"Six-digit PIN"})[k]}<input required type={k==="dob"?"date":k==="pin"?"password":"text"} autoComplete={k==="pin"?"new-password":k==="nickname"?"username":undefined} inputMode={k==="pin"?"numeric":undefined} maxLength={k==="pin"?6:undefined} className={field} disabled={disabled} value={details[k]} onChange={e=>setDetails(x=>({...x,[k]:e.target.value}))}/></label>)}<button type="submit" className={primary} disabled={disabled||!completionPayload(attempt,principalAttemptId,details)}>Create student account</button></form>}
 {step==="complete"&&<p>Account confirmed. Sign in with your nickname and PIN.</p>}{["expired","review","fixture"].includes(step)&&<p role="status">Registration requires verified recovery or review. No further payment is permitted here.</p>}
 <div className="flex flex-wrap gap-2"><button type="button" className={outline} disabled={disabled} onClick={()=>adapter&&void run(adapter.resume)}>Resume registration</button><button type="button" className={outline} disabled={disabled} onClick={()=>adapter&&void run(adapter.recover)}>Parent-assisted recovery</button></div><p className="text-xs">Each sibling requires a separate account and payment. Recovery policy is subject to approval.</p>{message&&<p role="status">{message}</p>}</section>;
}
