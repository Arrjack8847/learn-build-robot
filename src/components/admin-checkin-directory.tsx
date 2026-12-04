import {useEffect,useState,useRef} from "react";
import {AdminClassroom} from "./admin-classroom";
import {adminAttendance} from "@/lib/admin-attendance.mjs";
import {adminCheckins,checkinIssueState,nextCheckinRefreshMs,type CheckinList,type CheckinRow,type CheckinWrite} from "@/lib/admin-checkins.mjs";
const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const time=(n:number)=>new Intl.DateTimeFormat("en-MY",{timeZone:"Asia/Kuala_Lumpur",timeStyle:"short"}).format(n);
const btn="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40";
export function AdminCheckinDirectory(){
 const [fallbackOpen,setFallbackOpen]=useState(false),[classroomRefresh,setClassroomRefresh]=useState(0);
 return <div className="space-y-4"><AdminClassroom refreshVersion={classroomRefresh}/><details className="rounded-xl border bg-white p-4" onToggle={e=>setFallbackOpen(e.currentTarget.open)}><summary className="cursor-pointer font-semibold">Individual and manual check-in fallback</summary>{fallbackOpen&&<IndividualCheckinDirectory onChanged={()=>setClassroomRefresh(n=>n+1)}/>}</details></div>;
}
function IndividualCheckinDirectory({onChanged}:{onChanged:()=>void}){
 const [day,setDay]=useState(today),[page,setPage]=useState(1),[data,setData]=useState<CheckinList|null>(null),[status,setStatus]=useState("loading"),[rev,setRev]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[issued,setIssued]=useState<{code:string;expiresAt:number;bookingId:string}|null>(null);
 const [remaining,setRemaining]=useState(0);
 const lock=useRef(false),alive=useRef(false),beforeIssue=useRef<CheckinList|null>(null);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{const c=new AbortController();setData(null);setStatus("loading");void adminCheckins({action:"checkins",day,page},fetch,c.signal).then(r=>{if(c.signal.aborted)return;if(r.ok&&r.status==="ADMIN_CHECKINS"){setData(r);setStatus("ready");}else setStatus(r.status);});return()=>c.abort();},[day,page,rev]);
 useEffect(()=>{
  if(!data||busy||status!=="ready")return;
  const refresh=()=>{if(document.visibilityState==="visible"&&!lock.current)setRev(n=>n+1);};
  const timer=window.setTimeout(refresh,nextCheckinRefreshMs(data));
  document.addEventListener("visibilitychange",refresh);
  return()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",refresh);};
 },[data,busy,status]);
 useEffect(()=>{
  if(!issued)return;
  const deadline=performance.now()+Math.min(300000,Math.max(0,issued.expiresAt-Date.now()));
  const tick=()=>{const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));setRemaining(left);if(left===0)setIssued(null);};
  tick();const timer=window.setInterval(tick,250);return()=>window.clearInterval(timer);
 },[issued]);
 useEffect(()=>{
  if(!issued||busy||status==="loading")return;
  if(!data||status!=="ready"){setIssued(null);return;}
  if(data===beforeIssue.current)return;
  const row=data.items.find(b=>b.bookingId===issued.bookingId);
  if(!data.canIssue||!row||row.codeStatus!=="issued"||row.expiresAt!==issued.expiresAt)setIssued(null);
 },[data,issued,busy,status]);
 async function change(b:CheckinRow,action:CheckinWrite["action"]){if(lock.current||busy||status!=="ready"||!data?.canIssue||!data.items.some(x=>x.bookingId===b.bookingId&&x.revision===b.revision))return;if(action==="issue-checkin"&&!checkinIssueState(b,data).enabled)return;if(action==="issue-checkin"&&b.codeStatus==="redeemed"&&!window.confirm("Switch device? This will revoke the old device’s learning access. The student must redeem the new code and staff must authorize learning again. The original timer will not reset. Device switching is unavailable after an extension."))return;lock.current=true;beforeIssue.current=data;setBusy(true);setIssued(null);setMessage("");try{const r=await adminCheckins({action,bookingId:b.bookingId,revision:b.revision});if(!alive.current)return;if(r.ok&&r.status==="ISSUED"){if(r.expiresAt>Date.now()){setRemaining(Math.min(300,Math.ceil((r.expiresAt-Date.now())/1000)));setIssued({code:r.code,expiresAt:r.expiresAt,bookingId:b.bookingId});}setMessage("Code issued. Show it only to the booked student.");}else setMessage(r.ok&&r.status==="CHECKIN_REVOKED"?"Code revoked.":"Not confirmed: "+r.status+". Refresh before trying again.");}finally{lock.current=false;if(alive.current){setBusy(false);setRev(n=>n+1);onChanged();}}}
 async function manualCheckin(b:CheckinRow){
  if(lock.current||busy||status!=="ready"||!data?.canIssue||!data.items.some(x=>x.bookingId===b.bookingId&&x.revision===b.revision&&x.status==="booked")||!checkinIssueState(b,data).enabled)return;
  if(!window.confirm("Confirm this student is physically present? Manual check-in revokes any previous code. The student must claim access and staff must separately authorize learning."))return;
  lock.current=true;setBusy(true);setIssued(null);setMessage("");
  try{
   const r=await adminAttendance({action:"mark-attendance",bookingId:b.bookingId,revision:b.revision,requestId:crypto.randomUUID(),reason:"Staff confirmed physical presence (manual check-in)"});
   if(!alive.current)return;
   if(r.ok&&r.status==="ATTENDANCE_RECORDED")setMessage("Attendance confirmed in Wix. Ask the student to claim their manual check-in access. Learning authorization is separate.");
   else setMessage("Manual check-in not confirmed: "+r.status+". Review the refreshed booking before retrying.");
  }catch{if(alive.current)setMessage("Manual check-in could not be confirmed. Review the refreshed booking before retrying.");}
  finally{lock.current=false;if(alive.current){setStatus("loading");setBusy(false);setRev(n=>n+1);onChanged();}}
 }
 return <section className="space-y-4 p-4"><h2 className="font-bold">Robotics check-in</h2><p className="text-sm">Generate a six-digit code or confirm physical attendance manually. Codes expire within five minutes or at the end of the booking. Learning authorization remains separate.</p><div className="flex flex-wrap gap-2"><label className="grid text-sm">Date<input type="date" className={btn} value={day} disabled={busy} onChange={e=>{if(e.target.value){setIssued(null);setDay(e.target.value);setPage(1);}}}/></label><button className={btn} disabled={busy} onClick={()=>{setIssued(null);setRev(n=>n+1);}}>Refresh</button></div>
 {issued&&<div className="rounded-lg border border-sky-200 bg-sky-50 p-4"><p className="text-xs break-all">Booking {issued.bookingId}</p><strong className="text-3xl tracking-widest">{issued.code}</strong><p>Expires {time(issued.expiresAt)} MYT · {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")} remaining</p><button className={btn} onClick={()=>setIssued(null)}>Hide code</button></div>}{message&&<p role="status">{message}</p>}
 {status==="loading"?<p role="status">Checking Wix…</p>:!data?<p role="alert">Check-in service unavailable.</p>:<><p className="text-sm">{data.total} records · {data.canIssue?"Authorized issuer":"Read-only"}</p>{data.items.map(b=>{const eligibility=checkinIssueState(b,data);return <article className="space-y-2 border-b py-3 text-sm" key={b.bookingId}><strong>{time(b.startAt)} – {time(b.endAt)}</strong><span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">{b.status==="attended"?"Attendance confirmed":b.status==="booked"?"Awaiting check-in":b.status.replaceAll("-"," ")}</span><p className="break-all text-xs">Student {b.studentId}</p><p>Code: {b.codeStatus??"Not issued"}</p><div className="flex flex-wrap gap-2"><button className={btn} disabled={busy||!eligibility.enabled} onClick={()=>void change(b,"issue-checkin")}>{b.codeStatus==="redeemed"?"Switch device":b.codeStatus?"Replace code":"Generate code"}</button>{b.status==="booked"&&<button className="rounded-lg border border-sky-700 bg-sky-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40" disabled={busy||!eligibility.enabled} onClick={()=>void manualCheckin(b)}>Manual check-in</button>}</div><p className="text-xs text-slate-600">{eligibility.reason}</p> {data.canIssue&&b.codeStatus&&<button className={btn} disabled={busy} onClick={()=>void change(b,"revoke-checkin")}>Revoke</button>}</article>})}<div className="flex justify-between"><button className={btn} disabled={busy||page===1} onClick={()=>{setIssued(null);setPage(n=>n-1);}}>Previous</button><span>Page {page}</span><button className={btn} disabled={busy||page*10>=data.total} onClick={()=>{setIssued(null);setPage(n=>n+1);}}>Next</button></div></>}
 <p className="text-xs text-slate-500">Private QA only. Manual attendance does not start the learning timer. A device switch revokes the previous access grant and requires fresh staff authorization. The existing session deadline is preserved. Switching after an extension is not supported.</p></section>;
}
