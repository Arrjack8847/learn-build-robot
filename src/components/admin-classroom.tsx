import {useEffect,useRef,useState} from "react";
import {adminClassroom,type ClassroomStatus,type ClassroomCommand} from "@/lib/admin-classroom.mjs";
const time=(n:number)=>new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",timeStyle:"short"}).format(n);
const btn="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40";
export function AdminClassroom(){
 const [data,setData]=useState<ClassroomStatus|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[refresh,setRefresh]=useState(0),[shown,setShown]=useState<{code:string;sessionId:string;generation:number;expiresAt:number;deadline:number}|null>(null);
 const lock=useRef(false),alive=useRef(false),reading=useRef(false),clock=useRef<{at:number;started:number}|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  if(busy)return;const controller=new AbortController();
  async function read(){
   if(reading.current||lock.current||document.visibilityState!=="visible")return;
   reading.current=true;const started=performance.now();
   try{const r=await adminClassroom({action:"classroom-status"},fetch,controller.signal);
    if(controller.signal.aborted||lock.current)return;
    if(r.ok&&r.status==="ADMIN_CLASSROOM"){clock.current={at:r.observedAt,started};setData(r);setShown(old=>old&&r.session?.id===old.sessionId&&r.session.codeGeneration===old.generation&&r.observedAt<old.expiresAt?old:null);}
    else{setData(null);setShown(null);setMessage("Classroom status unavailable: "+r.status);}
   }finally{reading.current=false;}
  }
  const poll=()=>void read();poll();const timer=window.setInterval(poll,15000);document.addEventListener("visibilitychange",poll);return()=>{controller.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",poll);};
 },[busy,refresh]);
 useEffect(()=>{if(!shown)return;const timer=window.setTimeout(()=>setShown(null),Math.max(0,shown.deadline-performance.now()));return()=>window.clearTimeout(timer);},[shown]);
 async function change(c:ClassroomCommand){
  if(lock.current||!data)return;lock.current=true;setBusy(true);setShown(null);setMessage("");
  try{const r=await adminClassroom(c);if(!alive.current)return;
   if(r.ok&&r.status==="CLASSROOM_CODE_ISSUED"){const sample=clock.current,deadline=sample?sample.started+r.expiresAt-sample.at:0;if(deadline>performance.now())setShown({code:r.code,sessionId:r.session.id,generation:r.session.codeGeneration,expiresAt:r.expiresAt,deadline});setMessage("Classroom code issued. Display it only to your class.");}
   else if(r.ok)setMessage(r.status==="CLASSROOM_OPEN"?"Classroom opened. Generate its shared code.":"Classroom closed. Existing attendance is retained.");
   else setMessage("Not confirmed: "+r.status+". Refresh status before retrying.");
  }finally{lock.current=false;if(alive.current){setData(null);setBusy(false);setRefresh(n=>n+1);}}
 }
 const present=data?.items.filter(x=>x.checkedInAt!==null).length??0;
 return <section className="space-y-4 rounded-xl border bg-white p-4 sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Classroom check-in</h2><button className={btn} disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Refresh</button></div>
  <p className="text-sm text-slate-600">One code per Robotics class. Attendance updates every 15 seconds. Learning still requires staff authorization.</p>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {!data?<p role="status">Waiting for verified Wix classroom status.</p>:!data.slot?<p>No current Robotics time slot.</p>:<>
   <div className="flex flex-wrap items-center justify-between gap-2"><strong>{time(data.slot.startAt)} – {time(data.slot.endAt)} MYT</strong><span>{present}/{data.items.length} attendance recorded</span></div>
   {!data.session?<button className={btn} disabled={busy} onClick={()=>void change({action:"classroom-open",startAt:data.slot!.startAt})}>Open classroom</button>:<div className="flex flex-wrap gap-2">
    <button className={btn} disabled={busy||data.session.codeGeneration>=20} onClick={()=>{const s=data.session!;if(s.codeGeneration===0||window.confirm("Replace the classroom code? The previous code will stop working."))void change({action:"classroom-issue",sessionId:s.id,expectedGeneration:s.codeGeneration});}}>{data.session.codeGeneration?"Replace code":"Generate code"}</button>
    <button className={btn} disabled={busy} onClick={()=>{if(window.confirm("Close check-in for this classroom? Existing attendance is retained."))void change({action:"classroom-close",sessionId:data.session!.id});}}>Close check-in</button>
   </div>}
   {shown&&data.session?.id===shown.sessionId&&data.session.codeGeneration===shown.generation&&<div className="rounded-xl bg-sky-50 p-5 text-center"><p className="text-sm">Shared classroom code</p><strong className="text-4xl tracking-widest">{shown.code}</strong><p>Valid until {time(shown.expiresAt)} MYT or closed.</p><button className={btn} onClick={()=>setShown(null)}>Hide code</button></div>}
   <div className="divide-y">{data.items.map(x=><div key={x.bookingId} className="flex items-center justify-between gap-2 py-3"><div><p className="font-semibold">{x.name??"Student "+x.studentId.slice(-8)}</p>{x.checkedInAt!==null&&<p className="text-xs text-slate-600">{time(x.checkedInAt)} MYT</p>}</div><span className="text-sm">{x.checkedInAt!==null?x.status==="checked-out"?"Checked out":"Checked in":x.status==="booked"?"Awaiting check-in":x.status.replaceAll("-"," ")}</span></div>)}</div>
   {!data.items.length&&<p className="text-sm">No booked students in this slot.</p>}
  </>}
 </section>;
}
