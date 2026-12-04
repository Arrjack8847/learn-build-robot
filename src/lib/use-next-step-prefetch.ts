import {useEffect,useRef} from "react";
import {useIntentPreload} from "./use-intent-preload";
import {createSectionPrefetch} from "./section-prefetch.mjs";
export function useNextStepPrefetch(loaders:Record<string,()=>Promise<unknown>>,next:string|null,ready:boolean){
 const network=useIntentPreload(),allowed=useRef(false);
 const controller=useRef<ReturnType<typeof createSectionPrefetch<string>>|null>(null);
 useEffect(()=>{
  const c=createSectionPrefetch<string>({loaders,delay:1500,eligible:()=>allowed.current&&navigator.onLine&&document.visibilityState==="visible"});
  controller.current=c;
  const clear=()=>c.clear();const invalidate=()=>{allowed.current=false;c.clear();};document.addEventListener("visibilitychange",clear);window.addEventListener("offline",clear);window.addEventListener("bsr-s2-session-changed",invalidate);
  return()=>{document.removeEventListener("visibilitychange",clear);window.removeEventListener("offline",clear);window.removeEventListener("bsr-s2-session-changed",invalidate);c.dispose();controller.current=null;};
 },[loaders]);
 useEffect(()=>{
  allowed.current=ready&&network==="intent";
  const c=controller.current;c?.clear();
  if(next&&allowed.current)c?.enter(next);
  return()=>{allowed.current=false;c?.clear();};
 },[next,ready,network]);
}
