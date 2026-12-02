import {useEffect,useRef,useState} from "react";
import type {AcademicHistory,AcademicResume} from "./academic-ui.mjs";
import type {QuizReview} from "./academic-client.mjs";
import {accountError} from "./account-ui.mjs";
import type {AcademicOperation} from "./academic-mutation.mjs";
export type AcademicCommandBinding={command:(operation:AcademicOperation,input:unknown,expectedVersion:string,signal:AbortSignal)=>Promise<void>};
export type AcademicBindings={
 // Enable only with same-ledger canonical commands/status receipt lookup.
 receiptsEnabled?:boolean;
 // The student client now reads the four canonical endpoints itself.
 // Master retains renderer admission, same-origin transport and route mounting.
 readHistory?:(signal:AbortSignal)=>Promise<unknown>;
 readResume?:(level:number,signal:AbortSignal)=>Promise<unknown>;
 // Learning/Building reference renderer is composed in ConnectedStudent.
 // Master must independently admit the existing quiz/final-build renderer.
 openProtectedPath?:(path:string,signal:AbortSignal,requestDocument:(documentId:string,signal:AbortSignal)=>Promise<string>,mutation:AcademicCommandBinding)=>Promise<void>;
 // Master verifies the registered Wix locator against the active attempt.
 openWixReference?:(input:{attemptId:string;url:string;page:number},signal:AbortSignal)=>Promise<void>;
};
export type AcademicActions={
 history:(signal:AbortSignal)=>Promise<AcademicHistory>;
 quizReview:(attemptId:string,signal:AbortSignal)=>Promise<QuizReview>;
 resume:(level:number,signal:AbortSignal)=>Promise<AcademicResume>;
 open:(level:number,path:string,signal:AbortSignal)=>Promise<void>;
 reference?:(level:number,attemptId:string,signal:AbortSignal)=>Promise<void>;
};
type Level={level:number;title:string;status:string};
const btn="min-h-11 rounded-xl border border-sky-200 px-3 py-2 font-bold text-sky-800 disabled:opacity-40";
export function AcademicWorkspace({levels,currentLevel,active,actions}:{levels:Level[];currentLevel:number;active:boolean;actions:AcademicActions}){
 const [selected,setSelected]=useState(currentLevel),[resume,setResume]=useState<AcademicResume|null>(null),[history,setHistory]=useState<AcademicHistory|null>(null),[review,setReview]=useState<QuizReview|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const request=useRef<AbortController|null>(null),serial=useRef(0),running=useRef(false);
 useEffect(()=>()=>{serial.current++;request.current?.abort();},[]);
 useEffect(()=>{if(!active){serial.current++;request.current?.abort();setResume(null);running.current=false;setBusy(false);}},[active]);
 const validLevel=levels.some(l=>l.level===selected&&l.level<=currentLevel&&l.status!=="locked");
 async function run(fn:(signal:AbortSignal)=>Promise<void>){
  if(running.current)return;running.current=true;
  const n=++serial.current;request.current?.abort();const c=new AbortController();request.current=c;setBusy(true);setMessage("");
  try{await fn(c.signal);}catch(e){if(n===serial.current&&!c.signal.aborted)setMessage(accountError(e instanceof Error?e.message:undefined));}finally{if(n===serial.current){running.current=false;if(!c.signal.aborted)setBusy(false);}}
 }
 function load(level:number){if(running.current)return;setSelected(level);setResume(null);void run(async signal=>{const r=await actions.resume(level,signal);if(!signal.aborted)setResume(r);});}
 const nav=active&&validLevel&&resume?.level===selected?resume:null;
 return <section className="min-w-0 space-y-4 rounded-3xl border border-sky-100 bg-white p-4 shadow-sm sm:p-5">
 <h2 className="text-xl font-black">Learning and activity access</h2>
 <p className="text-sm">Choose an unlocked level to view its current server-authorized activities.</p>
 {!active&&<p role="status" className="text-sm">A current centre-authorized learning session is required to open activities. Your recorded progress is still available.</p>}
 <div className="flex flex-wrap gap-2">{levels.map(l=><button type="button" key={l.level} className={btn} aria-pressed={selected===l.level} disabled={!active||busy||l.status==="locked"||l.level>currentLevel} onClick={()=>load(l.level)}>Level {l.level}</button>)}</div>
 {active&&!nav&&!busy&&<p role="status" className="text-sm">Select a level to load its available activities.</p>}
 {nav&&<div className="space-y-3">
 <p className="font-bold">Level {nav.level} activities</p>
 {nav.continuePath&&<button type="button" disabled={busy} className={btn+" w-full bg-sky-50"} onClick={()=>void run(signal=>actions.open(nav.level,nav.continuePath!,signal))}>Continue learning</button>}
 <ul className="grid gap-2 sm:grid-cols-2">{nav.activities.map(a=><li key={a.activityId} className="min-w-0 rounded-xl border border-sky-100 p-3"><p className="font-bold capitalize">{a.mode}</p><p className="break-words text-sm">{a.activityId}</p><p className="text-xs">{a.completed?"Completed":"Progress position "+a.position}</p><button type="button" disabled={busy||!a.path} className={btn+" mt-2 w-full"} onClick={()=>a.path&&void run(signal=>actions.open(nav.level,a.path!,signal))}>Open {a.mode}</button></li>)}</ul>
 {nav.finalBuildPath?<button type="button" disabled={busy} className={btn} onClick={()=>void run(signal=>actions.open(nav.level,nav.finalBuildPath!,signal))}>Open Final Build</button>:<p className="text-sm">Final Build is available only when the server confirms all prerequisites.</p>}
 {nav.references.map(r=><button type="button" key={r.attemptId} className={btn+" block"} disabled={busy||!actions.reference} onClick={()=>actions.reference&&void run(signal=>actions.reference!(nav.level,r.attemptId,signal))}>Open registered Wix reference (page {r.page})</button>)}
 <p className="text-xs text-slate-600">Reference documents use existing approved Wix URLs only. The application checks access before disclosure; the external Wix URL can be shared or opened independently afterward. Opening a document does not complete an activity.</p>
 </div>}
 <div className="border-t border-sky-100 pt-4"><h3 className="font-black">My progress history</h3><button type="button" disabled={busy} className={btn+" mt-2"} onClick={()=>{setHistory(null);setReview(null);void run(async signal=>{const h=await actions.history(signal);if(!signal.aborted)setHistory(h);});}}>Load recorded progress</button>
 {history&&<div className="mt-3 space-y-3"><p>Current level: {history.currentLevel}</p><h4 className="font-bold">Activity progress</h4>{history.progress.length?<ul className="space-y-1">{history.progress.map((p,i)=><li key={p.level+":"+p.activityId+":"+i} className="break-words text-sm">Level {p.level} · {p.mode} · {p.completed?"Complete":"Position "+p.position}</li>)}</ul>:<p className="text-sm">No recorded activity progress.</p>}
 <h4 className="font-bold">Quiz results</h4>{history.quizHistory.length?<ul className="space-y-1">{history.quizHistory.map(q=><li key={q.attemptId} className="rounded-xl border border-sky-100 p-3 text-sm"><p>Level {q.level} · {q.score}/5 · {q.passed?"Pass":"Not passed"}</p><button type="button" className={btn+" mt-2"} disabled={busy} onClick={()=>{setReview(null);void run(async signal=>{const result=await actions.quizReview(q.attemptId,signal);if(!signal.aborted)setReview(result);});}}>Review submitted quiz</button></li>)}</ul>:<p className="text-sm">No submitted quizzes.</p>}
 {review&&history.quizHistory.some(q=>q.attemptId===review.attemptId)&&<section className="space-y-2 rounded-xl bg-sky-50 p-3"><h4 className="font-black">Submitted quiz · {review.score}/5</h4>{review.questions.map((q,i)=><article key={q.id} className="break-words rounded-lg bg-white p-3 text-sm"><p className="font-bold">{i+1}. {q.prompt}</p><p>Your answer: {q.choices[q.selectedIndex]}</p><p>Correct answer: {q.choices[q.correctIndex]}</p><p>{q.explanation}</p></article>)}<button type="button" className={btn} onClick={()=>setReview(null)}>Close review</button></section>}
 <h4 className="font-bold">Final Build history</h4>{history.buildHistory.length?<ul className="space-y-1">{history.buildHistory.map((b,i)=><li key={b.level+":"+b.variantId+":"+i} className="break-words text-sm">Level {b.level} · {b.state}</li>)}</ul>:<p className="text-sm">No recorded Final Build attempts.</p>}</div>}</div>
 {busy&&<p role="status">Checking current authorization…</p>}{message&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm">{message}</p>}
 </section>;
}
