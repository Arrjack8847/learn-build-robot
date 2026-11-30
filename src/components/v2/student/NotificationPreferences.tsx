import {useEffect,useRef,useState} from "react";
import {accountError} from "./account-ui.mjs";
import type {PreferenceView} from "./notification-client.mjs";
export type PreferenceActions={
 read:(signal:AbortSignal)=>Promise<PreferenceView>;
 update:(view:PreferenceView,kind:string,enabled:boolean,signal:AbortSignal)=>Promise<PreferenceView>;
};
const button="min-h-11 rounded-xl border border-sky-200 px-3 py-2 font-bold text-sky-800 disabled:opacity-40";
export function NotificationPreferences({actions,writesBlocked}:{actions:PreferenceActions;writesBlocked:boolean}){
 const [view,setView]=useState<PreferenceView|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[uncertain,setUncertain]=useState(false);
 const running=useRef(false),request=useRef<AbortController|null>(null),uncertainRef=useRef(false);
 useEffect(()=>()=>{request.current?.abort();},[]);
 async function run(change?:{kind:string;enabled:boolean}){
  if(running.current||change&&(!view||writesBlocked||uncertainRef.current))return;
  running.current=true;setBusy(true);setMessage("");const before=view;
  const c=new AbortController();request.current=c;
  // Never present an unconfirmed write optimistically or retain stale controls.
  setView(null);
  try{
   const next=change&&before?await actions.update(before,change.kind,change.enabled,c.signal):await actions.read(c.signal);
   if(c.signal.aborted)return;
   setView(next);
   if(change){setMessage("Current notification preference confirmed.");}
   else if(uncertainRef.current){setMessage("Current preferences refreshed. The previous request outcome is not independently confirmed.");}
   uncertainRef.current=false;setUncertain(false);
  }catch(e){
   if(c.signal.aborted)return;
   const code=e instanceof Error?e.message:undefined;
   if(change){uncertainRef.current=true;setUncertain(true);}
   setMessage(accountError(code));
  }finally{if(request.current===c){running.current=false;request.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 return <section className="mt-4 space-y-3 border-t border-sky-100 pt-4">
 <h2 className="font-black">Notification preferences</h2>
 <p className="text-sm text-slate-600">Only optional categories approved by the centre appear here. Required account notices and existing notice read states are separate.</p>
 {view?.source==="fixture"&&<p role="status" className="text-xs text-amber-900">Fictional QA preferences only; no actual delivery.</p>}
 {view?view.preferences.length?<ul className="space-y-2">{view.preferences.map(p=><li key={p.kind} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-100 p-3"><div className="min-w-0"><p className="break-words font-bold">{p.kind.replace(/[-_]/g," ")}</p><p className="text-sm">{p.enabled?"Enabled":"Disabled"}</p></div><button type="button" aria-label={p.kind+" notifications"} aria-pressed={p.enabled} disabled={busy||writesBlocked||uncertain} className={button} onClick={()=>void run({kind:p.kind,enabled:!p.enabled})}>{p.enabled?"Turn off":"Turn on"}</button></li>)}</ul>:<p className="text-sm">No optional notification categories are currently approved.</p>:!busy&&<p role="status" className="text-sm">Load the current account settings to view approved choices.</p>}
 {busy&&<p role="status">Checking notification preferences…</p>}
 {uncertain&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-sm">Do not repeat the change. Refresh the current preferences first.</p>}
 {message&&<p role="status" className="break-words text-sm">{message}</p>}
 <button type="button" className={button} disabled={busy} onClick={()=>void run()}>{uncertain?"Check current preferences":view?"Refresh preferences":"Load preferences"}</button>
 </section>;
}
