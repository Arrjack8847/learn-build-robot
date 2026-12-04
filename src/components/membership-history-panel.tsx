import {useEffect,useMemo,useRef,useState} from "react";
import type {MembershipHistory} from "@/lib/student-auth-wix.mjs";
import {paymentConfirmations} from "@/lib/payment-confirmations.mjs";
import {PaymentConfirmationCard} from "@/components/payment-confirmation-card";
type Reader=()=>Promise<{ok:boolean;status:string;history?:MembershipHistory}>;
const format=new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
export function MembershipHistoryPanel({openReader,refreshVersion=0}:{openReader:()=>Reader|null;refreshVersion?:number}){
 const [open,setOpen]=useState(false),[data,setData]=useState<MembershipHistory|null>(null),[status,setStatus]=useState("loading"),[page,setPage]=useState(0),[revision,setRevision]=useState(0);
 const generation=useRef(0);
 useEffect(()=>{
  const read=openReader();let disposed=false,invalidated=false;
  const invalidate=()=>{invalidated=true;generation.current++;setData(null);setStatus("error");};
  const refresh=async()=>{if(disposed||invalidated)return;const g=++generation.current;setData(null);setStatus("loading");
   if(!read){setStatus("error");return;}
   try{const r=await read();if(disposed||invalidated||g!==generation.current)return;
    if(!r.ok||!r.history||paymentConfirmations(r.history)===null){setStatus("error");return;}
    setData(r.history);setStatus("ready");setPage(p=>Math.min(p,Math.max(0,Math.ceil(r.history!.entries.length/10)-1)));
   }catch{if(!disposed&&!invalidated&&g===generation.current)setStatus("error");}
  };
  const visible=()=>{if(document.visibilityState==="visible")void refresh();};
  window.addEventListener("bsr-s2-session-changed",invalidate);document.addEventListener("visibilitychange",visible);window.addEventListener("focus",visible);const timer=window.setInterval(visible,60000);void refresh();
  return()=>{disposed=true;generation.current++;window.clearInterval(timer);window.removeEventListener("bsr-s2-session-changed",invalidate);document.removeEventListener("visibilitychange",visible);window.removeEventListener("focus",visible);};
 },[openReader,revision,refreshVersion]);
 const entries=useMemo(()=>data?paymentConfirmations(data)??[]:[],[data]),pages=Math.ceil(entries.length/10);
 const totalMinor=useMemo(()=>entries.reduce((n,e)=>n+e.amountMinor,0),[entries]);
 return <section aria-label="Payment confirmations and membership history" className="mt-4 space-y-3 border-t border-sky-100 pt-4"><div className="flex justify-between gap-2"><h3 className="font-bold">Payment confirmations</h3><button type="button" onClick={()=>setRevision(n=>n+1)} className="text-xs font-bold text-sky-700">Refresh</button></div>{status==="loading"?<p role="status" className="text-sm">Checking verified Wix payments…</p>:status==="error"||!data?<p role="alert" className="text-sm text-rose-700">Wix payment history could not be confirmed.</p>:<><p className="text-xs text-slate-600">Only applied sandbox membership payments are shown. Pending checkout does not confirm payment.</p>{entries[0]?<PaymentConfirmationCard payment={entries[0]}/>:<p className="text-sm">No applied membership payments yet.</p>}<p className="text-xs text-slate-500">Checked {format.format(data.membership.observedAt)} MYT · In-app only</p><button type="button" aria-expanded={open} onClick={()=>{setOpen(v=>!v);setPage(0);}} className="w-full text-left text-sm font-bold text-sky-700">{open?"Hide":"View"} membership and payment history ({entries.length})</button>{open&&<><p className="text-sm font-bold">{entries.length} recorded payments · RM{(totalMinor/100).toLocaleString("en-MY",{minimumFractionDigits:2})} recorded</p>{entries.slice(page*10,page*10+10).map(e=><PaymentConfirmationCard key={e.id} payment={e}/>)}{pages>1&&<div className="flex items-center justify-between text-xs"><button type="button" disabled={page===0} onClick={()=>setPage(n=>n-1)}>Previous</button><span>{page+1} / {pages}</span><button type="button" disabled={page+1>=pages} onClick={()=>setPage(n=>n+1)}>Next</button></div>}</>}</>}</section>;
}
