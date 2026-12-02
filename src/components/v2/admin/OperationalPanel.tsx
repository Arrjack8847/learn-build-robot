import {useEffect,useRef,useState} from 'react';
import {parseMalaysiaMinute,type Offer,type OperationalClient,type OperationalModule,type OperationalView} from './operational-client.mjs';
import type {OwnerReportFormat} from './owner-report.mjs';
const button='min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold max-w-full break-words disabled:opacity-50';
const field='mt-1 w-full min-w-0 rounded-lg border border-slate-300 p-3';
const labels={draft:'Create draft',review:'Review draft',publish:'Publish reviewed revision',rollback:'Prepare rollback draft',refund:'Approve refund request',reconcileRefund:'Reconcile completed refund'};
const errors={INVALID_INPUT:'Check the fields, required reason and confirmation.',FORBIDDEN:'Permission denied.',UNAUTHENTICATED:'Your session is no longer authorized.',CONFLICT:'The authorized target or version changed. Refresh and review again.',POLICY_PENDING:'The required policy or route is not approved.',PROVIDER_UNVERIFIED:'Settlement evidence is not verified.',UNAVAILABLE:'Operation unavailable. If an outcome is pending, reconcile before retrying.'} as const;
const errorMessage=(code:string)=>Object.prototype.hasOwnProperty.call(errors,code)?errors[code as keyof typeof errors]:errors.UNAVAILABLE;
export function OperationalPanel({client,module,revision,busy,onBusy,onRefresh,reportsEnabled}:{client:OperationalClient;module?:OperationalModule;revision:number;busy:boolean;onBusy:(busy:boolean)=>void;onRefresh:()=>void;reportsEnabled:boolean}){
 const [view,setView]=useState<{client:OperationalClient;revision:number;data:OperationalView}|null>(null),[loading,setLoading]=useState(false),[message,setMessage]=useState('');
 const [selection,setSelection]=useState<Offer|null>(null),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [date,setDate]=useState(''),[price,setPrice]=useState(''),[documentId,setDocumentId]=useState(''),[title,setTitle]=useState(''),[body,setBody]=useState('');
 const running=useRef(false);
 const pending=client.state();
 const blocked=pending.state!=='clear';
 const recoverable=pending.state==='pending'&&pending.operation!=='admin/command';
 useEffect(()=>{const abort=new AbortController();setView(null);setSelection(null);setLoading(!!module);if(module)void client.read(module,abort.signal).then(r=>{if(abort.signal.aborted)return;if(r.ok)setView({client,revision,data:r.value});else setMessage(errorMessage(r.code));}).catch(()=>{if(!abort.signal.aborted)setMessage(errors.UNAVAILABLE);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[client,module,revision]);
 const begin=(offer:Offer)=>{setMessage('');setSelection(offer);setReason('');setConfirmed(false);setDate('');setPrice('');setDocumentId('');setTitle('');setBody('');};
 const current=view?.client===client&&view.revision===revision&&view.data.module===module?view.data:null;
 const run=async(fn:()=>Promise<void>)=>{if(busy||running.current)return;running.current=true;onBusy(true);try{await fn();}catch{setMessage(errors.UNAVAILABLE);}finally{running.current=false;onBusy(false);}};
 const submit=()=>run(async()=>{if(!selection||!current||selection.module!==current.module||selection.version!==current.version||blocked)return;const o=selection;let fields:Record<string,unknown>={};if(o.action==='draft'){
  if(o.module==='memberships')fields={endAtExclusive:parseMalaysiaMinute(date)};
  if(o.module==='content')fields={documentId};
  if(o.module==='announcements')fields={title,body};
  if(o.module==='settings')fields={priceMinor:Number(price),effectiveAt:parseMalaysiaMinute(date)};
 }else if(o.action==='rollback'&&o.module==='settings')fields={effectiveAt:parseMalaysiaMinute(date)};
 const r=await client.submit(o,crypto.randomUUID(),reason,confirmed,fields);if(!r.ok){setMessage(errorMessage(r.code));if(r.code!=='INVALID_INPUT'){setSelection(null);setView(null);onRefresh();}return;}
 setMessage((r.value.outcome==='approved-pending-policy'?'Refund approval recorded; settlement not completed. ':r.value.outcome==='completed'?'Verified refund settlement recorded; no money was moved by this action. ':'Recorded '+r.value.outcome+'. ')+'Audit reference: '+r.value.auditRef);setSelection(null);setView(null);onRefresh();});
 const reconcile=()=>run(async()=>{const r=await client.reconcile();if(!r.ok){setMessage('Outcome remains uncertain. Do not resubmit.');return;}setMessage('Recorded outcome reconciled. Audit reference: '+r.value.auditRef);setSelection(null);setView(null);onRefresh();});
 const download=(selector:string,format:OwnerReportFormat)=>run(async()=>{if(!current||!reportsEnabled||blocked)return;const r=await client.exportReport(selector,format,current.version);if(!r.ok){setMessage(errorMessage(r.code));return;}const url=URL.createObjectURL(r.value.bytes);try{const a=document.createElement('a');a.href=url;a.download=r.value.filename;a.click();setMessage('Aggregate report authorized. Audit reference: '+r.value.auditRef);setView(null);onRefresh();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}});
 if(!module&&!recoverable&&pending.state!=='blocked')return null;
 const draft=selection?.action==='draft',rollback=selection?.action==='rollback';
 return <section aria-label="Authorized administrative operations" className="min-w-0 space-y-3 rounded-xl border bg-white p-4">
  <h3 className="text-lg font-bold">Administrative operations</h3>
  {message&&<p role="alert" className="break-words">{message}</p>}
  {blocked&&<p role="alert">A previous operation or recovery storage needs reconciliation. New changes and reports are blocked.</p>}
  {recoverable&&<button type="button" className={button} disabled={busy} onClick={()=>void reconcile()}>Check recorded outcome</button>}
  {loading&&<p role="status">Loading authorized actions and history…</p>}
  {current&&<><div className="flex flex-wrap gap-2">{current.offers.map(o=><button key={o.id} type="button" className={button} disabled={busy||blocked} onClick={()=>begin(o)}>{labels[o.action]} · {o.label}</button>)}</div>
   {!current.offers.length&&module!=='reports'&&<p>No authorized actions available.</p>}
   {current.history.length>0&&<div><h4 className="font-semibold">Version history</h4><ul className="space-y-2">{current.history.map(h=><li key={h.id} className="break-all rounded border p-2 text-sm">{h.status} · {new Date(h.at).toISOString()} · Revision {h.id} · Target {h.targetId}{h.previousId?' · Previous '+h.previousId:''}</li>)}</ul></div>}
   {module==='reports'&&<div><p>Aggregate only. Verified collections, completed refunds and net cash are reported separately. No individual records.</p>{!current.reports.length&&<p>No approved report definitions available.</p>}{current.reports.map(r=><div key={r.selector} className="mt-2 flex flex-wrap items-center gap-2"><span className="min-w-0 break-words">{r.label}</span>{r.formats.map(f=><button key={f} type="button" className={button} disabled={!reportsEnabled||busy||blocked} onClick={()=>void download(r.selector,f)}>Export {f==='xlsx'?'Excel':'PDF'}</button>)}</div>)}</div>}
  </>}
  {selection&&current&&selection.module===current.module&&selection.version===current.version&&<form className="space-y-3 rounded-lg border border-sky-300 p-3" onSubmit={e=>{e.preventDefault();void submit();}}><h4 className="break-words font-bold">{labels[selection.action]} · {selection.label}</h4><p className="break-all text-sm">Target: {selection.targetId}</p>
   {selection.module==='payments'&&<p>{selection.action==='reconcileRefund'?'Records independently verified completed settlement only. No refund is executed by this action.':'Records an audited approval only; does not transfer money or complete settlement.'}</p>}
   {selection.module==='violations'&&<p>Strike reversal requires explicit policy approval; no grant is created.</p>}
   {selection.module==='memberships'&&<p>Existing paid-period price is preserved.</p>}
   {rollback&&<p className="break-words text-sm">Original approved values: {JSON.stringify(selection.fixedPayload)}. Rollback creates a new draft.</p>}
   {draft&&selection.module==='content'&&<label className="block">Registered Wix document ID<input className={field} required pattern="pdf-[0-9]{4}" placeholder="pdf-0001" value={documentId} onChange={e=>setDocumentId(e.target.value)}/></label>}
   {draft&&selection.module==='announcements'&&<><label className="block">Title<input className={field} required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="block">Plain-text announcement<input className={field} required maxLength={4000} value={body} onChange={e=>setBody(e.target.value)}/></label></>}
   {draft&&selection.module==='settings'&&<label className="block">Future price (MYR sen)<input className={field} required type="number" min={1} step={1} value={price} onChange={e=>setPrice(e.target.value)}/></label>}
   {((draft&&['memberships','settings'].includes(selection.module))||(rollback&&selection.module==='settings'))&&<label className="block">{selection.module==='memberships'?'New end (exclusive)':'Future effective date'} · Malaysia time<input className={field} required type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label>}
   <label className="block">Mandatory audit reason<textarea className={field} required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
   <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I confirm this target and action.</label>
   <div className="flex flex-wrap gap-2"><button className={button} type="submit" disabled={busy||blocked||!confirmed||!reason.trim()}>Submit for server validation</button><button className={button} type="button" disabled={busy} onClick={()=>setSelection(null)}>Cancel</button></div>
  </form>}
 </section>;
}
