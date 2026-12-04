// Keep animation clocks local to the visible tab; never catch up hidden time.
export function startVisibleFrameLoop({onFrame,onResume=()=>{},documentRef=document,request=requestAnimationFrame,cancel=cancelAnimationFrame}){
 let stopped=false,pending=null,generation=0;
 const visible=()=>documentRef.visibilityState==="visible";
 const schedule=()=>{
  if(stopped||pending!==null||!visible())return;
  const g=generation;
  pending=request(time=>{
   if(stopped||g!==generation)return;
   pending=null;
   if(!visible())return;
   onFrame(time);
   schedule();
  });
 };
 const pause=()=>{generation++;if(pending!==null){cancel(pending);pending=null;}};
 const change=()=>{if(stopped)return;if(!visible()){pause();return;}if(pending===null){onResume();schedule();}};
 documentRef.addEventListener("visibilitychange",change);
 change();
 return ()=>{if(stopped)return;stopped=true;pause();documentRef.removeEventListener("visibilitychange",change);};
}
