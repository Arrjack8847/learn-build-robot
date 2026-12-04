import {useEffect,useRef,useState} from "react";
import {adminClassroom,type ClassroomStatus,type ClassroomCommand} from "@/lib/admin-classroom.mjs";
import {adminLearning} from "@/lib/admin-learning.mjs";
const time=(n:number)=>new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",timeStyle:"short"}).format(n);
const btn="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40";
export function AdminClassroom({refreshVersion=0}:{refreshVersion?:number}){
 const [data,setData]=useState<ClassroomStatus|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[refresh,setRefresh]=useState(0),[shown,setShown]=useState<{code:string;sessionId:string;generation:number;expiresAt:number;deadline:number}|null>(null);
 const [capacityDraft,setCapacityDraft]=useState<{value:string;startAt:number;expectedRevision:string|null;expectedLimit:number}|null>(null);
 const lock=useRef(false),alive=useRef(false),clock=useRef<{at:number;started:number}|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  if(busy)return;const controller=new AbortController();
  let inFlight=false,timer:number|undefined,delay=15000;
  function schedule(){window.clearTimeout(timer);if(!controller.signal.aborted&&document.visibilityState==="visible"&&navigator.onLine)timer=window.setTimeout(()=>void read(),delay);}
  async function read(){
   if(inFlight||lock.current||controller.signal.aborted||document.visibilityState!=="visible"||!navigator.onLine)return;
   window.clearTimeout(timer);inFlight=true;const started=performance.now();
   try{const r=await adminClassroom({action:"classroom-status"},fetch,controller.signal);
    if(controller.signal.aborted||lock.current||!navigator.onLine)return;
    if(r.ok&&r.status==="ADMIN_CLASSROOM"){delay=r.slot?15000:45000;clock.current={at:r.observedAt,started};setData(r);setShown(old=>old&&r.session?.id===old.sessionId&&r.session.codeGeneration===old.generation&&r.observedAt<old.expiresAt?old:null);}
    else{delay=Math.min(60000,Math.max(15000,delay*2));setData(null);setShown(null);setMessage("Classroom status unavailable: "+r.status);}
   }finally{inFlight=false;schedule();}
  }
  const resume=()=>{window.clearTimeout(timer);if(document.visibilityState==="visible"&&navigator.onLine)void read();};
  const offline=()=>{window.clearTimeout(timer);setData(null);setShown(null);setMessage("Connection lost. Reconnect to verify classroom status.");};
  void read();document.addEventListener("visibilitychange",resume);window.addEventListener("online",resume);window.addEventListener("offline",offline);
  return()=>{controller.abort();window.clearTimeout(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("online",resume);window.removeEventListener("offline",offline);};
 },[busy,refresh,refreshVersion]);
 useEffect(()=>{if(!shown)return;const timer=window.setTimeout(()=>setShown(null),Math.max(0,shown.deadline-performance.now()));return()=>window.clearTimeout(timer);},[shown]);
 async function change(c:ClassroomCommand){
  if(lock.current||!data)return;lock.current=true;setBusy(true);setShown(null);setMessage("");
  try{const r=await adminClassroom(c);if(!alive.current)return;
   if(r.ok&&(r.status==="CLASSROOM_CODE_ISSUED"||r.status==="CLASSROOM_OPEN")&&typeof r.code==="string"&&typeof r.expiresAt==="number"){const sample=clock.current,deadline=sample?sample.started+r.expiresAt-sample.at:0;if(deadline>performance.now())setShown({code:r.code,sessionId:r.session.id,generation:r.session.codeGeneration,expiresAt:r.expiresAt,deadline});setMessage("Classroom code ready. Display it only to your class.");}
   else if(r.ok)setMessage(r.status==="CLASSROOM_OPEN"?"Classroom opened, but this existing code cannot be displayed. Use Generate or Replace code if needed.":"Classroom closed. Existing attendance is retained.");
   else setMessage("Not confirmed: "+r.status+". Refresh status before retrying.");
  }finally{lock.current=false;if(alive.current){setData(null);setBusy(false);setRefresh(n=>n+1);}}
 }
 async function saveCapacity(){
  if(lock.current||!data?.slot||!data.capacity||data.capacityRevision===undefined||!capacityDraft)return;
  const d=capacityDraft,n=Number(d.value);
  if(d.startAt!==data.slot.startAt||d.expectedRevision!==data.capacityRevision||d.expectedLimit!==data.capacity.limit){setMessage("Capacity changed. Reopen the editor using the latest snapshot.");setCapacityDraft(null);return;}
  if(!/^\d+$/.test(d.value)||!Number.isSafeInteger(n)||n<0||n>1000)return;
  if(n<data.capacity.occupied&&!window.confirm("Existing reservations will remain valid. Block new admissions until space becomes available?"))return;
  lock.current=true;setBusy(true);setMessage("");
  try{
   const r=await adminClassroom({action:"classroom-capacity",startAt:d.startAt,limit:n,expectedRevision:d.expectedRevision,expectedLimit:d.expectedLimit});
   if(!alive.current)return;
   if(r.ok&&r.status==="CLASSROOM_CAPACITY_SAVED"){setMessage("Capacity saved for this session only. Existing reservations and the check-in code are unchanged.");setCapacityDraft(null);}
   else{setMessage("Capacity not confirmed: "+r.status+". Refresh and check the latest value before retrying.");setCapacityDraft(null);}
  }finally{lock.current=false;if(alive.current){setData(null);setBusy(false);setRefresh(n=>n+1);}}
 }
 async function authorize(item:ClassroomStatus["items"][number]){
  if(lock.current||!data?.slot||item.status!=="attended"||item.checkedInAt===null)return;
  const day=new Date(data.slot.startAt+28800000).toISOString().slice(0,10);
  lock.current=true;setBusy(true);setMessage("");
  try{
   // Read the authoritative learning revision only on demand. Never infer a
   // revision from the roster or submit an authorization after a failed read.
   for(let page=1;page<=100;page++){
    const r=await adminLearning({action:"learning-sessions",day,page});
    if(!alive.current)return;
    if(!r.ok||r.status!=="ADMIN_LEARNING"){setMessage("Learning status unavailable. Refresh before trying again.");return;}
    if(!r.canManage){setMessage("Staff learning authorization permission is required.");return;}
    const b=r.items.find(b=>b.bookingId===item.bookingId&&b.studentId===item.studentId);
    if(b){
     if(!b.canAuthorize){setMessage(b.status==="authorized"||b.status==="running"?"Learning is already authorized for this student.":"Learning cannot be authorized. Check the student's current attendance and pass.");return;}
     const result=await adminLearning({action:"authorize-learning",bookingId:b.bookingId,revision:b.revision});
     if(alive.current)setMessage(result.ok&&result.status==="LEARNING_AUTHORIZED"?"Learning authorized. The student may open the learning area.":"Learning authorization not confirmed: "+result.status+". Refresh before retrying.");
     return;
    }
    if(page*10>=r.total)break;
   }
   setMessage("Student learning record not found. Refresh the classroom roster.");
  }catch{if(alive.current)setMessage("Learning authorization could not be confirmed. Refresh before retrying.");}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(n=>n+1);}}
 }
 const present=data?.items.filter(x=>x.checkedInAt!==null).length??0;
 const capacity=data?.capacity;
 return <section className="space-y-4 rounded-xl border bg-white p-4 sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Classroom check-in</h2><button className={btn} disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Refresh</button></div>
  <p className="text-sm text-slate-600">One code per Robotics class. Attendance updates every 15 seconds during a class. Verified check-in can start learning automatically when the student requests access; use learning controls for staff intervention.</p>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {data?.lastClosure&&<div className="space-y-2 rounded-lg border bg-slate-50 p-3"><p className="font-bold">Latest closed check-in</p><p className="text-sm text-slate-600">{new Date(data.lastClosure.startAt).toLocaleDateString("en-MY",{timeZone:"Asia/Kuala_Lumpur"})} · {time(data.lastClosure.startAt)} – {time(data.lastClosure.endAt)} MYT · {data.lastClosure.reason==="expired"?"Automatically expired":"Closed by staff"} at {time(data.lastClosure.closedAt)}</p><div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3"><span>Attendance: <strong>{data.lastClosure.recorded}</strong></span><span>Unconfirmed: <strong>{data.lastClosure.unconfirmed}</strong></span><span>Released: <strong>{data.lastClosure.released}</strong></span><span>No-shows: <strong>{data.lastClosure.noShows}</strong></span><span>Excused: <strong>{data.lastClosure.excused}</strong></span></div><p className="text-xs text-slate-600">Latest recorded totals. Closing check-in does not end approved learning early or apply penalties.</p></div>}
  {!data?<p role="status">Waiting for verified Wix classroom status.</p>:!data.slot?<p>No current Robotics time slot.</p>:<>
   <div className="flex flex-wrap items-center justify-between gap-2"><strong>{time(data.slot.startAt)} – {time(data.slot.endAt)} MYT</strong><span>{present} attendance recorded</span></div>
   {capacity?<><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[["In class",capacity.present],["Reserved",capacity.reserved],["Available seats",capacity.available],["Released",capacity.released]].map(([label,value])=><div key={label} className="rounded-lg border bg-slate-50 p-3"><p className="text-xs text-slate-600">{label}</p><p className="text-xl font-bold tabular-nums">{value}</p></div>)}</div><div className="space-y-1"><p className="text-sm font-semibold">{capacity.occupied} / {capacity.limit} seats allocated</p><div role="progressbar" aria-label="Allocated classroom seats" aria-valuenow={Math.min(capacity.occupied,Math.max(1,capacity.limit))} aria-valuemin={0} aria-valuemax={Math.max(1,capacity.limit)} className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-sky-700" style={{width:(capacity.limit===0?0:Math.min(100,100*capacity.occupied/capacity.limit))+"%"}}/></div><p className="text-xs text-slate-600">Updated {time(data.observedAt)} MYT. {capacity.graceEndsAt!==null?(data.observedAt<capacity.graceEndsAt?"Reservations protected until "+time(capacity.graceEndsAt)+" MYT.":"Eligible unclaimed seats may be released when needed."):"Open class to begin the reservation grace period."}</p></div></>:<p className="text-xs text-slate-600">Capacity details not available from this Wix version.</p>}
   {capacity&&data.capacityRevision!==undefined&&<div className="space-y-2 rounded-lg border border-slate-200 p-3">
    {capacity.occupied>capacity.limit&&<p role="status" className="text-sm font-semibold text-amber-800">{capacity.occupied-capacity.limit} allocated above the new limit. Existing reservations remain valid; no new seats are available.</p>}
    {!capacityDraft?<button className={btn} disabled={busy} onClick={()=>setCapacityDraft({value:String(capacity.limit),startAt:data.slot!.startAt,expectedRevision:data.capacityRevision!,expectedLimit:capacity.limit})}>Edit this session capacity</button>:<form className="space-y-2" onSubmit={e=>{e.preventDefault();void saveCapacity();}}>
     <label className="block text-sm font-semibold">Capacity for this class only<input type="number" min={0} max={1000} step={1} required className="ml-2 w-28 rounded border p-2" value={capacityDraft.value} onChange={e=>setCapacityDraft({...capacityDraft,value:e.target.value})} disabled={busy}/></label>
     <p className="text-xs text-slate-600">0–1,000. The recurring weekly schedule and existing code will not change.</p>
     {/^\d+$/.test(capacityDraft.value)&&Number(capacityDraft.value)<capacity.occupied&&<p className="text-xs text-amber-800">Existing students keep their seats. New admissions will be blocked.</p>}
     <div className="flex flex-wrap gap-2"><button className={btn} disabled={busy||!/^\d+$/.test(capacityDraft.value)||Number(capacityDraft.value)>1000||capacityDraft.startAt!==data.slot.startAt||capacityDraft.expectedRevision!==data.capacityRevision||capacityDraft.expectedLimit!==capacity.limit}>Save session capacity</button><button type="button" className={btn} disabled={busy} onClick={()=>setCapacityDraft(null)}>Cancel</button></div>
    </form>}
   </div>}
   {!data.session?<button className={btn} disabled={busy} onClick={()=>void change({action:"classroom-open",startAt:data.slot!.startAt})}>{data.lastClosure?.startAt===data.slot.startAt?"Reopen check-in & generate new code":"Open classroom & generate code"}</button>:<div className="flex flex-wrap gap-2">
    {!shown&&<button className={btn} disabled={busy} onClick={()=>void change({action:"classroom-open",startAt:data.slot!.startAt})}>Show session code</button>}
    <button className={btn} disabled={busy||data.session.codeGeneration>=20} onClick={()=>{const s=data.session!;if(s.codeGeneration===0||window.confirm("Replace the classroom code? The previous code will stop working."))void change({action:"classroom-issue",sessionId:s.id,expectedGeneration:s.codeGeneration});}}>{data.session.codeGeneration?"Replace code":"Generate code"}</button>
    <button className={btn} disabled={busy} onClick={()=>{if(window.confirm("Close check-in for this classroom? Existing attendance is retained."))void change({action:"classroom-close",sessionId:data.session!.id});}}>Close check-in</button>
   </div>}
   {shown&&data.session?.id===shown.sessionId&&data.session.codeGeneration===shown.generation&&<div className="rounded-xl bg-sky-50 p-5 text-center"><p className="text-sm">Shared classroom code</p><strong className="text-4xl tracking-widest">{shown.code}</strong><p>Valid until {time(shown.expiresAt)} MYT or closed.</p><button className={btn} onClick={()=>setShown(null)}>Hide code</button></div>}
   <div className="divide-y">{data.items.map(x=><div key={x.bookingId} className="flex items-center justify-between gap-2 py-3"><div><p className="font-semibold">{x.name??"Student "+x.studentId.slice(-8)}</p>{x.checkedInAt!==null&&<p className="text-xs text-slate-600">{time(x.checkedInAt)} MYT</p>}</div><div className="flex flex-wrap items-center justify-end gap-2"><span className="text-sm">{x.checkedInAt!==null?x.status==="checked-out"?"Checked out":"Checked in":x.status==="booked"?"Awaiting check-in":x.status==="reservation-released"?"Reservation released":x.status.replaceAll("-"," ")}</span>{x.status==="attended"&&x.checkedInAt!==null&&<button type="button" className={btn} disabled={busy} onClick={()=>void authorize(x)}>Learning authorization fallback</button>}</div></div>)}</div>
   {!data.items.length&&<p className="text-sm">No students registered in this slot. You can still open the classroom and display its code.</p>}
   <a href="/staff/admin?section=progress" className="block text-sm font-bold text-sky-700">View learning sessions and manage access</a>
  </>}
 </section>;
}
