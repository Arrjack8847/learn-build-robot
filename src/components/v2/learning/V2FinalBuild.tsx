import {useCallback,useEffect,useState} from "react";
import {FinalBuildScanner} from "../../practical/FinalBuildScanner";
import {FinalBuildPrototype,type PrototypeClip,type PrototypeStatus} from "../../practical/FinalBuildPrototype";
type Attempt={id:string;version:string;level:number;variantId:string;state:"started"|"awaiting-inspection"|"passed"|"failed"|"expired";deadlineAt:number;title?:string;reference?:{url:string;page:number;crop:PrototypeClip;sourceLimited:boolean}};
type Snapshot={attempt:Attempt|null;serverNow:number;endsAt:number;receivedAtMonotonic:number};
type Props={snapshot:Snapshot|null;busy:boolean;error:string;onBegin:()=>void;onSubmit:(attemptId:string,version:string)=>void};
// Presentational integration only. Parent must supply fresh grant-bound server replies,
// serialize mutations and reconcile unknown outcomes. No local success or time authority.
export function V2FinalBuild({snapshot,busy,error,onBegin,onSubmit}:Props){
 const attempt=snapshot?.attempt;
 const [scan,setScan]=useState(false),[ready,setReady]=useState(false),[elapsed,setElapsed]=useState(0);
 const skip=useCallback(()=>setScan(false),[]);
 const status=useCallback((_name:string,value:PrototypeStatus)=>setReady(value==="ready"),[]);
 useEffect(()=>{setReady(false);setScan(attempt?.state==="started");const t=window.setTimeout(skip,4200);return()=>window.clearTimeout(t);},[attempt?.id,attempt?.state,skip]);
 useEffect(()=>{if(!snapshot)return;const tick=()=>setElapsed(Math.max(0,performance.now()-snapshot.receivedAtMonotonic));tick();const id=window.setInterval(tick,250);return()=>window.clearInterval(id);},[snapshot]);
 if(!snapshot||!Number.isFinite(snapshot.serverNow)||!Number.isFinite(snapshot.endsAt)||!Number.isFinite(snapshot.receivedAtMonotonic)||snapshot.serverNow+elapsed>=snapshot.endsAt)return <p role="status">Learning access is unavailable. Return to your student dashboard.</p>;
 const remain=attempt?Math.max(0,Math.ceil((Math.min(attempt.deadlineAt,snapshot.endsAt)-snapshot.serverNow-elapsed)/1000)):0;
 const ref=attempt?.reference,validRef=ref&&/^\/api\/dev\/j5\/pdf\/pdf-\d{4}$/.test(ref.url)&&Number.isInteger(ref.page)&&ref.page>0;
 const button="rounded-xl bg-sky-700 px-4 py-3 font-bold text-white disabled:opacity-50";
 return <main className="mx-auto max-w-xl space-y-4 p-4 text-[#132654]"><h1 className="text-2xl font-black">Final Build</h1><p>Random registered robot · 15 minutes · Physical inspection</p>
 {error&&<p role="alert">{error}</p>}
 {!attempt||attempt.state==="failed"||attempt.state==="expired"?<button className={button} disabled={busy} onClick={onBegin}>Discover robot</button>:attempt.state==="started"?remain===0?<p role="status">Time ended. Refresh your assessment before retrying.</p>:<>
 <p role="timer" className="text-2xl font-black tabular-nums">{Math.floor(remain/60)}:{String(remain%60).padStart(2,"0")}</p>
 {scan?<FinalBuildScanner scanning={scan} onSkip={skip}/>:validRef&&ref?<FinalBuildPrototype filename={attempt.variantId} url={ref.url} pageNumber={ref.page} crop={ref.crop} title={attempt.title??"Robot"} sourceLimited={ref.sourceLimited} onStatusChange={status}/>:<p role="alert">Protected reference unavailable. Contact staff.</p>}
 <button className={button} disabled={busy||scan||!ready||!validRef||remain===0} onClick={()=>onSubmit(attempt.id,attempt.version)}>Submit for physical inspection</button>
 </>:<p role="status">{attempt.state==="awaiting-inspection"?"Waiting for instructor inspection.":attempt.state==="passed"?"Instructor approved your build.":"Assessment unavailable."}</p>}
 </main>;
}
