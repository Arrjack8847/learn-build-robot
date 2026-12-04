import {useCallback,useEffect,useRef,type PointerEvent} from "react";
import {useIntentPreload} from "./use-intent-preload";
import {createSectionPrefetch} from "./section-prefetch.mjs";
export function useSectionPrefetch<T extends string>(loaders:Partial<Record<T,()=>Promise<unknown>>>,authorized:boolean,active:T){
 const network=useIntentPreload();
 const allowed=useRef(false);
 const controller=useRef<ReturnType<typeof createSectionPrefetch<T>>|null>(null);
 useEffect(()=>{
  const c=createSectionPrefetch({loaders,eligible:()=>allowed.current&&navigator.onLine&&document.visibilityState==="visible"});
  controller.current=c;
  const clear=()=>c.clear();const invalidate=()=>{allowed.current=false;c.clear();};document.addEventListener("visibilitychange",clear);window.addEventListener("offline",clear);window.addEventListener("bsr-s2-session-changed",invalidate);
  return()=>{document.removeEventListener("visibilitychange",clear);window.removeEventListener("offline",clear);window.removeEventListener("bsr-s2-session-changed",invalidate);c.dispose();controller.current=null;};
 },[loaders]);
 useEffect(()=>{allowed.current=authorized&&network==="intent";controller.current?.clear();return()=>{allowed.current=false;controller.current?.clear();};},[authorized,network,active]);
 return useCallback((key:T)=>({
  onPointerEnter:(event:PointerEvent<HTMLAnchorElement>)=>{if(key!==active&&event.pointerType!=="touch")controller.current?.enter(key);},
  onPointerLeave:()=>controller.current?.leave(key),
  onFocus:()=>{if(key!==active)controller.current?.enter(key);},
  onBlur:()=>controller.current?.leave(key)
 }),[active]);
}
