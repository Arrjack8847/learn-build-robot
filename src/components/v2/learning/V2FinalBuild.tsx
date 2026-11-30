import {useCallback,useEffect,useRef,useState} from "react";
import {FinalBuildScanner} from "../../practical/FinalBuildScanner";
import {type PrototypeClip} from "../../practical/FinalBuildPrototype";
import {safeWixReference} from "../../../../scripts/j12345/v2-wix-document-policy.mjs";
type Attempt={id:string;version:string;level:number;variantId:string;state:"started"|"awaiting-inspection"|"passed"|"failed"|"expired";deadlineAt:number;title?:string;reference?:{mode?:"wix-link";url:string;page:number;crop:PrototypeClip;sourceLimited:boolean;imageUrl?:string}};
type Snapshot={attempt:Attempt|null;serverNow:number;endsAt:number;receivedAtMonotonic:number};
type Props={snapshot:Snapshot|null;busy:boolean;error:string;onBegin:()=>void;onSubmit:(attemptId:string,version:string)=>void;onOpenReference?:(input:{attemptId:string;url:string;page:number},signal:AbortSignal)=>Promise<void>};
// Presentational integration only. Parent must supply fresh grant-bound server replies,
// serialize mutations and reconcile unknown outcomes. No local success or time authority.
export function V2FinalBuild({snapshot,busy,error,onBegin,onSubmit,onOpenReference}:Props){
 const attempt=snapshot?.attempt;
 const [scan,setScan]=useState(false),[ready,setReady]=useState(false),[elapsed,setElapsed]=useState(0);
 const [opening,setOpening]=useState(false),[referenceError,setReferenceError]=useState("");
 const referenceRequest=useRef<AbortController|null>(null);
 useEffect(()=>{setOpening(false);setReferenceError("");return()=>{referenceRequest.current?.abort();referenceRequest.current=null;};},[attempt?.id,attempt?.version,attempt?.state,snapshot?.endsAt]);
 const skip=useCallback(()=>setScan(false),[]);
 
 useEffect(()=>{setReady(false);setScan(attempt?.state==="started");const t=window.setTimeout(skip,4200);return()=>window.clearTimeout(t);},[attempt?.id,attempt?.state,skip]);
 useEffect(()=>{if(!snapshot)return;const tick=()=>setElapsed(Math.max(0,performance.now()-snapshot.receivedAtMonotonic));tick();const id=window.setInterval(tick,250);return()=>window.clearInterval(id);},[snapshot]);
 if(!snapshot||!Number.isFinite(snapshot.serverNow)||!Number.isFinite(snapshot.endsAt)||!Number.isFinite(snapshot.receivedAtMonotonic)||snapshot.serverNow+elapsed>=snapshot.endsAt)return <p role="status">Learning access is unavailable. Return to your student dashboard.</p>;
 const remain=attempt?Math.max(0,Math.ceil((Math.min(attempt.deadlineAt,snapshot.endsAt)-snapshot.serverNow-elapsed)/1000)):0;
 const ref=safeWixReference(attempt?.reference),validRef=!!ref;
 async function openReference(){
  if(!onOpenReference||!attempt||attempt.state!=="started"||!ref||busy||scan||remain===0||referenceRequest.current)return;
  const c=new AbortController();referenceRequest.current=c;setOpening(true);setReferenceError("");
  try{await onOpenReference({attemptId:attempt.id,url:ref.url,page:ref.page},c.signal);if(!c.signal.aborted)setReady(true);}
  catch{if(!c.signal.aborted)setReferenceError("Reference access could not be confirmed. Refresh your learning session.");}
  finally{if(referenceRequest.current===c){referenceRequest.current=null;setOpening(false);}}
 }
 const button="rounded-xl bg-sky-700 px-4 py-3 font-bold text-white disabled:opacity-50";
 return <main className="mx-auto max-w-xl space-y-4 p-4 text-[#132654]"><h1 className="text-2xl font-black">Final Build</h1><p>Random registered robot · 15 minutes · Physical inspection</p>
 {error&&<p role="alert">{error}</p>}
 {!attempt||attempt.state==="failed"||attempt.state==="expired"?<button className={button} disabled={busy} onClick={onBegin}>Discover robot</button>:attempt.state==="started"?remain===0?<p role="status">Time ended. Refresh your assessment before retrying.</p>:<>
 <p role="timer" className="text-2xl font-black tabular-nums">{Math.floor(remain/60)}:{String(remain%60).padStart(2,"0")}</p>
 {scan?<FinalBuildScanner scanning={scan} onSkip={skip}/>:validRef&&ref?<section className="space-y-3">
 <h2 className="text-lg font-bold">{attempt.title??"Robot"}</h2>
 {ref.imageUrl&&<img className="mx-auto max-h-72 w-full object-contain" src={ref.imageUrl} alt={attempt.title??"Registered robot reference"} onLoad={()=>setReady(true)} onError={()=>setReady(false)}/>}
 {ref.sourceLimited&&<p>Official reference only; the source does not independently verify a finished model.</p>}
 <button type="button" className="block rounded-xl border border-sky-700 p-3 font-bold text-sky-900 disabled:opacity-50" disabled={busy||opening||!onOpenReference} onClick={()=>void openReference()}>{opening?"Checking reference authorization…":"Open original Wix reference · page "+ref.page}</button>
 {!onOpenReference&&<p role="status">Protected reference access is not connected.</p>}
 {referenceError&&<p role="alert">{referenceError}</p>}
 <p className="text-sm">Use the official reference. Opening a link is not proof of completion; instructor inspection is required. Wix links may remain accessible outside this application after they are disclosed.</p>
 </section>:<p role="alert">Protected reference unavailable. Contact staff.</p>}
 <button className={button} disabled={busy||opening||scan||!ready||!validRef||remain===0} onClick={()=>onSubmit(attempt.id,attempt.version)}>Submit for physical inspection</button>
 </>:<p role="status">{attempt.state==="awaiting-inspection"?"Waiting for instructor inspection.":attempt.state==="passed"?"Instructor approved your build.":"Assessment unavailable."}</p>}
 </main>;
}
