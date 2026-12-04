import {useMemo,useState} from "react";
import {learningHistory,filterHistory,type HistoryFilter,type HistoryRow} from "@/lib/learning-history.mjs";
import type {CourseProgress} from "@/lib/student-auth-wix.mjs";
import {getProject} from "@/data/practical";
const filters: {id:HistoryFilter;label:string}[]=[{id:"all",label:"All activities"},{id:"learning",label:"Lessons"},{id:"building",label:"Building"},{id:"quiz",label:"Quizzes"}];
const names={learning:"Lesson",building:"Building",quiz:"Quiz"};
const status=(row:HistoryRow)=>row.status==="completed"?"Completed":row.status==="passed"?"Passed":row.status==="failed"?"Failed":row.status==="reported-pass"?"Reported pass":"Reported retry";
const PAGE=25;
export function StudentLearningHistory({course}:{course:CourseProgress}){
 const [filter,setFilter]=useState<HistoryFilter>("all"),[page,setPage]=useState(0);
 const all=useMemo(()=>learningHistory(course),[course]);
 const rows=useMemo(()=>filterHistory(all,filter),[all,filter]);
 const pages=Math.max(1,Math.ceil(rows.length/PAGE)),current=Math.min(page,pages-1);
 return <section aria-labelledby="learning-history-heading" className="mt-5 border-t border-sky-100 pt-5">
  <h3 id="learning-history-heading" className="text-lg font-black">Learning history</h3><p className="mt-1 text-sm text-slate-600">Your saved Robotics activities from Wix, newest first.</p>
  <div role="group" aria-label="Filter learning history" className="mt-3 flex flex-wrap gap-2">{filters.map(f=><button key={f.id} type="button" aria-pressed={filter===f.id} onClick={()=>{setFilter(f.id);setPage(0);}} className={"rounded-xl border px-3 py-2 text-sm font-bold "+(filter===f.id?"border-sky-600 bg-sky-600 text-white":"border-sky-200 bg-white text-sky-700")}>{f.label}</button>)}</div>
  <p role="status" className="mt-3 text-xs text-slate-600">{rows.length} saved {rows.length===1?"activity":"activities"}</p>
  {!rows.length?<p className="mt-3 rounded-xl bg-sky-50 p-4 text-sm">No saved activities in this category yet.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full min-w-[450px] text-left text-sm"><thead><tr className="border-b border-sky-200"><th scope="col" className="py-2 pr-3">Activity</th><th scope="col" className="py-2 pr-3">Result</th><th scope="col" className="py-2">Date</th></tr></thead><tbody>{rows.slice(current*PAGE,(current+1)*PAGE).map(row=><tr key={row.key} className="border-b border-sky-100 align-top"><td className="py-3 pr-3"><a className="font-bold text-sky-700 underline" href={"/projects/"+encodeURIComponent(row.projectId)}>{getProject(row.projectId)?.title??row.projectId}</a><p className="text-xs text-slate-600">{names[row.kind]}</p></td><td className="py-3 pr-3"><span className={row.status==="failed"?"font-bold text-rose-700":row.status==="passed"||row.status==="completed"?"font-bold text-emerald-700":"font-bold text-slate-700"}>{status(row)}</span>{row.kind==="quiz"&&<p>{row.score}/{row.total} · {(row.score??0)*20}%</p>}{row.kind==="building"&&<p className="text-xs text-slate-600">Learner-reported</p>}</td><td className="py-3">{row.at===null?"Date not recorded":<time dateTime={new Date(row.at).toISOString()}>{new Date(row.at).toLocaleString()}</time>}</td></tr>)}</tbody></table></div>}
  {pages>1&&<nav aria-label="History pages" className="mt-4 flex items-center justify-between gap-3"><button type="button" disabled={current===0} onClick={()=>setPage(current-1)} className="rounded-xl border border-sky-200 px-3 py-2 text-sm font-bold disabled:opacity-40">Previous</button><span className="text-xs">Page {current+1} of {pages}</span><button type="button" disabled={current+1>=pages} onClick={()=>setPage(current+1)} className="rounded-xl border border-sky-200 px-3 py-2 text-sm font-bold disabled:opacity-40">Next</button></nav>}
  <p className="mt-3 text-xs text-slate-500">New quiz scores are graded by Wix. Older reported results and building completion are learner-reported. Historical activities without timestamps appear last.</p>
 </section>;
}
