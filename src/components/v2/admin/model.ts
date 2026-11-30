// Agent 4 UI-local contracts. Not canonical API DTOs or authorization.
export const modules = [
  ["overview", "Overview"], ["students", "Students & history"], ["bookings", "Bookings & attendance"],
  ["sessions", "Active learning sessions"], ["memberships", "Memberships"], ["payments", "Payments & receipts"],
  ["violations", "Strikes & suspensions"], ["assessments", "Final Build inspections"],
  ["content", "Learning content"], ["announcements", "Announcements"], ["reports", "Reports"], ["settings", "Settings"],
] as const;
export type Module = typeof modules[number][0];
export const actions = {
  walkIn: { label: "Approve walk-in", module: "bookings" },
  checkIn: { label: "Confirm arrival & request grant", module: "bookings" },
  cancelBooking: { label: "Cancel booking", module: "bookings" },
  extend: { label: "Extend session", module: "sessions" },
  shorten: { label: "Shorten session", module: "sessions" },
  terminate: { label: "Terminate session", module: "sessions" },
  complimentary: { label: "Request complimentary membership", module: "memberships" },
  refund: { label: "Approve refund request", module: "payments" },
  excuse: { label: "Excuse strike", module: "violations" },
  pass: { label: "Physical inspection: Pass", module: "assessments" },
  fail: { label: "Physical inspection: Fail", module: "assessments" },
  publishContent: { label: "Request content publication", module: "content" },
  announce: { label: "Request announcement", module: "announcements" },
  publishSettings: { label: "Request settings publication", module: "settings" },
} as const;
export type Action = keyof typeof actions;
export type ViewVersion = number | string; // Numeric only for legacy fictional rows; HTTP requires opaque strings.
export type Row = { id: string; version: ViewVersion; title: string; detail: string; status: string; allowedActions: readonly Action[] };
export type Snapshot = { mode: "fixture" | "authorized" | "isolated-fixture"; version: ViewVersion; serverTime: string; actorLabel: string; readable: readonly Module[]; rows: Partial<Record<Module, readonly Row[]>>; partialModules?: readonly Module[] };
export type Command = { action: Action; targetId: string; expectedVersion: ViewVersion; requestId: string; reason: string; minutes?: number; value?: string };
export type ErrorCode = "FORBIDDEN" | "CONFLICT" | "POLICY_PENDING" | "PROVIDER_UNVERIFIED" | "UNAVAILABLE";
export type Reply<T> = { ok: true; value: T } | { ok: false; code: ErrorCode };
export type ExportFormat = "xlsx" | "pdf";
export type ExportArtifact = { format: ExportFormat; filename: string; bytes: Blob; scope: "approved"; reconciled: true };
export interface AdminAdapter {
  read(signal: AbortSignal): Promise<Reply<Snapshot>>;
  execute(command: Command): Promise<Reply<{ requestId: string; auditRef: string }>>;
  reconciliationState?(): "clear" | "pending" | "blocked";
  reconcile?(): Promise<Reply<{ requestId: string; auditRef: string }>>;
  exportReport(format: ExportFormat): Promise<Reply<ExportArtifact>>;
}
export function prepareCommand(snapshot: Snapshot, module: Module, row: Row, action: Action, requestId: string, reason: string, confirmed: boolean, minutes?: number, value?: string): Reply<Command> {
  const current = snapshot.rows[module]?.find(item => item.id === row.id);
  if (!snapshot.readable.includes(module) || actions[action]?.module !== module || !current?.allowedActions.includes(action)) return { ok: false, code: "FORBIDDEN" };
  if (current.version !== row.version) return { ok: false, code: "CONFLICT" };
  if (!confirmed || !reason.trim() || reason.trim().length > 500 || !requestId) return { ok: false, code: "POLICY_PENDING" };
  if ((action === "extend" || action === "shorten") && (!Number.isSafeInteger(minutes) || Number(minutes) <= 0)) return { ok: false, code: "POLICY_PENDING" };
  if (["publishContent", "announce", "publishSettings"].includes(action) && (!value?.trim() || value.length > 4000)) return { ok: false, code: "POLICY_PENDING" };
  return { ok: true, value: { action, targetId: current.id, expectedVersion: current.version, requestId, reason: reason.trim(), ...(minutes === undefined ? {} : { minutes }), ...(value === undefined ? {} : { value: value.trim() }) } };
}
// Only compare approved, same-scope totals, never infer a revenue definition.
export function reconcileMinor(entries: readonly { id: string; amountMinor: number; currency: string }[], expectedMinor: number): boolean {
  if (!Number.isSafeInteger(expectedMinor)) return false;
  const seen = new Set<string>(); let sum = 0;
  for (const row of entries) {
    if (!row.id || seen.has(row.id) || row.currency !== "MYR" || !Number.isSafeInteger(row.amountMinor)) return false;
    seen.add(row.id); sum += row.amountMinor;
    if (!Number.isSafeInteger(sum)) return false;
  }
  return sum === expectedMinor;
}
export function approvedExport(artifact: ExportArtifact, format: ExportFormat): boolean {
  const mime = format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf";
  return artifact.scope === "approved" && artifact.reconciled === true && artifact.format === format && /^[a-zA-Z0-9_-]+\.(xlsx|pdf)$/.test(artifact.filename) && artifact.filename.endsWith("." + format) && artifact.bytes.type === mime && artifact.bytes.size > 0;
}
