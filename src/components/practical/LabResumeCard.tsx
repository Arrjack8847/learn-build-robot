import {BookOpen,ArrowRight} from "lucide-react";
import {labResumeHref,type LabResume} from "@/lib/lab-overview.mjs";
export function LabResumeCard({resume:target}:{resume:LabResume}){
 return <section className="rounded-2xl border border-sky-100 bg-white p-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h2 className="flex items-center gap-2 font-black"><BookOpen className="size-5 text-sky-700"/>Continue your last activity</h2>
   <p className="mt-1 text-sm text-slate-700">Level {target.level} · {target.projectId.replace(/^level-[2-6]-/,"").replaceAll("-"," ")} · {target.mode==="learning"?"Learning":"Building"}{target.position===null?"":" · Saved position "+target.position}</p></div>
   <a href={labResumeHref(target)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 font-bold text-white">Resume activity<ArrowRight className="size-4"/></a></div>
 </section>;
}
