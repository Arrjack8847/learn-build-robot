import {useEffect,useRef,useState} from "react";
import {createParentClient} from "./parent-client.mjs";
import {CanonicalRegistration,type RegistrationBindings} from "./CanonicalRegistration";
import {CanonicalParentRecovery} from "./CanonicalParentEntry";
import {accountError} from "./account-ui.mjs";

type Child={studentId:string;displayNickname:string;registrationStatus:"awaiting-payment"|"paid"|"complete"};
type Context={attemptId:string;consentVersion:string;consentNotice:string;recoveryProofId:string|null;consentRecorded:boolean};
const field="mt-1 min-h-12 w-full rounded-xl border border-sky-200 bg-white px-3 text-slate-900";
const button="min-h-12 rounded-xl bg-sky-700 px-4 py-2 font-bold text-white disabled:opacity-40";
/** The protected QA entry injects its transport. Public routes always use verified mode. */
export function ParentAccount({qaTransport,reviewCheckoutBindings}:{qaTransport?:typeof fetch;reviewCheckoutBindings?:RegistrationBindings}){
 const mode=qaTransport?"isolated-fixture":"verified";
 const [client]=useState(()=>createParentClient(qaTransport,mode));
 const [stage,setStage]=useState<"loading"|"email"|"otp"|"family">("loading");
 const [address,setAddress]=useState(""),[code,setCode]=useState(""),[students,setStudents]=useState<Child[]>([]),[selected,setSelected]=useState(""),[context,setContext]=useState<Context|null>(null),[consented,setConsented]=useState(false),[accepted,setAccepted]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const controller=useRef<AbortController|null>(null),lock=useRef(false);
 const refresh=async(signal:AbortSignal)=>{
  const status=await client.status(signal);
  if(status.value.status!=="VERIFIED"){setContext(null);setStudents([]);setStage("email");return;}
  setStage("family");
  try{const binding=await client.context(signal);setContext(binding.value);setConsented(binding.value.consentRecorded);}catch{setContext(null);setConsented(false);}
  try{const family=await client.familyStatus(signal);setStudents(family.value.students);setSelected(current=>family.value.students.some(s=>s.studentId===current)?current:family.value.students[0]?.studentId??"");}
  catch{setStudents([]);setSelected("");}
 };
 useEffect(()=>{const c=new AbortController();controller.current=c;void refresh(c.signal).catch(()=>{if(!c.signal.aborted){setStage("email");setNotice("Parent service unavailable. Retry the connection.");}});return()=>{c.abort();controller.current=null;};},[client]);
 async function run(action:(signal:AbortSignal)=>Promise<void>){if(lock.current)return;const signal=controller.current?.signal;if(!signal||signal.aborted)return;lock.current=true;setBusy(true);setNotice("");try{await action(signal);}catch(e){if(!signal.aborted)setNotice(accountError(e instanceof Error?e.message:undefined));}finally{lock.current=false;if(!signal.aborted)setBusy(false);}}
 const chosen=students.find(s=>s.studentId===selected);
 return <main className="min-h-screen bg-sky-50 p-4 text-slate-900"><div className="mx-auto max-w-2xl space-y-4 rounded-2xl bg-white p-5 shadow-sm">
  <header><h1 className="text-2xl font-black">Parent account</h1><p className="text-sm">Email verification, consent and student records are checked by the server.</p></header>
  {mode==="isolated-fixture"&&<p role="status" className="rounded-xl bg-amber-50 p-3">Protected fictional QA. No real recipients, payments or student records.</p>}
  {stage==="loading"&&<p role="status">Checking parent verification…</p>}
  {stage==="email"&&<form onSubmit={e=>{e.preventDefault();void run(async signal=>{const email=address.trim().toLowerCase();await client.requestOtp(email,signal);setAddress(email);setStage("otp");});}}><label className="block font-bold">Parent email<input className={field} type="email" autoComplete="email" required value={address} onChange={e=>setAddress(e.target.value)}/></label><button className={button+" mt-4"} disabled={busy}>Send verification code</button></form>}
  {stage==="otp"&&<form onSubmit={e=>{e.preventDefault();void run(async signal=>{await client.verifyOtp(address,code,signal);setCode("");await refresh(signal);});}}><p>Enter the six-digit code sent to {address}.</p><label className="block font-bold">Verification code<input className={field} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))}/></label><button className={button+" mt-4"} disabled={busy||code.length!==6}>Verify parent email</button><button type="button" className="ml-3 text-sky-700 underline" onClick={()=>{setCode("");setStage("email");}}>Change email</button></form>}
  {stage==="family"&&<>
   <section><h2 className="text-lg font-bold">Your students</h2>{students.length?<><label className="block font-semibold">Select student<select className={field} value={selected} onChange={e=>setSelected(e.target.value)}>{students.map(s=><option key={s.studentId} value={s.studentId}>{s.displayNickname}</option>)}</select></label>{chosen&&<p className="mt-2">{chosen.displayNickname} · Registration {chosen.registrationStatus}</p>}</>:<p role="status">The authorized family roster is unavailable until consent and registration are confirmed.</p>}</section>
   {context&&!consented&&<section className="space-y-3 rounded-xl border p-4"><h2 className="font-bold">Parent consent</h2><p className="whitespace-pre-wrap">{context.consentNotice}</p><p>Notice version: {context.consentVersion}.</p><label className="flex gap-2"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>I accept the parent consent notice shown above.</label><button className={button} disabled={!accepted||busy} onClick={()=>void run(async signal=>{await client.consent({attemptId:context.attemptId,consentVersion:context.consentVersion,accepted:true},signal);setConsented(true);await refresh(signal);})}>Record consent</button></section>}
   {context&&consented&&<CanonicalRegistration attemptId={context.attemptId} consentVersion={context.consentVersion} bindings={!qaTransport&&reviewCheckoutBindings?reviewCheckoutBindings:{isAllowedCheckoutUrl:(value:string)=>{if(!qaTransport)return false;try{const url=new URL(value);return url.origin==="https://sandbox.hit-pay.com"&&!url.username&&!url.password&&!url.search&&!url.hash&&/^\/qa\/[0-9a-f-]{36}$/.test(url.pathname);}catch{return false;}},openCheckout:async()=>{if(!qaTransport)throw Error("POLICY_PENDING");/* Fictional QA signs and reconciles the event locally; no external navigation. */}}} {...(qaTransport?{qaTransport}:{})}/>}
   {context?.recoveryProofId&&<CanonicalParentRecovery proofId={context.recoveryProofId} {...(qaTransport?{qaTransport}:{})}/>}
   <button className="text-sm font-bold text-sky-700 underline" disabled={busy} onClick={()=>void run(refresh)}>Refresh parent status</button>
   <button className="ml-4 text-sm font-bold text-sky-700 underline" disabled={busy} onClick={()=>void run(async signal=>{await client.logout(signal);setContext(null);setConsented(false);setStudents([]);setStage("email");})}>Sign out</button>
  </>}
  {notice&&<p role="alert" className="rounded-xl bg-amber-50 p-3">{notice}</p>}
 </div></main>;
}
