import {useEffect,useRef,useState} from "react";
import {courseSnapshotActive,openAuthorizedCourseDocument,type AssignedCourseView,type CourseSnapshot} from "../../../../scripts/j12345/v2-assigned-course.mjs";

type Props={view:AssignedCourseView;snapshot:CourseSnapshot;requestDocument:(documentId:string,signal:AbortSignal)=>Promise<string>;onBack:()=>void};
// Mount only after canonical student admission and a fresh course-access response.
// The renderer receives metadata, not the Wix URLs or the source quiz bank.
export function ProtectedCourseReferences({view,snapshot,requestDocument,onBack}:Props){
 const [tick,setTick]=useState(0),[opening,setOpening]=useState(false),[message,setMessage]=useState("");
 const pending=useRef<AbortController|null>(null);
 const key=JSON.stringify([view.level,view.kind,view.contentVersion,view.projectId,view.mode,view.activities,view.documents,snapshot.serverNow,snapshot.validUntil,snapshot.receivedAtMonotonic]);
 const currentKey=useRef(key);currentKey.current=key;
 const active=()=>courseSnapshotActive(snapshot,performance.now());
 useEffect(()=>{setOpening(false);setMessage("");return()=>{pending.current?.abort();pending.current=null;};},[key]);
 useEffect(()=>{const timer=window.setInterval(()=>{setTick(t=>t+1);if(!active())pending.current?.abort();},250);return()=>window.clearInterval(timer);},[snapshot.serverNow,snapshot.validUntil,snapshot.receivedAtMonotonic]);
 async function open(id:string){
  if(pending.current||!active())return;
  const c=new AbortController();pending.current=c;setOpening(true);setMessage("");
  const success=await openAuthorizedCourseDocument({view,documentId:id,signal:c.signal,isCurrent:()=>pending.current===c&&currentKey.current===key&&active(),requestDocument,openWindow:()=>{
   const tab=window.open("about:blank","_blank");if(!tab)return null;
   try{tab.opener=null;const meta=tab.document.createElement("meta");meta.name="referrer";meta.content="no-referrer";tab.document.head.append(meta);}
   catch{tab.close();return null;}
   return {navigate:url=>{if(tab.closed)throw Error("REFERENCE_UNAVAILABLE");tab.location.replace(url);},close:()=>tab.close()};
  }});
  if(pending.current===c){pending.current=null;setOpening(false);if(!success&&!c.signal.aborted)setMessage("Reference access could not be confirmed. Refresh your learning session or allow the reference tab and retry.");}
 }
 const button="min-h-11 rounded-xl border border-sky-200 px-4 py-3 text-left font-bold text-sky-900 disabled:opacity-40";
 if(!active()||!["activity","project"].includes(view.kind)||!view.projectId)return <section className="mx-auto max-w-2xl space-y-3 p-4"><p role="status">Protected course access is unavailable.</p><button type="button" className={button} onClick={onBack}>Back to learning</button></section>;
 return <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6" data-course-tick={tick}>
 <button type="button" className={button} onClick={onBack}>Back to learning</button>
 <h1 className="text-2xl font-black">Level {view.level} · {view.mode==="learning"?"Learning":view.mode==="building"?"Building":"Project references"}</h1>
 <p className="break-words text-sm">Assigned project: {view.projectId}</p>
 <p>Use the registered project reference. Opening a document does not complete the activity; completion is recorded only by authorized centre evidence.</p>
 {view.documents.length?<ul className="grid gap-2 sm:grid-cols-2">{view.documents.map(d=><li key={d.id} className="min-w-0"><button type="button" disabled={opening} className={button+" w-full break-words"} onClick={()=>void open(d.id)}>{d.label}</button></li>)}</ul>:<p role="status">No registered document is available for this assigned project. Ask the centre for guidance.</p>}
 {opening&&<p role="status">Checking current document authorization…</p>}
 {message&&<p role="alert">{message}</p>}
 <p className="text-xs text-slate-600">The original Wix reference opens in a separate tab. Its external URL may remain shareable after authorization.</p>
 </main>;
}
