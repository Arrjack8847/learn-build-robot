import {ParentExpiryReminder} from "@/components/membership-expiry-reminder";
import {BookingAvailabilityPanel} from "@/components/booking-availability-panel";
import {MembershipHistoryPanel} from "@/components/membership-history-panel";
import {useCallback,useEffect,useRef,useState} from "react";
import type {createParentConsentSession} from "@/lib/parent-onboarding.mjs";
type Result=Awaited<ReturnType<ReturnType<typeof createParentConsentSession>["renewal"]>>;
const date=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",day:"numeric",month:"long",year:"numeric",hour:"numeric",minute:"2-digit"});
export function ParentMembershipRenewal({session,enrolled,showBooking=true}:{session:ReturnType<typeof createParentConsentSession>;enrolled:boolean;showBooking?:boolean}){
 const [paymentRefresh,setPaymentRefresh]=useState(0);
 const [result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[accepted,setAccepted]=useState(false);
 const openHistory=useCallback(()=>session.history,[session]);
 const openAvailability=useCallback(()=>session.availability,[session]);
 const openUpcoming=useCallback(()=>session.upcoming,[session]);
 const openBookingHistory=useCallback(()=>session.bookingHistory,[session]);
 const locked=useRef(false),generation=useRef(0);
 async function run(action:"status"|"create"|"verify"){
  if(locked.current||action==="create"&&(!accepted||!result?.expiresAt||!["RENEWAL_AVAILABLE","RENEWAL_VERIFIED"].includes(result.status)))return;
  locked.current=true;const g=++generation.current;setBusy(true);
  try{const r=await session.renewal(action,action==="create"?result?.expiresAt:undefined);if(g===generation.current){setResult(r);if(action==="verify")setPaymentRefresh(n=>n+1);if(action==="create")setAccepted(false);}}finally{if(g===generation.current){locked.current=false;setBusy(false);}}
 }
 useEffect(()=>{void run("status");return()=>{generation.current++;locked.current=false;};},[session,enrolled]);
 if(!result)return <p role="status" className="text-sm">Checking membership renewal…</p>;
 if(result.status==="MEMBERSHIP_NOT_ENROLLED")return <p role="status" className="text-sm">No renewable membership was confirmed for the verified account.</p>;
 return <section aria-label="Membership renewal" className="space-y-3 rounded-xl border border-sky-200 bg-white p-4"><h2 className="font-bold">Renew Robotics membership</h2><p className="text-2xl font-black">RM360 <span className="text-sm font-normal">/ month</span></p><p className="text-xs text-slate-600">Manual sandbox renewal. Early renewal preserves remaining time. Late renewal starts a new month when payment is verified. No automatic charges.</p>{result.expiresAt!==undefined&&<p className="text-sm">Current expiry: <strong>{date.format(result.expiresAt)} MYT</strong></p>}
 {result.expiresAt!==undefined&&<ParentExpiryReminder key={result.expiresAt} read={session.history}/>}
 {result.status==="RENEWAL_VERIFIED"&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800">Renewal verified. Membership expiry updated in Wix.</p>}
 {result.ok&&["RENEWAL_AVAILABLE","RENEWAL_VERIFIED"].includes(result.status)&&<><label className="flex gap-2 text-sm"><input type="checkbox" checked={accepted} disabled={busy} onChange={e=>setAccepted(e.target.checked)}/>I accept this RM360 sandbox renewal.</label><button type="button" disabled={!accepted||busy} onClick={()=>void run("create")} className="w-full rounded-xl bg-sky-600 p-3 text-sm font-bold text-white disabled:opacity-40">Create renewal checkout</button></>}
 {result.ok&&result.status==="RENEWAL_PENDING"&&result.checkoutUrl&&<><p role="status" className="text-sm">Renewal payment pending. Membership has not been extended.</p><a href={result.checkoutUrl} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-sky-600 p-3 text-center text-sm font-bold text-white">Open HitPay sandbox checkout</a></>}
 {!result.ok&&<p role="alert" className="text-sm text-rose-700">{result.status==="RENEWAL_REFRESH_REQUIRED"?"Membership changed. Refresh before creating another checkout.":result.status==="RECONCILIATION_REQUIRED"?"Checkout needs reconciliation. Do not create a duplicate payment.":result.status==="PAYMENT_NOT_COMPLETED"?"Payment not completed. Contact staff if the checkout expired.":"Renewal could not be confirmed. Check again or contact staff."}</p>}
 <button type="button" disabled={busy} onClick={()=>void run("verify")} className="w-full text-sm font-bold text-sky-700 disabled:opacity-40">{busy?"Checking…":"Check renewal payment status"}</button>{result.expiresAt!==undefined&&<><MembershipHistoryPanel key={result.expiresAt} openReader={openHistory} refreshVersion={paymentRefresh}/>{showBooking&&<BookingAvailabilityPanel key={"booking-"+result.expiresAt} openReader={openAvailability} book={session.book} openUpcomingReader={openUpcoming} cancelBooking={session.cancelBooking} rescheduleBooking={session.rescheduleBooking} waitlist={session.waitlist} openBookingHistory={openBookingHistory}/>}</>}</section>;
}
