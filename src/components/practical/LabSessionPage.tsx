import {useEffect,useState} from "react";
import {LabResumeCard} from "@/components/practical/LabResumeCard";
import {ArrowLeft,CheckCircle2,Clock,Lock,RefreshCw,UserRound} from "lucide-react";
import {Link} from "@tanstack/react-router";
import {useLabOverview,useVerifiedLabDeadline} from "@/components/membership-course-gate";
import {remainingSeconds} from "@/lib/learning-countdown.mjs";
const names=["Little Inventors","Creative Builders","Problem Solvers","Tech Explorers","Innovators","Future Makers"] as const;
export function LabSessionPage(){
 const deadline=useVerifiedLabDeadline();
 const [remaining,setRemaining]=useState(0);
 const {snapshot,refresh,status}=useLabOverview(),progression=snapshot?.progression??null;
 useEffect(()=>{
  const tick=()=>setRemaining(deadline===null?0:remainingSeconds(deadline,performance.now()));
  tick();const timer=window.setInterval(tick,1000);
  return()=>window.clearInterval(timer);
 },[deadline]);
 const active=deadline!==null&&remaining>0&&deadline>performance.now();
 const pending=status==="checking",needsCheckin=["checkin_required","learning_required","staff_required","session_expired"].includes(status??"");
 const inactiveMessage=pending?"Connecting to your Lab Session…":status==="timeout"?"Wix did not respond within 30 seconds. Your levels stay locked until confirmed. Check again.":status==="offline"?"You are offline. Reconnect to resume verification.":status==="network_error"?"Connection to Wix failed. Check your internet connection and try again.":status==="sign_in"?"Sign in to your student account.":status==="expired"||status==="not_enrolled"?"An active Robotics membership is required.":status==="session_expired"||deadline!==null?"Your learning session has ended. Your saved progress is preserved.":needsCheckin?"Check in with your instructor’s classroom code to continue.":"Wix could not confirm your Lab Session. Check again or return to check-in.";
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
     <div className="flex items-center gap-3"><Clock className="size-6 text-sky-700"/><div><p className="text-sm font-semibold">Remaining session time</p><p role="timer" aria-label="Remaining session time" className="text-3xl font-black tabular-nums">{deadline===null?(pending?"--:--":"Unavailable"):Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0")}</p></div></div>
     <p className="text-sm text-slate-600">{active?"Verified by Wix · time does not reset on refresh":"Session time appears after confirmation"}</p>
    </div>
   </section>
   {!active&&<section role="status" className="rounded-2xl bg-white p-5"><p>{inactiveMessage}</p><div className="mt-3 flex flex-wrap gap-4">{!pending&&<button type="button" onClick={refresh} className="font-bold text-sky-700">Check again</button>}<a href={status==="sign_in"?"/auth/":status==="expired"||status==="not_enrolled"?"/student/dashboard?section=membership":"/student/check-in"} className="font-bold text-sky-700">{status==="sign_in"?"Sign in":status==="expired"||status==="not_enrolled"?"View membership":"Back to check-in"}</a></div></section>}
   {/* LS9.1: the six public curriculum cards never depend on a network response. */}
    <section className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-black">Choose your level</h2><span className="text-sm font-bold">{active&&progression?completed+" / 6 levels completed":pending?"Loading progress":"Progress unavailable"}</span></div>
     <progress aria-label="Completed levels" max={6} value={active?completed:0} className="h-2 w-full accent-sky-600"/>{active&&progression&&<button type="button" onClick={refresh} className="inline-flex items-center gap-1 text-sm font-bold text-sky-700"><RefreshCw className="size-4"/>Refresh assessment results</button>}
     {active&&!progression&&<p role="status" className="text-sm text-slate-600">{"Wix could not verify your level progress. Levels remain locked until confirmed."} <button type="button" onClick={refresh} className="inline-flex items-center gap-1 font-bold text-sky-700"><RefreshCw className="size-4"/>Refresh</button></p>}
    </section>
    {active&&snapshot?.resume&&<LabResumeCard resume={snapshot.resume}/>}
    <ul aria-label="Robotics levels" className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2 lg:grid-cols-3">
    {names.map((name,i)=>{
     const n=i+1,row=progression?.levels[i],locked=!active||!row||row.status==="locked",done=row?.status==="completed";
     const label=!active?(pending?"Waiting for session":"Locked"):!row?"Checking progress":locked?"Locked":done?"Completed":row.status==="awaiting-final"?"Final assessment ready":row.status==="in-progress"?"In progress":"Available";
     const body=<><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold text-sky-700">Level {n}</span><span className="inline-flex items-center gap-1 text-xs font-bold">{locked?<Lock className="size-4"/>:done?<CheckCircle2 className="size-4 text-emerald-700"/>:null}{label}</span></div><img loading="lazy" decoding="async" alt="" src={"/assets/level-artwork/level-"+n+".webp"} className="mx-auto h-28 w-full object-contain"/><h3 className="text-lg font-black">{name}</h3><p className="min-h-10 text-sm text-slate-600">{locked?(!active?"Available after session and progress confirmation":n===1?"Waiting for verified progress":"Complete Level "+i+" coursework and pass its final assessment"):(row?.courseworkPercent??0)+"% coursework complete"}</p><span className={"block rounded-xl px-3 py-2 text-center text-sm font-bold "+(locked?"bg-slate-100 text-slate-600":"bg-sky-700 text-white")}>{locked?"Locked":done?"Review level":row?.status==="unlocked"?"Start level":"Continue level"}</span></>;
     const style="flex h-full flex-col gap-3 rounded-2xl border border-sky-100 bg-white p-4 shadow-sm";
     return <li key={n} className="flex flex-col gap-2"><div className="flex-1">{locked?<div aria-disabled="true" className={style}>{body}</div>:n===1?<Link preload={false} to="/practical/level-1" className={style+" focus-visible:outline-2"}>{body}</Link>:<Link preload={false} to="/practical/levels/$levelNumber" params={{levelNumber:String(n)}} className={style+" focus-visible:outline-2"}>{body}</Link>}</div>{!locked&&row?.status==="awaiting-final"&&<Link preload={false} to={`/practical/level-${n as 1|2|3|4|5|6}/final-build` as const} className="block rounded-xl bg-amber-100 px-3 py-3 text-center text-sm font-bold text-amber-900">Open final assessment</Link>}</li>;
    })}
    </ul>
  </div>
 </main>;
}
