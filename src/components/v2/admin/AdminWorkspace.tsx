import { useEffect, useMemo, useRef, useState } from "react";
import { actions, approvedExport, modules, prepareCommand, type Action, type AdminAdapter, type ExportFormat, type Module, type Row, type Snapshot } from "./model";
import { fixtureAdapter } from "./fixture";
import { createAdminApiAdapter, type AdminRequest, type AdminTransportMode } from "./canonical-admin.mjs";
import { createBrowserAdminJournal } from "./admin-journal.mjs";
import { createOperationalClient, type OperationalClient, type OperationalModule, type OperationalTransport } from "./operational-client.mjs";
import { createOperationalAdminJournal } from "./operational-journal.mjs";
import { OperationalPanel } from "./OperationalPanel";
const operationModules: readonly Module[] = ["memberships","payments","violations","content","announcements","reports","settings"];
const button = "min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50";
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900";
const copy = { FORBIDDEN: "Permission denied.", CONFLICT: "Record changed. Refresh before attempting again.", POLICY_PENDING: "Action blocked: approved policy or API is pending.", PROVIDER_UNVERIFIED: "Provider evidence is not verified.", UNAVAILABLE: "Request unavailable. Reconcile before retrying." };
export function AdminWorkspace({ adapter, operationalClient }: { adapter: AdminAdapter; operationalClient?: OperationalClient }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [tab, setTab] = useState<Module>("overview");
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selection, setSelection] = useState<{row: Row; action: Action} | null>(null);
  const [reason, setReason] = useState("");
  const [minutes, setMinutes] = useState("");
  const [value, setValue] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const flight = useRef(false);
  const unresolved = useRef(false);
  const [needsReconcile, setNeedsReconcile] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setSnapshot(null); setSelection(null); setLoading(true); setMessage("");
    if (adapter.reconciliationState) {
      unresolved.current = adapter.reconciliationState() !== "clear";
      setNeedsReconcile(unresolved.current);
    }
    adapter.read(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (adapter.reconciliationState) {
        unresolved.current = adapter.reconciliationState() !== "clear";
        setNeedsReconcile(unresolved.current);
      }
      if (!result.ok) { setMessage(copy[result.code]); return; }
      setSnapshot(result.value);
      setTab(current => result.value.readable.includes(current) ? current : result.value.readable[0] ?? "overview");
    }).catch(() => { if (!controller.signal.aborted) setMessage(copy.UNAVAILABLE); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [adapter, revision]);
  const begin = (row: Row, action: Action) => { setReason(""); setMinutes(""); setValue(""); setConfirmed(false); setMessage(""); setSelection({row, action}); };
  const submit = async () => {
    if (!snapshot || !selection || flight.current || unresolved.current) return;
    if (snapshot.mode === "fixture") { setMessage("Fixture only — no action sent."); return; }
    const command = prepareCommand(snapshot, tab, selection.row, selection.action, crypto.randomUUID(), reason, confirmed, minutes === "" ? undefined : Number(minutes), value === "" ? undefined : value);
    if (!command.ok) { setMessage(copy[command.code]); return; }
    flight.current = true; setBusy(true);
    try {
      const result = await adapter.execute(command.value);
      if (!result.ok) {
        setMessage(copy[result.code]);
        if (result.code === "UNAVAILABLE") { unresolved.current = true; setNeedsReconcile(true); }
        setSnapshot(null); setSelection(null);
      } else if (result.value.requestId !== command.value.requestId || !result.value.auditRef) {
        unresolved.current = true; setNeedsReconcile(true); setMessage(copy.UNAVAILABLE);
      } else {
        setMessage((snapshot.mode === "isolated-fixture" ? "Simulated QA action recorded. Fixture audit reference: " : "Server recorded action. Audit reference: ") + result.value.auditRef);
        setSelection(null); setRevision(v => v + 1);
      }
    } catch { unresolved.current = true; setNeedsReconcile(true); setMessage(copy.UNAVAILABLE); }
    finally { flight.current = false; setBusy(false); }
  };
  const reconcile = async () => {
    if (!adapter.reconcile || flight.current || !unresolved.current) return;
    flight.current = true; setBusy(true);
    try {
      const result = await adapter.reconcile();
      if (!result.ok) { setMessage("Outcome remains uncertain. Do not resubmit."); return; }
      unresolved.current = false; setNeedsReconcile(false); setSelection(null);
      setMessage("Reconciled recorded action. Audit reference: " + result.value.auditRef);
      setRevision(v => v + 1);
    } catch { setMessage("Outcome remains uncertain. Do not resubmit."); }
    finally { flight.current = false; setBusy(false); }
  };
  const download = async (format: ExportFormat) => {
    if (!snapshot || snapshot.mode !== "authorized" || !snapshot.readable.includes("reports") || flight.current || unresolved.current) return;
    flight.current = true; setBusy(true);
    try {
      const result = await adapter.exportReport(format);
      if (!result.ok) { setMessage(copy[result.code]); return; }
      if (!approvedExport(result.value, format)) { setMessage("Export rejected: reconciliation or format is unverified."); return; }
      const url = URL.createObjectURL(result.value.bytes);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = result.value.filename; anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setMessage(copy.UNAVAILABLE); } finally { flight.current = false; setBusy(false); }
  };
  const visible = snapshot?.readable.includes(tab) ? (snapshot.rows[tab] ?? []).filter(row => (row.title + " " + row.detail + " " + row.status).toLowerCase().includes(query.toLowerCase())) : [];
  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b bg-white px-4 py-5 sm:px-8"><p className="text-xs font-bold uppercase tracking-widest text-sky-800">BE STEM READY / STEM MAKERS LAB</p><h1 className="mt-1 text-2xl font-bold">Centre administration</h1><p className="text-sm text-slate-600">{snapshot?.actorLabel ?? "Access not confirmed"}</p></header>
    {snapshot?.mode === "fixture" && <p role="status" className="border-b border-amber-200 bg-amber-50 p-4 text-amber-950">Fictional development preview. No live records, authorization, payments or changes. All actions and exports are blocked.</p>}
    {snapshot?.mode === "isolated-fixture" && <p role="status" className="border-b border-amber-200 bg-amber-50 p-4 text-amber-950">Protected isolated QA — fictional records and simulated actions only. No real payments, physical inspection acceptance or production changes. Reports remain disabled.</p>}
    <div className="mx-auto grid max-w-7xl gap-4 p-4 md:grid-cols-[240px_minmax(0,1fr)] md:p-6">
      <nav aria-label="Admin modules" className="flex flex-wrap gap-2 self-start rounded-xl border bg-white p-3 md:flex-col">{modules.filter(([key]) => snapshot?.readable.includes(key)).map(([key,label]) => <button key={key} disabled={busy} aria-current={tab === key ? "page" : undefined} className={button + (tab === key ? " border-sky-700 bg-sky-50" : "")} onClick={() => { setTab(key); setQuery(""); setSelection(null); }}>{label}</button>)}</nav>
      <section className="min-w-0 space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-bold">{modules.find(([key]) => key === tab)?.[1]}</h2>{snapshot && <p className="text-xs text-slate-500">{snapshot.mode === "fixture" ? "Fixture version " + snapshot.version + " · " : ""}Server timestamp {snapshot.serverTime}</p>}</div><button className={button} disabled={busy || loading} onClick={() => { setMessage(""); setRevision(v => v + 1); }}>Refresh</button></div>
      {message && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3">{message}</p>}
      {needsReconcile && <div role="alert"><p>A previous outcome is uncertain, or recovery storage is unavailable. Further actions are blocked; operator reconciliation is required.</p>{adapter.reconcile && (!operationalClient || operationalClient.state().state !== "pending" || (operationalClient.state() as {operation?: string}).operation === "admin/command") && <button className={button} disabled={busy} onClick={() => void reconcile()}>Check recorded outcome</button>}</div>}
      {snapshot?.partialModules?.includes(tab) && <p role="status">First page only. More records exist; totals and full history are not shown.</p>}
      {loading ? <p role="status">Loading scoped records…</p> : !snapshot || !snapshot.readable.includes(tab) ? <p role="alert">No authorized records available.</p> : <>
        <label className="block text-sm font-semibold">Search this view<input className={input} value={query} onChange={e => setQuery(e.target.value)} /></label>
        {visible.length === 0 && <p>No matching records.</p>}
        {visible.map(row => <article className="rounded-xl border bg-white p-4" key={row.id}><div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">{row.title}</h3><span className="rounded bg-slate-100 px-2 py-1 text-xs">{row.status}</span></div><p className="my-2 break-words text-sm text-slate-600">{row.detail}</p><div className="flex flex-wrap gap-2">{row.allowedActions.filter(action => actions[action]?.module === tab).map(action => <button key={action} className={button} disabled={busy || needsReconcile} onClick={() => begin(row, action)}>{actions[action].label}</button>)}</div></article>)}
        {tab === "reports" && !operationalClient && <div className="space-y-2"><p role="status" className="text-sm">Aggregate Excel and PDF rendering is available for verified inputs. Export is disabled until the server authorizes the report definition, settlement evidence and scope.</p><div className="flex flex-wrap gap-2">{(["xlsx","pdf"] as const).map(format => <button key={format} className={button} disabled onClick={() => void download(format)}>Export {format === "xlsx" ? "Excel" : "PDF"}</button>)}</div></div>}
        {selection && <form className="space-y-3 rounded-xl border border-sky-300 bg-white p-4" onSubmit={e => { e.preventDefault(); void submit(); }}><h3 className="font-bold">{actions[selection.action].label} · {selection.row.title}</h3><p className="text-sm">Confirm the specific target and reason. Server authorization, version and audit verification remain mandatory.</p><label className="block text-sm font-semibold">Reason<textarea className={input} required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
        {["extend","shorten"].includes(selection.action) && <label className="block text-sm font-semibold">Minutes<input className={input} type="number" required min={1} step={1} value={minutes} onChange={e => setMinutes(e.target.value)} /></label>}
        {["publishContent","announce","publishSettings"].includes(selection.action) && <label className="block text-sm font-semibold">Proposed change<textarea className={input} required maxLength={4000} value={value} onChange={e => setValue(e.target.value)} /></label>}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />I confirm this specific action.</label><div className="flex flex-wrap gap-2"><button type="submit" className={button} disabled={!confirmed || busy || needsReconcile || snapshot.mode === "fixture"}>Submit for server validation</button><button type="button" className={button} disabled={busy} onClick={() => setSelection(null)}>Cancel</button></div>{snapshot.mode === "fixture" && <p className="text-sm">Fixture: submission disabled.</p>}</form>}
      </>}
      {operationalClient && <OperationalPanel client={operationalClient} module={snapshot && snapshot.mode !== "fixture" && snapshot.readable.includes(tab) && operationModules.includes(tab) ? tab as OperationalModule : undefined} revision={revision} busy={busy || loading} onBusy={setBusy} onRefresh={() => setRevision(v => v + 1)} reportsEnabled={snapshot?.mode === "authorized"} />}
      </section>
    </div>
  </main>;
}
// Deliberately not registered as a route. Agent 1 controls protected route wiring.
export function AdminFixtureWorkspace() { return <AdminWorkspace adapter={fixtureAdapter} />; }

// Master must supply a protected, CSRF-capable same-origin transport and register the route.
export function AdminConnectedWorkspace({ request, mountedModules, mode = "verified", operationalTransport }: { request: AdminRequest; mountedModules?: readonly Module[]; mode?: AdminTransportMode; operationalTransport?: OperationalTransport }) {
  const adapter = useMemo(() => createAdminApiAdapter(request, createBrowserAdminJournal(mode), mountedModules, mode), [request, mountedModules, mode]);
  // No operational controls without an explicit master-owned capability and receipt transport.
  const operationalClient = useMemo(() => operationalTransport ? createOperationalClient(operationalTransport, createOperationalAdminJournal({
    getItem: key => window.sessionStorage.getItem(key),
    setItem: (key,value) => window.sessionStorage.setItem(key,value),
    removeItem: key => window.sessionStorage.removeItem(key)
  }, mode), mode) : undefined, [operationalTransport, mode]);
  return <AdminWorkspace adapter={adapter} operationalClient={operationalClient} />;
}
