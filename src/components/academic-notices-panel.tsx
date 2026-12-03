import {useEffect,useState} from "react";
import {Award,Bell,Trophy,CheckCircle2} from "lucide-react";
import {captureNicknameAcademicNotices} from "@/lib/student-auth-wix.mjs";
import {adminAcademicNotices,type AcademicNotices,type AcademicNotice} from "@/lib/academic-notices.mjs";
import {BADGES} from "@/lib/achievement-badges.mjs";
const date=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",dateStyle:"medium",timeStyle:"short"});
const titles={quiz:"Quiz passed",practical:"Practical assessment passed",final:"Final assessment passed",badge:"Achievement badge unlocked",level:"Level completed",course:"Robotics course completed"};
function description(n:AcademicNotice){
 if(n.kind==="badge")return BADGES.find(b=>b.id===n.badgeId)?.title??"Achievement";
 if(n.kind==="level")return "Level "+n.level+" · QA certificate eligibility";
 if(n.kind==="course")return "All six levels · full-course QA certificate eligibility";
 if(n.kind==="final")return "Level "+n.level+" final assessment";
 return n.projectId?.replaceAll("-"," ")??"Robotics";
}
export function AcademicNoticesPanel({accountId}:{accountId?:string}){
 const [data,setData]=useState<AcademicNotices|null>(null),[status,setStatus]=useState("loading"),[revision,setRevision]=useState(0),[page,setPage]=useState(0);
 useEffect(()=>{let disposed=false,invalidated=false,generation=0;const c=new AbortController();
 const invalidate=()=>{invalidated=true;generation++;setData(null);setStatus("unavailable");};
 const read=async()=>{if(disposed||invalidated)return;const g=++generation;setData(null);setStatus("loading");
 try{const reader=accountId?null:captureNicknameAcademicNotices({storage:sessionStorage});const job=accountId?adminAcademicNotices(accountId,fetch,c.signal):reader?.();if(!job){setStatus("unavailable");return;}const r=await job;if(disposed||invalidated||g!==generation)return;if(r.ok&&r.notices){setData(r.notices);setPage(p=>Math.min(p,Math.max(0,Math.ceil(r.notices!.items.length/10)-1)));setStatus("ready");}else setStatus("unavailable");}catch{if(!disposed&&!invalidated&&g===generation)setStatus("unavailable");}};
 const visible=()=>{if(document.visibilityState==="visible")void read();};void read();window.addEventListener("focus",visible);document.addEventListener("visibilitychange",visible);window.addEventListener("bsr-m1-progress-saved",visible);window.addEventListener("bsr-s2-session-changed",invalidate);
 return()=>{disposed=true;generation++;c.abort();window.removeEventListener("focus",visible);document.removeEventListener("visibilitychange",visible);window.removeEventListener("bsr-m1-progress-saved",visible);window.removeEventListener("bsr-s2-session-changed",invalidate);};},[accountId,revision]);
 return <section aria-label="Academic achievement notifications" className="space-y-3 rounded-xl border border-sky-200 bg-white p-4"><div className="flex justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-black"><Bell className="h-5 w-5"/>Academic notifications</h2><button className="text-sm font-bold text-sky-700" onClick={()=>setRevision(n=>n+1)}>Refresh</button></div>{!data?<p role="status">{status==="loading"?"Checking verified achievements…":"Academic notifications unavailable."}</p>:<><p className="text-xs text-slate-600">{data.total} recorded achievements and recognitions · newest first</p>{!data.items.length?<p className="text-sm">No verified academic notifications yet.</p>:data.items.slice(page*10,page*10+10).map(n=>{const Icon=n.kind==="badge"?Award:n.kind==="level"||n.kind==="course"?Trophy:CheckCircle2;return <article key={n.id} className="flex gap-3 rounded-lg border p-3 text-sm"><Icon className="h-6 w-6 shrink-0 text-emerald-700"/><div className="min-w-0 flex-1"><strong>{titles[n.kind]}</strong><p>{description(n)}</p><p className="text-xs text-slate-500">{date.format(n.at)} MYT</p></div>{n.xp>0&&<strong className="text-emerald-700">+{n.xp} XP</strong>}</article>;})}{data.items.length>10&&<div className="flex justify-between text-xs"><button disabled={page===0} onClick={()=>setPage(n=>n-1)}>Previous</button><span>{page+1}/{Math.ceil(data.items.length/10)}</span><button disabled={(page+1)*10>=data.items.length} onClick={()=>setPage(n=>n+1)}>Next</button></div>}{data.total>data.items.length&&<p className="text-xs">Showing latest 50 records.</p>}<p className="text-xs text-slate-500">Recognition only. XP is already counted in your total. QA certificate eligibility is not an official certificate. In-app only.</p></>}</section>;
}
