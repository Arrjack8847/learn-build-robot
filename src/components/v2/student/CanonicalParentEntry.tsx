import {useCallback,useEffect,useRef,useState} from "react";
import {Onboarding,type OnboardingAdapter} from "./JourneyPanels";
import {ParentPinRecovery} from "./ParentPinRecovery";
import {accountError,recoveryPayload,type RecoveryView} from "./account-ui.mjs";
import {createParentClient} from "./parent-client.mjs";
import {CanonicalRegistration,type RegistrationBindings} from "./CanonicalRegistration";
type Entry={attemptId:string;onboarding:OnboardingAdapter;qaTransport?:typeof fetch;registration?:RegistrationBindings};
const validId=(x:string)=>x!=="absent"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function CanonicalParentVerification(props:Entry){
 return validId(props.attemptId)?<VerificationBody key={props.attemptId} {...props}/>:<p role="status">Parent attempt unavailable.</p>;
}
function VerificationBody({attemptId,onboarding,qaTransport,registration}:Entry){
 const mode=qaTransport?"isolated-fixture":"verified";
 const [client]=useState(()=>createParentClient(qaTransport,mode)),[proofReady,setProofReady]=useState(false),[recorded,setRecorded]=useState<string|null>(null),[message,setMessage]=useState("");
 const sentEmail=useRef<string|null>(null),proof=useRef(false),lifetime=useRef<AbortController|null>(null);
 useEffect(()=>{const c=new AbortController();lifetime.current=c;return()=>{c.abort();lifetime.current=null;sentEmail.current=null;proof.current=false;};},[]);
 function signal(){const s=lifetime.current?.signal;if(!s||s.aborted)throw Error("FORBIDDEN");return s;}
 function clearProof(){proof.current=false;setProofReady(false);}
 const adapter:OnboardingAdapter={...onboarding,emailProofReady:proofReady,checkoutAllowed:false,
  requestEmail:async email=>{clearProof();sentEmail.current=null;await client.requestOtp(email,signal());sentEmail.current=email;},
  verifyEmail:async (email,code)=>{clearProof();if(sentEmail.current!==email)throw Error("INVALID_INPUT");const s=signal();await client.verifyOtp(email,code,s);const status=await client.status(s);if(status.value.status!=="VERIFIED"||s.aborted)throw Error("RECONCILIATION_REQUIRED");sentEmail.current=null;proof.current=true;setProofReady(true);},
  consent:async input=>{if(!proof.current||input.attemptId!==attemptId||input.consentVersion!==onboarding.consentNotice?.version||input.accepted!==true)throw Error("FORBIDDEN");const s=signal(),status=await client.status(s);if(status.value.status!=="VERIFIED"){clearProof();throw Error("UNAUTHENTICATED");}const receipt=await client.consent(input,s);if(s.aborted)throw Error("RECONCILIATION_REQUIRED");setRecorded(receipt.value.consentVersion);clearProof();}
 };
 return <section className="mx-auto max-w-2xl space-y-3 p-4">
 {mode==="isolated-fixture"&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-sm">Protected fictional QA. Use only approved fictional recipients and codes.</p>}
 {recorded&&registration?<CanonicalRegistration attemptId={attemptId} consentVersion={recorded} bindings={registration} {...(qaTransport?{qaTransport}:{})}/>:recorded?<section className="space-y-3 rounded-2xl border border-sky-100 bg-white p-4"><h2 className="font-black">Consent recorded</h2><p>The current attempt and consent version were confirmed by the server. Continue through the existing registration flow.</p><button type="button" className="min-h-11 rounded-xl bg-sky-700 px-4 text-white" onClick={()=>void onboarding.resume().catch(e=>setMessage(accountError(e instanceof Error?e.message:undefined)))}>Continue registration</button>{message&&<p role="status">{message}</p>}</section>:<Onboarding attempt={null} principalAttemptId={attemptId} adapter={adapter} initialVerification/>}
 </section>;
}
export function CanonicalParentRecovery({proofId,qaTransport}:{proofId:string;qaTransport?:typeof fetch}){
 return validId(proofId)?<RecoveryEntry key={proofId} proofId={proofId} {...(qaTransport?{qaTransport}:{})}/>:<p role="status">Parent recovery proof unavailable.</p>;
}
function RecoveryEntry({proofId,qaTransport}:{proofId:string;qaTransport?:typeof fetch}){
 const mode=qaTransport?"isolated-fixture":"verified";
 const [client]=useState(()=>createParentClient(qaTransport,mode)),[view,setView]=useState<RecoveryView|null>(null),[message,setMessage]=useState("");
 const lifetime=useRef<AbortController|null>(null);
 const read=useCallback(async()=>{const s=lifetime.current?.signal;if(!s||s.aborted)throw Error("FORBIDDEN");setView(null);const r=await client.recoveryStatus(proofId,s);if(s.aborted)throw Error("FORBIDDEN");setView({...r.value,source:r.source,serverNow:r.serverNow});setMessage("");},[client,proofId]);
 useEffect(()=>{const c=new AbortController();lifetime.current=c;void read().catch(e=>{if(!c.signal.aborted)setMessage(accountError(e instanceof Error?e.message:undefined));});return()=>{c.abort();lifetime.current=null;};},[read]);
 async function recover(input:{proofId:string;pin:string}){
  const s=lifetime.current?.signal;if(!s||s.aborted||input.proofId!==proofId)throw Error("FORBIDDEN");
  const current=await client.recoveryStatus(proofId,s);
  if(!recoveryPayload({...current.value,source:current.source,serverNow:current.serverNow},proofId,input.pin,input.pin,0,mode))throw Error("FORBIDDEN");
  setView(null);await client.recover(input,s);
  try{await read();}catch{throw Error("RECONCILIATION_REQUIRED");}
 }
 return <section className="mx-auto max-w-xl space-y-3 p-4">{message&&<p role="status">{message}</p>}<ParentPinRecovery view={view} expectedProofId={proofId} mode={mode} recover={recover} checkStatus={read}/></section>;
}
