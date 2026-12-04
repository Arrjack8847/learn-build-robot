import {useEffect,useRef,useState,type ReactNode} from "react";

// Mount secondary panels only when they become visible or the user requests
// them. Keep the mounted panel intact until navigation/session teardown.
export function DeferredDashboardPanel({label,children}:{label:string;children:ReactNode}){
 const [started,setStarted]=useState(false);
 const placeholder=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  if(started||!placeholder.current||typeof IntersectionObserver==="undefined")return;
  let active=true;
  const observer=new IntersectionObserver(entries=>{
   if(active&&entries.some(entry=>entry.isIntersecting)){observer.disconnect();setStarted(true);}
  },{rootMargin:"0px",threshold:0});
  observer.observe(placeholder.current);
  return()=>{active=false;observer.disconnect();};
 },[started]);
 if(started)return <>{children}</>;
 return <section ref={placeholder} className="min-h-36 rounded-xl border border-sky-100 bg-white p-4" aria-label={label}>
  <h2 className="text-lg font-black">{label}</h2>
  <p className="mt-2 text-sm text-slate-600">Loads when visible.</p>
  <button type="button" className="mt-3 rounded-lg border border-sky-200 px-3 py-2 text-sm font-bold text-sky-700" onClick={()=>setStarted(true)}>Load {label.toLowerCase()}</button>
 </section>;
}
