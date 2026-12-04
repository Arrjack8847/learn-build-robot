// PF13.5: stop background polling timers entirely. Existing visibility
// listeners own immediate refresh; this helper only schedules periodic work.
export function startVisiblePolling({poll,interval,documentRef=document,schedule=setInterval,cancel=clearInterval}){
 let timer=null,stopped=false,generation=0;
 function pause(){generation++;if(timer!==null){cancel(timer);timer=null;}}
 function change(){
  if(stopped)return;
  if(documentRef.visibilityState!=="visible"){pause();return;}
  if(timer!==null)return;
  const g=generation;
  timer=schedule(()=>{if(!stopped&&g===generation&&documentRef.visibilityState==="visible")poll();},interval);
 }
 documentRef.addEventListener("visibilitychange",change);
 change();
 return ()=>{if(stopped)return;stopped=true;pause();documentRef.removeEventListener("visibilitychange",change);};
}
