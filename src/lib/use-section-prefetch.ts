import {useEffect,useRef,type PointerEvent} from "react";
import {useIntentPreload} from "./use-intent-preload";
import {createSectionPrefetch} from "./section-prefetch.mjs";
export function useSectionPrefetch<T extends string>(loaders:Partial<Record<T,()=>Promise<unknown>>>,authorized:boolean,active:T){
 const network=useIntentPreload();
 const allowed=useRef(false);
 const controller=useRef<ReturnType<typeof createSectionPrefetch<T>>|null>(null);
 useEffect(()=>{
  const c=createSectionPrefetch({loaders,eligible:()=>allowed.current&&document.visibilityState==="visible"});
  controller.current=c;
  const clear=()=>c.clear();document.addEventListener("visibilitychange",clear);
  return()=>{document.removeEventListener("visibilitychange",clear);c.dispose();controller.current=null;};
 },[loaders]);
 useEffect(()=>{allowed.current=authorized&&network==="intent";controller.current?.clear();return()=>{allowed.current=false;controller.current?.clear();};},[authorized,network,active]);
 return (key:T)=>({
  onPointerEnter:(event:PointerEvent<HTMLAnchorElement>)=>{if(key!==active&&event.pointerType!=="touch")controller.current?.enter(key);},
  onPointerLeave:()=>controller.current?.leave(key),
  onFocus:()=>{if(key!==active)controller.current?.enter(key);},
  onBlur:()=>controller.current?.leave(key)
 });
}
