import { useEffect,useRef,useState } from "react";
import {m1ProgressEnabled,openProgressWriter} from "./m1-progress";
import {j5Session} from "./j5-session";
const membershipMessage=(status:string)=>status==="MEMBERSHIP_EXPIRED"?"Membership expired. Ask your parent to renew.":status==="MEMBERSHIP_REQUIRED"?"An active membership is required.":status==="MEMBERSHIP_UNAVAILABLE"?"Membership could not be verified. Please retry.":null;
const privateJ5=import.meta.env["VITE_J5_PRIVATE_UI"]==="true";
import { activitySyncEnabled,recordActivity,LmsError,type ActivityMode } from "./wix-lms";

// Only explicit Finish actions write completion; never migrate existing browser state.
// This feature is off by default until the Wix site and OAuth flow are verified.
export function useActivitySync(projectId:string,mode:ActivityMode,ready:boolean,position?:number){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const running=useRef(false),finished=useRef(false),queue=useRef<Promise<unknown>>(Promise.resolve());
  const writer=useRef<ReturnType<typeof openProgressWriter>>(null);
  const checkpoint=useRef<{event:Extract<import("./m1-progress").ProgressEvent,{kind:"visit"}>;confirmed:boolean}|null>(null);
  useEffect(()=>{finished.current=false;checkpoint.current=null;if(m1ProgressEnabled)writer.current=openProgressWriter();return()=>{writer.current=null;checkpoint.current=null;};},[projectId,mode]);
  useEffect(()=>{
    if(!m1ProgressEnabled||!ready)return;
    const save=writer.current;if(!save){setError("Sign in to save your progress.");return;}
    let current=true;const event={kind:"visit" as const,projectId,mode,...(typeof position==="number"&&Number.isSafeInteger(position)&&position>=1&&position<=10000?{position}:{})};
    const entry={event,confirmed:false};checkpoint.current=entry;
    const task=queue.current.catch(()=>undefined).then(async()=>{if(!current||writer.current!==save||running.current||finished.current)return;const r=await save(event);entry.confirmed=r.ok;if(current&&writer.current===save)setError(r.ok?"":membershipMessage(r.status)??"Checkpoint not confirmed. Only Wix-confirmed progress is recoverable.");});queue.current=task.catch(()=>{if(current&&writer.current===save)setError("Checkpoint not confirmed.");});
    return()=>{current=false;};
  },[projectId,mode,ready,position]);
  // Retry only a still-unconfirmed checkpoint while the authenticated lesson remains open.
  // Never mark an activity complete automatically or initiate a retry after the last verified deadline.
  useEffect(()=>{
    if(!m1ProgressEnabled||!ready)return;
    let alive=true;
    const retry=(signal:Event)=>{
      const deadline=(signal as CustomEvent<{deadline?:number}>).detail?.deadline;
      if(typeof deadline!=="number"||!Number.isFinite(deadline)||performance.now()>=deadline)return;
      const entry=checkpoint.current,save=writer.current;
      if(!entry||!save||entry.confirmed||finished.current||running.current)return;
      queue.current=queue.current.catch(()=>undefined).then(async()=>{
        if(!alive||writer.current!==save||checkpoint.current!==entry||entry.confirmed||finished.current||running.current||!navigator.onLine||performance.now()>=deadline)return;
        const r=await save(entry.event);entry.confirmed=r.ok;
        if(alive&&writer.current===save&&checkpoint.current===entry)setError(r.ok?"":membershipMessage(r.status)??"Checkpoint not confirmed. Save before the session ends.");
      }).catch(()=>{if(alive&&writer.current===save)setError("Checkpoint not confirmed.");});
    };
    window.addEventListener("bsr-lab-save-window",retry);
    return()=>{alive=false;window.removeEventListener("bsr-lab-save-window",retry);};
  },[projectId,mode,ready]);
  function message(cause:unknown){
    if(cause instanceof LmsError&&cause.status===401)return "Sign in to save your progress.";
    if(cause instanceof LmsError&&cause.code==="LEVEL_LOCKED")return "This level is locked.";
    if(cause instanceof LmsError&&cause.code==="STUDENT_NOT_INITIALIZED")return "Open your student dashboard to initialize your account, then retry.";
    return "Progress could not be saved. Please retry.";
  }
  useEffect(()=>{
    if(m1ProgressEnabled||privateJ5||!activitySyncEnabled||!ready)return;
    const ctrl=new AbortController();
    recordActivity(projectId,mode,"start",ctrl.signal).catch(cause=>{
      if(!ctrl.signal.aborted)setError(message(cause));
    });
    return()=>ctrl.abort();
  },[projectId,mode,ready]);
  useEffect(()=>{
    if(!privateJ5||!ready||!position||!Number.isInteger(position))return;
    const ticket=j5Session.begin();
    const timer=window.setTimeout(()=>{if(!ticket.current())return;void (async()=>{try{const r=await fetch("/api/dev/j5/progress",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json","X-STEM-J5":"1"},body:JSON.stringify({kind:"checkpoint",resourceId:projectId,mode,position}),signal:ticket.signal});const v=await r.json();if(ticket.current())setError(r.ok&&v?.ok===true?"":"Learning position not saved.");}catch{if(ticket.current())setError("Learning position not saved.");}finally{ticket.finish();}})();},350);
    return()=>{window.clearTimeout(timer);ticket.cancel();};
  },[projectId,mode,ready,position]);
  async function complete(){
    if(m1ProgressEnabled){
      const save=writer.current;if(!save){setError("Sign in to save your progress.");return false;}
      if(running.current)return false;
      running.current=true;setBusy(true);setError("");
      try{await queue.current;if(writer.current!==save)return false;const r=await save({kind:"finish",projectId,mode});if(!r.ok){setError(membershipMessage(r.status)??"Progress not confirmed. Retry Finish after signing in.");return false;}if(writer.current!==save)throw Error();finished.current=true;return true;}
      catch{setError("Progress not confirmed. Retry Finish after signing in.");return false;}
      finally{running.current=false;setBusy(false);}
    }
    if(privateJ5){setError("Verified completion is not available yet. Your completion has not been saved.");return false;}
    if(!activitySyncEnabled)return true;
    if(running.current)return false;
    running.current=true;setBusy(true);setError("");
    try{
      // Retry start idempotently; no fabricated timestamps or historical completions.
      await recordActivity(projectId,mode,"start");
      const saved=await recordActivity(projectId,mode,"complete");
      if(saved.status!=="Completed"&&saved.status!=="ReferenceReviewed")throw new Error("Completion not confirmed");
      return true;
    }catch(cause){setError(message(cause));return false;}
    finally{running.current=false;setBusy(false);}
  }
  return {enabled:m1ProgressEnabled||privateJ5||activitySyncEnabled,busy,error,complete};
}
