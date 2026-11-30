import {useEffect,useRef,useState} from "react";
import {accountError,recoveryPayload,type RecoveryView} from "./account-ui.mjs";
type Props={view:RecoveryView|null;mode?:"verified"|"isolated-fixture";expectedProofId:string;recover?:(input:{proofId:string;pin:string})=>Promise<void>;checkStatus?:()=>Promise<void>};
const field="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3";
const primary="min-h-12 rounded-xl bg-sky-700 px-4 py-3 font-bold text-white disabled:opacity-40";
// Protected parent entry supplies a purpose-bound verified proof and canonical
// actions. No endpoint, proof issuance, legacy fallback, or credential storage.
export function ParentPinRecovery(props:Props){
 return <RecoveryBody key={props.expectedProofId} {...props}/>;
}
function RecoveryBody({view,expectedProofId,recover,checkStatus,mode="verified"}:Props){
 const [pin,setPin]=useState(""),[confirm,setConfirm]=useState(""),[busy,setBusy]=useState(false),[attempted,setAttempted]=useState(false),[elapsed,setElapsed]=useState(0),[message,setMessage]=useState("");
 const lock=useRef(false),anchor=useRef<{snapshot:string;started:number}|null>(null);
 const snapshot=view?view.proofId+":"+view.serverNow+":"+view.expiresAt+":"+view.state:"";
 useEffect(()=>{setPin("");setConfirm("");setElapsed(0);anchor.current={snapshot,started:performance.now()};const timer=window.setInterval(()=>{if(anchor.current?.snapshot===snapshot)setElapsed(Math.max(0,performance.now()-anchor.current.started));},250);return()=>{window.clearInterval(timer);anchor.current=null;};},[snapshot]);
 const available=!!recover&&!attempted&&anchor.current?.snapshot===snapshot&&!!recoveryPayload(view,expectedProofId,"000000","000000",elapsed,mode);
 async function submit(){
  if(!available||!recover||lock.current||anchor.current?.snapshot!==snapshot)return;
  const input=recoveryPayload(view,expectedProofId,pin,confirm,performance.now()-anchor.current.started,mode);
  if(!input)return;
  lock.current=true;setAttempted(true);setBusy(true);setPin("");setConfirm("");setMessage("");
  try{await recover(input);setMessage("Recovery request received. Check the authoritative account status before signing in.");}catch(e){setMessage(accountError(e instanceof Error?e.message:undefined));}finally{lock.current=false;setBusy(false);}
 }
 async function check(){
  if(!checkStatus||lock.current)return;lock.current=true;setBusy(true);
  try{await checkStatus();}catch(e){setMessage(accountError(e instanceof Error?e.message:undefined));}finally{lock.current=false;setBusy(false);}
 }
 return <section className="space-y-4 rounded-2xl border border-sky-100 bg-white p-4 sm:p-6">
 <h2 className="text-xl font-black">Parent-assisted PIN recovery</h2>
 <p className="text-sm">A verified, one-use parent recovery proof is required. A successful reset ends the student's previous sessions. Sibling accounts are not changed.</p>
 {mode==="isolated-fixture"&&<p role="status" className="text-xs text-amber-900">Protected fictional QA recovery only. No real account is affected.</p>}
 {view?.source===(mode==="isolated-fixture"?"fixture":"verified")&&view.proofId===expectedProofId&&view.state==="consumed"?<p role="status">Recovery proof has been used. Return to the approved student sign-in.</p>:<form className="space-y-3" onSubmit={e=>{e.preventDefault();void submit();}}>
 <label className="block font-bold">New six-digit PIN<input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} pattern="[0-9]{6}" className={field} disabled={!available||busy} value={pin} onChange={e=>setPin(e.target.value.replace(/[^0-9]/g,""))}/></label>
 <label className="block font-bold">Confirm PIN<input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} pattern="[0-9]{6}" className={field} disabled={!available||busy} value={confirm} onChange={e=>setConfirm(e.target.value.replace(/[^0-9]/g,""))}/></label>
 <button type="submit" className={primary+" w-full sm:w-auto"} disabled={!available||busy||!recoveryPayload(view,expectedProofId,pin,confirm,elapsed,mode)}>Reset student PIN</button>
 {!available&&<p role="status">{attempted?"Check the existing recovery result; do not submit again.":"Recovery is unavailable until an approved, current parent proof is confirmed."}</p>}
 </form>}
 {checkStatus&&<button type="button" disabled={busy} className="min-h-11 rounded-xl border border-sky-200 px-4 font-bold text-sky-800 disabled:opacity-40" onClick={()=>void check()}>Check recovery status</button>}
 {message&&<p role="status" className="break-words rounded-xl bg-sky-50 p-3 text-sm">{message}</p>}
 </section>;
}
