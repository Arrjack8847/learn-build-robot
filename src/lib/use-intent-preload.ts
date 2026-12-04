import {useEffect,useState} from "react";
import {allowIntentPreload} from "./intent-preload-policy.mjs";
type Connection=EventTarget & {saveData?:boolean;effectiveType?:string};
export function useIntentPreload():false|"intent"{
 // Match SSR output until hydration has confirmed the browser connection.
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{
  const connection=(navigator as Navigator & {connection?:Connection}).connection;
  const refresh=()=>setEnabled(allowIntentPreload(connection));
  refresh();connection?.addEventListener("change",refresh);
  return()=>connection?.removeEventListener("change",refresh);
 },[]);
 return enabled?"intent":false;
}
