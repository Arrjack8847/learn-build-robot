import {useEffect,useState} from "react";
import {captureNicknameLevelProgress} from "@/lib/student-auth-wix.mjs";
import type {LevelProgress} from "@/lib/level-progression.mjs";
export function useLevelProgress(enabled=true){
 const [value,setValue]=useState<LevelProgress|null>(null),[status,setStatus]=useState("loading"),[reload,setReload]=useState(0);
 useEffect(()=>{if(!enabled)return;let disposed=false,generation=0;
 function read(){const n=++generation;setValue(null);setStatus("loading");const a=captureNicknameLevelProgress({storage:sessionStorage});if(!a){setStatus("STUDENT_AUTH_REQUIRED");return;}void a().then(r=>{if(disposed||n!==generation)return;if(r.ok&&r.progression){setValue(r.progression);setStatus("ready");}else setStatus(r.status);}).catch(()=>{if(!disposed&&n===generation)setStatus("PROGRESSION_UNAVAILABLE");});}
 read();window.addEventListener("bsr-m1-progress-saved",read);window.addEventListener("bsr-s2-session-changed",read);window.addEventListener("focus",read);
 return()=>{disposed=true;generation++;window.removeEventListener("bsr-m1-progress-saved",read);window.removeEventListener("bsr-s2-session-changed",read);window.removeEventListener("focus",read);};
 },[enabled,reload]);
 return {value,status,refresh:()=>setReload(n=>n+1)};
}
