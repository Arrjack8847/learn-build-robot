import {useEffect,useRef,useState} from "react";
import type {MembershipHistory} from "@/lib/student-auth-wix.mjs";
type Reader=()=>Promise<{ok:boolean;status:string;history?:MembershipHistory}>;
const format=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
export function MembershipHistoryPanel({openReader}:{openReader:()=>Reader|null}){
 const [open,setOpen]=useState(false),[data,setData]=useState<MembershipHistory|null>(null),[status,setStatus]=useState("idle"),[page,setPage]=useState(0),[revision,setRevision]=useState(0);
 const generation=useRef(0);
 useEffect(()=>{
  if(!open)return;
  const g=++generation.current,read=openReader();setData(null);setStatus("loading");setPage(0);
  if(!read){setStatus("error");return;}
  void read().then(r=>{if(g!==generation.current)return;if(!r.ok||!r.history){setStatus("error");return;}setData(r.history);setStatus("ready");}).catch(()=>{if(g===generation.current)setStatus("error");});
  const invalidate=()=>{generation.current++;setData(null);setStatus("error");};
  window.addEventListener("bsr-s2-session-changed",invalidate);
  return()=>{generation.current++;window.removeEventListener("bsr-s2-session-changed",invalidate);};
 },[open,openReader,revision]);
 const entries=data?[...data.entries].reverse():[],pages=Math.ceil(entries.length/10);
 return <div className="mt-4 space-y-3 border-t border-sky-100 pt-4"><button type="button" aria-expanded={open} onClick={()=>{setOpen(v=>!v);setData(null);}} className="w-full text-left text-sm font-bold text-sky-700">{open?"Hide":"View"} membership and payment history</button>{open&&<><p className="text-xs text-slate-500">Applied sandbox payments only. Historical verification records are not live refund checks or tax receipts.</p>{status==="loading"?<p role="status" className="text-sm">Loading history…</p>:status==="error"?<p role="alert" className="text-sm text-rose-700">Wix history could not be confirmed.</p>:data&&<><p className="text-sm font-bold">{entries.length} recorded payments · RM{(entries.reduce((n,e)=>n+e.amountMinor,0)/100).toLocaleString("en-MY",{minimumFractionDigits:2})} recorded</p>{!entries.length?<p className="text-sm text-slate-600">No applied membership payments yet.</p>:entries.slice(page*10,page*10+10).map(e=><article key={e.startsAt} className="space-y-1 rounded-xl border border-sky-100 p-3 text-sm"><div className="flex justify-between gap-2 font-bold"><span>{e.kind==="initial"?"Initial membership":"Renewal"}</span><span>RM360.00</span></div><p className="text-xs text-slate-600">{e.kind==="initial"?"Activated":"Verified"}: {format.format(e.recordedAt)} MYT</p><p className="text-xs">Period: {format.format(e.startsAt)} – {format.format(e.expiresAt)} MYT</p><p className="text-xs font-bold text-emerald-700">Applied · Sandbox</p></article>)}{pages>1&&<div className="flex items-center justify-between text-xs"><button type="button" disabled={page===0} onClick={()=>setPage(n=>n-1)}>Previous</button><span>{page+1} / {pages}</span><button type="button" disabled={page+1>=pages} onClick={()=>setPage(n=>n+1)}>Next</button></div>}</>}<button type="button" disabled={status==="loading"} onClick={()=>setRevision(n=>n+1)} className="text-xs font-bold text-sky-700 disabled:opacity-40">Refresh history</button></>}</div>;
}
