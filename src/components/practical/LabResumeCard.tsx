import {useEffect,useState} from "react";
import {BookOpen,ArrowRight,RefreshCw} from "lucide-react";
import {openProgressReader} from "@/lib/m1-progress";
import {labResumeTarget} from "@/lib/lab-resume.mjs";
import type {LevelProgress} from "@/lib/level-progression.mjs";
import type {CourseProgress} from "@/lib/student-auth-wix.mjs";
export function LabResumeCard({progression}:{progression:LevelProgress}){
 const [course,setCourse]=useState<CourseProgress|undefined>(),[status,setStatus]=useState("loading"),[revision,setRevision]=useState(0);
 useEffect(()=>{
  let alive=true,generation=0;
  const read=async()=>{
   const g=++generation;setCourse(undefined);setStatus("loading");
   if(!navigator.onLine||document.visibilityState!=="visible"){setStatus("unavailable");return;}
   try{const r=await openProgressReader()?.();if(!alive||g!==generation)return;
    if(r?.ok&&r.courses){setCourse(r.courses.find(c=>c.course==="robot"));setStatus("ready");}else setStatus("unavailable");
   }catch{if(alive&&g===generation)setStatus("unavailable");}
  };
  const refresh=()=>void read();refresh();
  window.addEventListener("bsr-s2-session-changed",refresh);window.addEventListener("online",refresh);window.addEventListener("offline",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{alive=false;generation++;window.removeEventListener("bsr-s2-session-changed",refresh);window.removeEventListener("online",refresh);window.removeEventListener("offline",refresh);document.removeEventListener("visibilitychange",refresh);};
 },[revision]);
 const target=labResumeTarget(course,progression);
 if(status==="ready"&&!target)return null;
 return <section className="rounded-2xl border border-sky-100 bg-white p-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h2 className="flex items-center gap-2 font-black"><BookOpen className="size-5 text-sky-700"/>Continue your last activity</h2>
  {target?<p className="mt-1 text-sm text-slate-700">Level {target.level} · {target.projectId.replace(/^level-[2-6]-/,"").replaceAll("-"," ")} · {target.mode==="learning"?"Learning":"Building"}{target.position===null?"":" · Saved position "+target.position}</p>:<p role="status" className="mt-1 text-sm text-slate-600">{status==="loading"?"Checking saved Wix position…":"Saved position could not be verified."}</p>}</div>
  {target?<a href={target.href} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 font-bold text-white">Resume activity<ArrowRight className="size-4"/></a>:status==="unavailable"?<button type="button" onClick={()=>setRevision(n=>n+1)} className="inline-flex items-center gap-2 font-bold text-sky-700"><RefreshCw className="size-4"/>Retry</button>:null}</div>
 </section>;
}
