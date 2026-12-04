import {useEffect,useRef,useState} from "react";
import {Clock} from "lucide-react";
import {labWarningStage,remainingSeconds} from "@/lib/learning-countdown.mjs";
export function LabExpiryWarning({deadline,showCountdown=true,pending=false}:{deadline:number;showCountdown?:boolean;pending?:boolean}){
 const [seconds,setSeconds]=useState(()=>remainingSeconds(deadline,performance.now())),sent=useRef("");
 useEffect(()=>{
  const tick=()=>{
   const now=performance.now(),stage=labWarningStage(deadline,now);
   setSeconds(remainingSeconds(deadline,now));
   if(pending)return;
   if(stage==="none"){sent.current="";return;}
   if(stage==="expired"||sent.current===stage)return;
   sent.current=stage;
   window.dispatchEvent(new CustomEvent("bsr-lab-save-window",{detail:{deadline}}));
  };
  tick();const timer=window.setInterval(tick,1000);return()=>window.clearInterval(timer);
 },[deadline,pending]);
 if(seconds<=0||(!showCountdown&&seconds>300))return null;
 if(pending||seconds>300)return <aside className="flex shrink-0 items-center justify-between gap-2 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-900"><span className="flex items-center gap-2"><Clock aria-hidden="true" className="size-4"/>{pending?"Last verified session time":"Lab Session"}</span><strong role="timer" aria-label="Remaining lab time" className="tabular-nums">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</strong></aside>;
 return <aside className={"flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm font-medium "+(seconds<=60?"bg-rose-100 text-rose-900":"bg-amber-100 text-amber-900")}>
  <span className="flex items-center gap-2"><Clock aria-hidden="true" className="size-4 shrink-0"/><strong role="timer" aria-label="Remaining lab time">{seconds<=60?"Less than a minute left":"Session ending soon"} · {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</strong></span>
  <span role="status">Finish and save your work before time runs out. Submit quiz answers before leaving.</span>
 </aside>;
}
