import {useEffect,useRef,useState} from "react";
import {Clock} from "lucide-react";
import {labWarningStage,remainingSeconds} from "@/lib/learning-countdown.mjs";
export function LabExpiryWarning({deadline}:{deadline:number}){
 const [seconds,setSeconds]=useState(0),sent=useRef("");
 useEffect(()=>{
  const tick=()=>{
   const now=performance.now(),stage=labWarningStage(deadline,now);
   setSeconds(remainingSeconds(deadline,now));
   if(stage==="none"){sent.current="";return;}
   if(stage==="expired"||sent.current===stage)return;
   sent.current=stage;
   window.dispatchEvent(new Event("bsr-lab-save-window"));
  };
  tick();const timer=window.setInterval(tick,1000);return()=>window.clearInterval(timer);
 },[deadline]);
 if(seconds<=0||seconds>300)return null;
 return <aside role="status" className={"flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm font-medium "+(seconds<=60?"bg-rose-100 text-rose-900":"bg-amber-100 text-amber-900")}>
  <span className="flex items-center gap-2"><Clock aria-hidden="true" className="size-4 shrink-0"/><strong>{seconds<=60?"Less than a minute left":"Session ending soon"} · {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</strong></span>
  <span>Finish and save your work before time runs out. Submit quiz answers before leaving.</span>
  <button type="button" className="rounded-md border border-current px-2 py-1 font-bold" onClick={()=>window.dispatchEvent(new Event("bsr-lab-save-window"))}>Retry checkpoint</button>
 </aside>;
}
