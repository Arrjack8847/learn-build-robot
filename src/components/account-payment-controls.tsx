import {useCallback,useEffect,useRef,useState} from "react";
import {createParentConsentSession,sendParentOtp,submitParentEmail} from "@/lib/parent-onboarding.mjs";
import {ParentMembershipRenewal} from "@/components/parent-membership-renewal";
import {ParentDepositPanel} from "@/components/parent-deposit-panel";
import {ParentPinRecoveryPanel} from "@/components/parent-pin-recovery-panel";
import {BookingAvailabilityPanel} from "@/components/booking-availability-panel";
import {errorMessage} from "@/lib/parent-portal";

export function AccountPaymentControls({purpose="payments"}:{purpose?:"payments"|"booking"|"recovery"}){
 const booking=purpose==="booking";
 const recovery=purpose==="recovery";
 const noun=recovery?"recovery":booking?"booking":"payment";
 const [session]=useState(()=>createParentConsentSession());
 const openAvailability=useCallback(()=>session.availability,[session]);
 const openUpcoming=useCallback(()=>session.upcoming,[session]);
 const openHistory=useCallback(()=>session.bookingHistory,[session]);
 const [email,setEmail]=useState(""),[code,setCode]=useState(""),[notice,setNotice]=useState("");
 const [stage,setStage]=useState<"email"|"code"|"consent"|"confirm"|"ready">("email");
 const [nickname,setNickname]=useState(""),[accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [retryAt,setRetryAt]=useState(0),[remaining,setRemaining]=useState(0);
 const lock=useRef(false),generation=useRef(0);
 useEffect(()=>{
  const invalidate=()=>{generation.current++;lock.current=false;setStage("email");setEmail("");setCode("");setNotice("");setNickname("");setAccepted(false);setBusy(false);setError("");void session.logout();};
  window.addEventListener("bsr-s2-session-changed",invalidate);
  return()=>{generation.current++;lock.current=false;window.removeEventListener("bsr-s2-session-changed",invalidate);void session.logout();};
 },[session]);
 useEffect(()=>{const tick=()=>setRemaining(Math.max(0,Math.ceil((retryAt-Date.now())/1000)));tick();const timer=window.setInterval(tick,500);return()=>window.clearInterval(timer);},[retryAt]);
 async function run(action:"send"|"verify"|"consent"|"identity"|"logout"){
  if(lock.current||action==="send"&&remaining>0)return;
  lock.current=true;const g=++generation.current;setBusy(true);setError("");
  const current=()=>g===generation.current;
  try{
   if(action==="logout"){const r=await session.logout();if(!current())return;setStage("email");setEmail("");setCode("");setNotice("");setNickname("");setAccepted(false);if(!r.ok)setError("Signed out locally; Wix did not confirm revocation.");return;}
   if(action==="send"){
    setRetryAt(Date.now()+60000);setRemaining(60);
    const submitted=await submitParentEmail(email);if(!current())return;if(!submitted.ok){setError(errorMessage(submitted.status));return;}
    const sent=await sendParentOtp(email);if(!current())return;if(!sent.ok){setError(errorMessage(sent.status));return;}setCode("");setStage("code");return;
   }
   if(action==="verify"){const r=await session.verify(email,code);if(!current())return;if(!r.ok||!r.noticeVersion){setError(errorMessage(r.status));return;}setNotice(r.noticeVersion);setCode("");setStage("consent");return;}
   if(action==="consent"){if(!accepted)return;const r=await session.consent(true,notice);if(!current())return;if(!r.ok){setError(errorMessage(r.status));return;}setStage("confirm");setAccepted(false);}
   const identity=await session.pinRecovery();if(!current())return;
   if(!identity.ok||!identity.recovery){setError(identity.status==="MEMBERSHIP_NOT_ENROLLED"?"No completed membership is linked to this verified email. Finish registration with the same email and check your existing sandbox payment before creating another checkout. Account management remains locked.":"Wix could not identify the account associated with this email. Account management remains locked.");return;}
   setNickname(identity.recovery.nickname);setStage("confirm");
  }catch{if(current())setError("Wix could not confirm this request. Try again.");}
  finally{if(current()){lock.current=false;setBusy(false);}}
 }
 const field="mt-1 block min-h-11 w-full rounded-xl border border-sky-200 p-2";
 const button="min-h-11 rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40";
 return <section className="space-y-4 rounded-2xl border border-sky-100 bg-white p-5" aria-label={recovery?"Verified account recovery":booking?"Verified booking management":"Verified payment management"}>
  <h2 className="text-lg font-black">{recovery?"Recover your PIN":booking?"Manage bookings":"Manage sandbox payments"}</h2>
  <p className="text-sm text-slate-600">{recovery?"Verify your registered email, then check whether centre staff have approved a PIN reset. No payment or new registration is required.":booking?"Verify the registered email to reserve, change or cancel sessions for the email-verified account. Viewing your dashboard does not authorize these changes.":"Verify the email registered to the account you intend to manage. This is a separate verified payment session; the dashboard nickname session alone cannot authorize payments. No new membership checkout or real charge is created here."}</p>
  {stage==="email"&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();void run("send");}}><label className="block text-sm font-bold">Registered email<input type="email" autoComplete="email" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy} className={field}/></label><button disabled={busy||!email.trim()||remaining>0} className={button}>{remaining>0?"Retry in "+remaining+"s":"Send verification code"}</button></form>}
  {stage==="code"&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();void run("verify");}}><label className="block text-sm font-bold">Six-digit email code<input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} disabled={busy} className={field}/></label><button disabled={busy||code.length!==6} className={button}>Verify email</button><button type="button" disabled={busy||remaining>0} onClick={()=>void run("send")} className="block text-sm font-bold text-sky-700">{remaining>0?"Resend in "+remaining+"s":"Resend code"}</button></form>}
  {stage==="consent"&&<div className="space-y-3"><p className="text-sm">Private development notice {notice}: fictional records only, stored in Wix for testing. Do not enter real children's details.</p><label className="flex gap-2 text-sm"><input type="checkbox" checked={accepted} disabled={busy} onChange={e=>setAccepted(e.target.checked)}/>I accept the development test notice.</label><button type="button" disabled={busy||!accepted} onClick={()=>void run("consent")} className={button}>Continue</button></div>}
  {stage==="confirm"&&<div className="space-y-3">{nickname?<><p className="text-sm">Verified {noun} account: <strong>{nickname}</strong>. Only continue if this is the account you want to manage.</p><button type="button" disabled={busy} onClick={()=>setStage("ready")} className={button}>{recovery?"Recover PIN":booking?"Manage bookings":"Manage payments"} for {nickname}</button></>:<button type="button" disabled={busy} onClick={()=>void run("identity")} className={button}>Check verified account</button>}</div>}
  {stage==="ready"&&<><p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800">Email-verified {noun} account: {nickname}</p>{recovery?<ParentPinRecoveryPanel session={session}/>:booking?<BookingAvailabilityPanel openReader={openAvailability} book={session.book} openUpcomingReader={openUpcoming} cancelBooking={session.cancelBooking} rescheduleBooking={session.rescheduleBooking} waitlist={session.waitlist} openBookingHistory={openHistory}/>:<><ParentMembershipRenewal session={session} enrolled={true} showBooking={false}/><ParentDepositPanel session={session}/></>}</>}
  {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
  {stage!=="email"&&<button type="button" disabled={busy} onClick={()=>void run("logout")} className="text-sm font-bold text-sky-700">End {noun} session / change email</button>}
 </section>;
}
