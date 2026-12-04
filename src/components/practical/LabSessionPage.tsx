import {useEffect,useState} from "react";
import {LabResumeCard} from "@/components/practical/LabResumeCard";
import {ArrowLeft,CheckCircle2,Clock,Lock,RefreshCw,UserRound} from "lucide-react";
import {Link} from "@tanstack/react-router";
import {useVerifiedLabDeadline} from "@/components/membership-course-gate";
import {useLevelProgress} from "@/lib/use-level-progress";
import {remainingSeconds} from "@/lib/learning-countdown.mjs";
const names=["Little Inventors","Creative Builders","Problem Solvers","Tech Explorers","Innovators","Future Makers"] as const;
export function LabSessionPage(){
 const deadline=useVerifiedLabDeadline();
 const [remaining,setRemaining]=useState(0);
 const {value:progression,status,refresh}=useLevelProgress(deadline!==null,30000);
 useEffect(()=>{
  const tick=()=>setRemaining(deadline===null?0:remainingSeconds(deadline,performance.now()));
  tick();const timer=window.setInterval(tick,1000);
  return()=>window.clearInterval(timer);
 },[deadline]);
 const active=deadline!==null&&remaining>0;
 const completed=progression?.levels.filter(r=>r.status==="completed").length??0;
 return <main className="h-full overflow-y-auto bg-[#f4fbff] text-[#20395c]">
  <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-8">
   <header className="flex items-center justify-between gap-3">
    <a href="/student/dashboard?section=learning" aria-label="Back to student dashboard" className="grid size-11 shrink-0 place-items-center rounded-full border border-sky-100 bg-white"><ArrowLeft className="size-5"/></a>
    <img alt="BE STEM READY" src="/home/be-stem-ready-logo.svg" className="h-12 max-w-[55%] object-contain"/>
    <a href="/student/dashboard?section=progress" aria-label="My progress" className="grid size-11 shrink-0 place-items-center rounded-full border border-sky-100 bg-white"><UserRound className="size-5"/></a>
   </header>
   <section className="rounded-3xl border border-sky-100 bg-white p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-sky-700">Robotics</p><h1 className="text-2xl font-black sm:text-3xl">Lab Session</h1></div>{active&&<span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800"><CheckCircle2 className="size-4"/>Checked in</span>}</div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-sky-50 p-4">
     <div className="flex items-center gap-3"><Clock className="size-6 text-sky-700"/><div><p className="text-sm font-semibold">Remaining session time</p><p role="timer" aria-label="Remaining session time" className="text-3xl font-black tabular-nums">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")}</p></div></div>
     <p className="text-sm text-slate-600">Verified by Wix · time does not reset on refresh</p>
    </div>
   </section>
   {!active?<section role="status" className="rounded-2xl bg-white p-5"><p>Verifying active learning time. If your session ended, your progress is saved.</p><a href="/student/dashboard?section=booking" className="mt-3 inline-block font-bold text-sky-700">Back to booking</a></section>:<>
    <section className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-black">Choose your level</h2><span className="text-sm font-bold">{progression?completed+" / 6 levels completed":"Checking progress"}</span></div>
     <progress aria-label="Completed levels" max={6} value={completed} className="h-2 w-full accent-sky-600"/>{progression&&<button type="button" onClick={refresh} className="inline-flex items-center gap-1 text-sm font-bold text-sky-700"><RefreshCw className="size-4"/>Refresh assessment results</button>}
     {!progression&&<p role="status" className="text-sm text-slate-600">{status==="loading"?"Loading your saved progress…":"Wix could not verify your level progress. Levels remain locked until confirmed."} <button type="button" onClick={refresh} className="inline-flex items-center gap-1 font-bold text-sky-700"><RefreshCw className="size-4"/>Refresh</button></p>}
    </section>
    {progression&&<LabResumeCard progression={progression}/>}
    <ul aria-label="Robotics levels" className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2 lg:grid-cols-3">
    {names.map((name,i)=>{
     const n=i+1,row=progression?.levels[i],locked=!row||row.status==="locked",done=row?.status==="completed";
     const label=!row?"Checking progress":locked?"Locked":done?"Completed":row.status==="awaiting-final"?"Final assessment ready":row.status==="in-progress"?"In progress":"Available";
     const body=<><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold text-sky-700">Level {n}</span><span className="inline-flex items-center gap-1 text-xs font-bold">{locked?<Lock className="size-4"/>:done?<CheckCircle2 className="size-4 text-emerald-700"/>:null}{label}</span></div><img loading="lazy" decoding="async" alt="" src={"/assets/level-artwork/level-"+n+".webp"} className="mx-auto h-28 w-full object-contain"/><h3 className="text-lg font-black">{name}</h3><p className="min-h-10 text-sm text-slate-600">{locked?(n===1?"Waiting for verified progress":"Complete Level "+i+" coursework and pass its final assessment"):(row?.courseworkPercent??0)+"% coursework complete"}</p><span className={"block rounded-xl px-3 py-2 text-center text-sm font-bold "+(locked?"bg-slate-100 text-slate-600":"bg-sky-700 text-white")}>{locked?"Locked":done?"Review level":row?.status==="unlocked"?"Start level":"Continue level"}</span></>;
     const style="flex h-full flex-col gap-3 rounded-2xl border border-sky-100 bg-white p-4 shadow-sm";
     return <li key={n} className="flex flex-col gap-2"><div className="flex-1">{locked?<div aria-disabled="true" className={style}>{body}</div>:n===1?<Link to="/practical/level-1" className={style+" focus-visible:outline-2"}>{body}</Link>:<Link to="/practical/levels/$levelNumber" params={{levelNumber:String(n)}} className={style+" focus-visible:outline-2"}>{body}</Link>}</div>{!locked&&row?.status==="awaiting-final"&&<a href={"/practical/level-"+n+"/final-build"} className="block rounded-xl bg-amber-100 px-3 py-3 text-center text-sm font-bold text-amber-900">Open final assessment</a>}</li>;
    })}
    </ul>
   </>}
  </div>
 </main>;
}
