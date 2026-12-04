import {useEffect,useState} from "react";
import {captureNicknameLevelProgress} from "@/lib/student-auth-wix.mjs";
import {validLevelProgress,type LevelProgress} from "@/lib/level-progression.mjs";
export function useLevelProgress(enabled=true,pollMs=0){
 const [value,setValue]=useState<LevelProgress|null>(null),[status,setStatus]=useState("loading"),[reload,setReload]=useState(0);
 useEffect(()=>{
  if(!enabled){setValue(null);setStatus("loading");return;}
  let disposed=false,generation=0,inFlight=false,pending=false,timer:number|undefined;
  const cancelTimer=()=>{if(timer!==undefined)window.clearTimeout(timer);timer=undefined;};
  const visible=()=>document.visibilityState==="visible"&&navigator.onLine;
  const schedule=()=>{cancelTimer();if(!disposed&&pollMs>0&&visible())timer=window.setTimeout(()=>void read(false),Math.max(30000,pollMs));};
  async function read(invalidate:boolean){
   if(disposed)return;
   cancelTimer();
   if(invalidate){generation++;setValue(null);setStatus("loading");}
   if(!visible()){generation++;setValue(null);setStatus("PROGRESSION_UNAVAILABLE");pending=false;return;}
   if(inFlight){pending=pending||invalidate;return;}
   inFlight=true;const n=++generation;
   try{
    const client=captureNicknameLevelProgress({storage:sessionStorage});
    const r=await client?.();
    if(disposed||n!==generation)return;
    if(r?.ok&&validLevelProgress(r.progression)){setValue(r.progression);setStatus("ready");}
    else{setValue(null);setStatus(r?.status??"STUDENT_AUTH_REQUIRED");}
   }catch{if(!disposed&&n===generation){setValue(null);setStatus("PROGRESSION_UNAVAILABLE");}}
   finally{inFlight=false;if(!disposed){if(pending){pending=false;void read(true);}else schedule();}}
  }
  const refresh=()=>void read(true);
  refresh();
  window.addEventListener("bsr-m1-progress-saved",refresh);window.addEventListener("bsr-s2-session-changed",refresh);window.addEventListener("focus",refresh);window.addEventListener("online",refresh);window.addEventListener("offline",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{disposed=true;generation++;cancelTimer();window.removeEventListener("bsr-m1-progress-saved",refresh);window.removeEventListener("bsr-s2-session-changed",refresh);window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);window.removeEventListener("offline",refresh);document.removeEventListener("visibilitychange",refresh);};
 },[enabled,reload,pollMs]);
 return {value:enabled?value:null,status:enabled?status:"loading",refresh:()=>setReload(n=>n+1)};
}
