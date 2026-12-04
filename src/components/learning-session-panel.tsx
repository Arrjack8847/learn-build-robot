import {useEffect,useState,useRef} from "react";
import {captureNicknameLearning,type Reply} from "@/lib/student-auth-wix.mjs";
import {learningDeadline,remainingSeconds} from "@/lib/learning-countdown.mjs";
export function LearningSessionPanel(){
 const [status,setStatus]=useState("checking"),[remaining,setRemaining]=useState(0),[busy,setBusy]=useState(false),[rev,setRev]=useState(0);
 const deadline=useRef(0),generation=useRef(0),lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
 function apply(r:Reply|undefined,started:number){
  const now=performance.now(),until=learningDeadline(r,started,now);
  deadline.current=until??0;setRemaining(until===null?0:remainingSeconds(until,now));
  setStatus(until!==null?"LEARNING_RUNNING":r?.status==="LEARNING_RUNNING"?"LEARNING_EXPIRED":r?.status??"STUDENT_AUTH_REQUIRED");
 }
 useEffect(()=>{
  let disposed=false,inFlight=false;
  async function check(){
   if(disposed||inFlight||lock.current||document.visibilityState!=="visible"||!navigator.onLine)return;
   inFlight=true;const g=++generation.current,started=performance.now();
   try{const a=captureNicknameLearning({storage:sessionStorage}),r=await a?.status();if(!disposed&&g===generation.current)apply(r,started);}
   catch{if(!disposed&&g===generation.current){deadline.current=0;setRemaining(0);setStatus("LEARNING_UNAVAILABLE");}}
   finally{inFlight=false;}
  }
  function invalidate(){generation.current++;deadline.current=0;setRemaining(0);setStatus("checking");}
  function visible(){invalidate();if(document.visibilityState==="visible"&&navigator.onLine)setRev(n=>n+1);}
  function offline(){invalidate();setStatus("LEARNING_UNAVAILABLE");}
  function sessionChanged(){invalidate();setStatus("STUDENT_AUTH_REQUIRED");setRev(n=>n+1);}
  void check();
  const poll=window.setInterval(()=>void check(),15000),tick=window.setInterval(()=>{if(deadline.current){const seconds=remainingSeconds(deadline.current,performance.now());setRemaining(seconds);if(seconds===0){deadline.current=0;generation.current++;setStatus("LEARNING_EXPIRED");}}},250);
  document.addEventListener("visibilitychange",visible);window.addEventListener("online",visible);window.addEventListener("offline",offline);window.addEventListener("bsr-s2-session-changed",sessionChanged);
  return()=>{disposed=true;generation.current++;window.clearInterval(poll);window.clearInterval(tick);document.removeEventListener("visibilitychange",visible);window.removeEventListener("online",visible);window.removeEventListener("offline",offline);window.removeEventListener("bsr-s2-session-changed",sessionChanged);};
 },[rev]);
 async function start(){
  if(lock.current||status!=="LEARNING_READY"||!navigator.onLine)return;
  lock.current=true;setBusy(true);const g=++generation.current,started=performance.now();
  try{const a=captureNicknameLearning({storage:sessionStorage}),r=await a?.start();if(alive.current&&g===generation.current){apply(r,started);if(!r?.ok)setRev(n=>n+1);}}
  catch{if(alive.current&&g===generation.current){setStatus("LEARNING_UNAVAILABLE");setRev(n=>n+1);}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const secs=remaining;
 return <section className="rounded-xl border border-sky-200 bg-white p-4 space-y-3"><h2 className="font-bold">Learning session</h2>{status==="LEARNING_RUNNING"&&secs>0?<><p aria-label="Time remaining" role="timer" className="text-3xl font-black tabular-nums">{Math.floor(secs/60)}:{String(secs%60).padStart(2,"0")}</p><p>Time remaining · Wix verified</p><a className="font-bold text-sky-700" href="/student/lab-session">Open Lab Session</a></>:status==="LEARNING_READY"?<><p>Your attendance is confirmed. Refresh to initialize your lab session automatically.</p><button type="button" className="rounded-lg bg-sky-700 px-4 py-3 font-bold text-white" disabled={busy} onClick={()=>void start()}>{busy?"Starting…":"Retry lab access"}</button></>:<p role="status">{status==="CHECKIN_REQUIRED"?"Complete lab check-in first.":status==="LEARNING_NOT_AUTHORIZED"?"Learning access is closed or unavailable. Ask your instructor for help.":status==="checking"?"Checking Wix…":status==="LEARNING_EXPIRED"?"Your learning session has ended. Your saved progress remains available.":status==="LEARNING_UNAVAILABLE"||status==="COMMIT_UNCONFIRMED"?"Session could not be confirmed. Refresh before trying again.":"No active learning session."}</p>}{status==="CHECKIN_REQUIRED"&&<a href="/student/check-in" className="block font-bold text-sky-700">Check in at the Lab</a>}<a href="/student/dashboard?section=progress" className="block text-sm font-bold text-sky-700">View saved learning progress</a><button type="button" className="text-sm font-bold text-sky-700" disabled={busy} onClick={()=>{generation.current++;deadline.current=0;setRemaining(0);setStatus("checking");setRev(n=>n+1);}}>Refresh session</button></section>;
}
