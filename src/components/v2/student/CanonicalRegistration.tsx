import {useEffect,useRef,useState} from "react";
import {accountError} from "./account-ui.mjs";
import {createRegistrationClient,type RegistrationView,type RegistrationAction,type RegistrationDetails} from "./registration-client.mjs";
// Supplied only by the admitted master parent mount. No default external host,
// provider activation, redirect URL, identity or proof originates from the browser.
export type RegistrationBindings={isAllowedCheckoutUrl:(url:string)=>boolean;openCheckout:(url:string,signal:AbortSignal)=>Promise<void>};
type Props={attemptId:string;consentVersion:string;bindings:RegistrationBindings;qaTransport?:typeof fetch};
const blank=():RegistrationDetails=>({fullName:"",dob:"",nickname:"",pin:""});
const field="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3";
const primary="min-h-12 rounded-xl bg-sky-700 px-4 py-3 font-bold text-white disabled:opacity-40";
const outline="min-h-11 rounded-xl border border-sky-200 px-4 py-2 font-bold text-sky-800 disabled:opacity-40";
const token=(x:string)=>x!=="absent"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function CanonicalRegistration(props:Props){
 if(!token(props.attemptId)||!token(props.consentVersion))return <p role="status">Approved registration attempt is unavailable.</p>;
 return <RegistrationBody key={props.attemptId+":"+props.consentVersion+":"+(props.qaTransport?"fixture":"verified")} {...props}/>;
}
function RegistrationBody({attemptId,consentVersion,bindings,qaTransport}:Props){
 const mode=qaTransport?"isolated-fixture":"verified";
 const [client]=useState(()=>createRegistrationClient({...(qaTransport?{fetcher:qaTransport}:{}),mode,attemptId,consentVersion,isAllowedCheckoutUrl:bindings.isAllowedCheckoutUrl}));
 const [view,setView]=useState<RegistrationView|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[blocked,setBlocked]=useState<RegistrationAction[]>([]);
 const [details,setDetails]=useState<RegistrationDetails>(blank),[confirm,setConfirm]=useState("");
 const lock=useRef(false),controller=useRef<AbortController|null>(null),uncertain=useRef(new Set<RegistrationAction>());
 useEffect(()=>()=>{controller.current?.abort();},[]);
 const clearPin=()=>{setDetails(d=>({...d,pin:""}));setConfirm("");};
 async function run(action?:RegistrationAction,payload?:RegistrationDetails){
  if(lock.current||action&&(!view||uncertain.current.has(action)))return;
  lock.current=true;const before=view;const c=new AbortController();controller.current=c;setBusy(true);setView(null);setMessage("");let dispatched=false;
  try{
   const fresh=await client.status(c.signal);
   if(c.signal.aborted)return;
   if(!action){setView(fresh);if(uncertain.current.size)setMessage("Current registration status refreshed. An unconfirmed operation must not be repeated. Recover an existing checkout or contact the centre.");return;}
   if(!before||fresh.version!==before.version||fresh.status!==before.status||fresh.checkoutState!==before.checkoutState||fresh.checkoutAllowed!==before.checkoutAllowed)throw Error("CONFLICT");
   dispatched=true;
   const result=await client.act(action,fresh,payload,c.signal);
   if(c.signal.aborted)return;
   // Do not rely on a redirect or receipt alone. Re-read authoritative status.
   const current=await client.status(c.signal);
   if(c.signal.aborted)return;
   if(current.version!==result.version||current.status!==result.status||current.checkoutState!==result.checkoutState||current.amountMinor!==result.amountMinor)throw Error("RECONCILIATION_REQUIRED");
   if(action==="checkout/open"||action==="checkout/recover"){
    if(!result.checkoutUrl||!bindings.isAllowedCheckoutUrl(result.checkoutUrl))throw Error("RECONCILIATION_REQUIRED");
    await bindings.openCheckout(result.checkoutUrl,c.signal);
    if(c.signal.aborted)return;
    setMessage(mode==="isolated-fixture"?"Fictional sandbox checkout prepared locally. Check the signed test payment event to continue.":"Checkout opened. Only verified payment reconciliation advances registration.");
   }else setMessage(action==="complete"?"Account completion confirmed. Use the student's nickname and PIN to sign in.":action==="checkout/reconcile"?"Payment confirmed by the registration service.":"Current registration confirmed.");
   setView(current);
   if(current.status==="complete"){setDetails(blank());setConfirm("");}
  }catch(e){
   if(c.signal.aborted)return;
   const code=e instanceof Error?e.message:undefined;
   if(action&&dispatched&&["begin","checkout/open","complete"].includes(action)&&!["INVALID_INPUT","FORBIDDEN","UNAUTHENTICATED","CONFLICT","POLICY_PENDING"].includes(code??"")){
    uncertain.current.add(action);setBlocked([...uncertain.current]);
   }
   setMessage(accountError(code));clearPin();
  }finally{if(controller.current===c){controller.current=null;lock.current=false;if(!c.signal.aborted)setBusy(false);}}
 }
 const can=(a:RegistrationAction)=>!busy&&!blocked.includes(a);
 const formReady=!!details.fullName.trim()&&!!details.nickname.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(details.dob)&&/^\d{6}$/.test(details.pin)&&details.pin===confirm;
 return <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-sky-100 bg-white p-4 sm:p-6">
 <h1 className="text-2xl font-black">Student registration and membership</h1>
 <p className="text-sm">Current approved membership price and status come from the registration service. Manual renewal, no deposit.</p>
 {mode==="isolated-fixture"&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-sm">Fictional sandbox QA only. No real payment or account.</p>}
 {view&&<div className="space-y-3">
 <p className="rounded-xl bg-sky-50 p-3 font-bold">{({ "not-started":"Consent confirmed — ready to begin","awaiting-payment":"Awaiting verified payment","paid":"Payment verified — account details required","complete":"Student account confirmed"})[view.status]}</p>
 {view.amountMinor!==null&&<p>Membership: RM{(view.amountMinor/100).toFixed(2)}</p>}
 {view.status==="not-started"&&<button type="button" className={primary+" w-full sm:w-auto"} disabled={!can("begin")} onClick={()=>void run("begin")}>Begin registration</button>}
 {view.status==="awaiting-payment"&&<div className="flex flex-wrap gap-2">
 {view.checkoutState==="none"?<button type="button" disabled={!can("checkout/open")||!view.checkoutAllowed} className={primary} onClick={()=>void run("checkout/open")}>Open approved checkout</button>:<button type="button" disabled={!can("checkout/recover")} className={outline} onClick={()=>void run("checkout/recover")}>Recover existing checkout</button>}
 {view.checkoutState==="accepted"&&<button type="button" disabled={!can("checkout/reconcile")} className={outline} onClick={()=>void run("checkout/reconcile")}>Check verified payment</button>}
 <p className="w-full text-sm">Never create another checkout while an existing payment request is pending or unconfirmed.</p>
 </div>}
 {view.status==="paid"&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!formReady||!can("complete"))return;const payload={...details,fullName:details.fullName.trim(),nickname:details.nickname.trim()};clearPin();void run("complete",payload);}}>
 <label className="block font-bold">Full name<input className={field} required maxLength={160} autoComplete="name" value={details.fullName} disabled={busy} onChange={e=>setDetails(d=>({...d,fullName:e.target.value}))}/></label>
 <label className="block font-bold">Date of birth<input className={field} type="date" required value={details.dob} disabled={busy} onChange={e=>setDetails(d=>({...d,dob:e.target.value}))}/></label>
 <label className="block font-bold">Unique nickname<input className={field} required maxLength={80} autoComplete="username" value={details.nickname} disabled={busy} onChange={e=>setDetails(d=>({...d,nickname:e.target.value}))}/></label>
 <label className="block font-bold">Six-digit PIN<input className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} required value={details.pin} disabled={busy} onChange={e=>setDetails(d=>({...d,pin:e.target.value.replace(/[^0-9]/g,"").slice(0,6)}))}/></label>
 <label className="block font-bold">Confirm PIN<input className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} required value={confirm} disabled={busy} onChange={e=>setConfirm(e.target.value.replace(/[^0-9]/g,"").slice(0,6))}/></label>
 <button type="submit" disabled={!can("complete")||!formReady} className={primary+" w-full sm:w-auto"}>Create student account</button>
 </form>}
 {view.status==="complete"&&<p role="status">Registration confirmed. Return to the approved student sign-in page.</p>}
 </div>}
 {busy&&<p role="status">Checking current registration…</p>}
 {blocked.length>0&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm">A previous request is unconfirmed. Do not repeat it. Check current status or recover the existing checkout.</p>}
 {message&&<p role="status" className="break-words text-sm">{message}</p>}
 <button type="button" className={outline+" w-full sm:w-auto"} disabled={busy} onClick={()=>{clearPin();void run();}}>{view?"Refresh registration status":"Check registration status"}</button>
 </section>;
}
