import {useEffect,useState} from "react";
import {localPerformanceEnabled,setLocalPerformanceEnabled,readLocalPerformance,clearLocalPerformance,summarizeLocalPerformance} from "@/lib/local-performance.mjs";
export function LocalPerformancePanel(){
 const [local,setLocal]=useState(false),[open,setOpen]=useState(false),[enabled,setEnabled]=useState(false),[rows,setRows]=useState<ReturnType<typeof readLocalPerformance>>([]),[message,setMessage]=useState("");
 const refresh=()=>setRows(readLocalPerformance());
 useEffect(()=>{if(["localhost","127.0.0.1","[::1]"].includes(window.location.hostname)){setLocal(true);setEnabled(localPerformanceEnabled());refresh();}},[]);
 if(!local)return null;
 const summary=summarizeLocalPerformance(rows);
 function toggle(){setLocalPerformanceEnabled(!enabled);setEnabled(localPerformanceEnabled());refresh();}
 return <aside className="fixed bottom-3 right-3 z-50 max-w-[calc(100vw-1.5rem)] text-xs text-slate-900" aria-label="Local performance diagnostics">
 {open&&<section className="mb-2 max-h-[70vh] w-[min(36rem,calc(100vw-1.5rem))] overflow-auto rounded-xl border border-slate-300 bg-white p-3 shadow-lg">
 <h2 className="text-sm font-bold">Local Wix request timings</h2>
 <p className="mt-1 text-slate-600">Opt-in, this tab only. Measures request attempts until response headers, not full page load or successful business operations. Last 200 samples. No credentials or payloads.</p>
 <div className="my-3 flex flex-wrap gap-2"><button type="button" className="rounded border px-2 py-1 font-bold" onClick={toggle}>{enabled?"Stop recording":"Start recording"}</button><button type="button" className="rounded border px-2 py-1" onClick={refresh}>Refresh results</button><button type="button" className="rounded border px-2 py-1" onClick={()=>{clearLocalPerformance();refresh();setMessage("");}}>Clear</button><button type="button" className="rounded border px-2 py-1" onClick={()=>{void navigator.clipboard.writeText(JSON.stringify(summarizeLocalPerformance(readLocalPerformance()),null,2)).then(()=>setMessage("Report copied.")).catch(()=>setMessage("Clipboard unavailable."));}}>Copy report</button></div>
 <p role="status">{enabled?"Recording":"Not recording"} · {rows.length} displayed attempts {message}</p>
 <div className="mt-2 overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Operation</th><th>Count</th><th>Median ms</th><th>p95 ms</th><th>HTTP/network errors</th></tr></thead><tbody>{summary.map(r=><tr className="border-t" key={r.action}><td className="py-1 pr-2">{r.action}</td><td>{r.count}</td><td>{r.medianMs}</td><td>{r.p95Ms}</td><td>{r.errors}</td></tr>)}</tbody></table></div>
 </section>}
 <button type="button" aria-expanded={open} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold shadow" onClick={()=>{refresh();setOpen(v=>!v);}}>Performance (local){enabled?" · ON":""}</button>
 </aside>;
}
