// UI transport for the frozen V2.1 /api/v2 boundary; not authorization or an API dispatcher.
// Master supplies a protected same-origin, CSRF-capable request function. No route is mounted here.
import { modules, actions } from "./model.ts";
import {v2Fetch} from "../runtime-transport.mjs";
import { createMemoryAdminJournal } from "./admin-journal.mjs";
import { adminScope, validOperationsPage } from "./admin-scope.mjs";
const moduleKeys = modules.map(([key]) => key);
const enabled = new Set(["checkIn","extend","shorten","terminate","pass","fail"]);
const token = x => typeof x === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(x);
const version = x => token(x) && x !== "absent";
const stamp = x => Number.isSafeInteger(x) && x >= 0 && x <= 8640000000000000;
const str = x => typeof x === "string";
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const fail = code => ({ok:false,code});
const ok = value => ({ok:true,value});
const errorCode = code => ["FORBIDDEN","UNAUTHENTICATED"].includes(code) ? "FORBIDDEN" :
  ["CONFLICT","POLICY_PENDING","PROVIDER_UNVERIFIED"].includes(code) ? code : "UNAVAILABLE";
function envelope(body, source) {
  return object(body) && token(body.requestId) && stamp(body.serverNow) &&
    (body.ok === true ? body.source === source && version(body.version) && object(body.value) :
      body.ok === false && str(body.code));
}
function page(body, module, source) {
  if (!envelope(body, source) || body.ok !== true || !validOperationsPage(body,module)) return null;
  const v = body.value;
  if (!str(v.actorLabel) || !v.actorLabel.trim() || !Array.isArray(v.readable) ||
      v.readable.some(k => !moduleKeys.includes(k)) || !v.readable.includes(module) ||
      !Array.isArray(v.rows) || !(v.cursor === null || (str(v.cursor) && v.cursor.length > 0))) return null;
  const ids = new Set(), rows = [];
  for (const row of v.rows) {
    if (!object(row) || !token(row.id) || ids.has(row.id) || !version(row.version) ||
        !str(row.title) || !str(row.detail) || !str(row.status) || !Array.isArray(row.allowedActions) ||
        row.allowedActions.some(a => !Object.hasOwn(actions,a) || actions[a].module !== module)) return null;
    ids.add(row.id);
    // Drop every non-projection field. Hold unapproved action-specific inputs.
    rows.push({id:row.id,version:row.version,title:row.title,detail:row.detail,status:row.status,
      allowedActions:[...new Set(row.allowedActions.filter(a => enabled.has(a)))]});
  }
  return {actorLabel:v.actorLabel,rows,partial:v.cursor !== null,version:body.version,serverNow:body.serverNow};
}
function receipt(body, requestId, source) {
  return envelope(body, source) && body.ok === true && body.requestId === requestId &&
    body.value.status === "committed" && version(body.value.version) && token(body.value.auditRef) &&
    (source !== "fixture" || body.version === body.value.version)
      ? {requestId,auditRef:body.value.auditRef} : null;
}
export function createAdminApiAdapter(request = v2Fetch, journal = createMemoryAdminJournal(), mountedModules = moduleKeys, mode = "verified") {
  if (typeof request !== "function") throw new TypeError("Protected transport required");
  // Master-selected route readiness only; this never grants an operator permission.
  if (!Array.isArray(mountedModules) || !mountedModules.length ||
      new Set(mountedModules).size !== mountedModules.length || mountedModules.some(k => !moduleKeys.includes(k)))
    throw new TypeError("Invalid mounted admin modules");
  const {source,snapshotMode} = adminScope(mode,request,mountedModules);
  const requestedModules = moduleKeys.filter(k => mountedModules.includes(k));
  let snapshot = null, writing = false, readEpoch = 0;
  const send = async (path, init = {}) => {
    const response = await request("/api/v2/" + path, {credentials:"same-origin",cache:"no-store",redirect:"error",...init});
    // A gateway/server failure may hide an already committed effect.
    if (response.status >= 500 || response.redirected) throw Error("Uncertain HTTP response");
    const body = await response.json();
    // Never trust a success envelope carried by a failing HTTP response.
    if (!response.ok && body?.ok !== false) throw Error("Invalid HTTP response");
    return body;
  };
  return {
    reconciliationState() { return journal.state().state; },
    async read(signal) {
      if (writing) return fail("UNAVAILABLE");
      const epoch = ++readEpoch; snapshot = null;
      try {
        const results = await Promise.all(requestedModules.map(async module => {
          const body = await send("admin/module/" + module,{method:"GET",signal});
          if (!envelope(body, source)) throw Error("Invalid module envelope");
          if (body.ok === false) return {module,denied:body.code};
          const projection = page(body,module,source);
          if (!projection) throw Error("Invalid module projection");
          return {module,projection};
        }));
        if (signal.aborted || epoch !== readEpoch) return fail("UNAVAILABLE");
        const hard = results.find(r => r.denied && r.denied !== "FORBIDDEN");
        if (hard) return fail(errorCode(hard.denied));
        const allowed = results.filter(r => r.projection);
        if (!allowed.length) return fail("FORBIDDEN");
        const first = allowed[0].projection;
        if (allowed.some(r => r.projection.actorLabel !== first.actorLabel)) return fail("UNAVAILABLE");
        const next = {mode:snapshotMode,version:first.version,serverTime:new Date(Math.max(...allowed.map(r => r.projection.serverNow))).toISOString(),
          actorLabel:first.actorLabel,readable:allowed.map(r => r.module),
          rows:Object.fromEntries(allowed.map(r => [r.module,r.projection.rows])),
          partialModules:allowed.filter(r => r.projection.partial).map(r => r.module)};
        snapshot = structuredClone(next);
        return ok(next);
      } catch { return fail("UNAVAILABLE"); }
    },
    async execute(command) {
      if (writing || journal.state().state !== "clear") return fail("UNAVAILABLE");
      if (!object(command) || !enabled.has(command.action) || !token(command.targetId) || !token(command.requestId) ||
          !version(command.expectedVersion) || !str(command.reason) || !command.reason.trim() || command.reason.length > 500 ||
          Object.keys(command).some(k => !["action","targetId","requestId","expectedVersion","reason","minutes"].includes(k))) return fail("POLICY_PENDING");
      const module = actions[command.action].module;
      const current = snapshot?.rows[module]?.find(r => r.id === command.targetId);
      if (!current || !snapshot.readable.includes(module) || !current.allowedActions.includes(command.action)) return fail("FORBIDDEN");
      if (current.version !== command.expectedVersion) return fail("CONFLICT");
      const adjustment = command.action === "extend" || command.action === "shorten";
      if (adjustment ? !Number.isSafeInteger(command.minutes) || command.minutes <= 0 : command.minutes !== undefined) return fail("POLICY_PENDING");
      const input = {action:command.action,targetId:command.targetId,reason:command.reason.trim(),...(adjustment ? {minutes:command.minutes} : {})};
      const payload = {requestId:command.requestId,expectedVersion:command.expectedVersion,input};
      // Persist the command identity before the first possible external effect.
      if (!journal.begin(command.requestId)) return fail("UNAVAILABLE");
      const pending = command.requestId;
      writing = true; snapshot = null; ++readEpoch;
      try {
        const body = await send("admin/command",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
        const committed = receipt(body,pending,source);
        if (committed) return journal.finish(pending) ? ok(committed) : fail("UNAVAILABLE");
        if (envelope(body, source) && body.requestId === pending &&
            ((body.ok === false && ["FORBIDDEN","UNAUTHENTICATED","CONFLICT","POLICY_PENDING","INVALID_INPUT","PROVIDER_UNVERIFIED"].includes(body.code)) ||
             (body.ok === true && body.value.status === "conflict"))) {
          if (!journal.finish(pending)) return fail("UNAVAILABLE");
          return fail(body.ok ? "CONFLICT" : body.code === "INVALID_INPUT" ? "POLICY_PENDING" : errorCode(body.code));
        }
        return fail("UNAVAILABLE");
      } catch { return fail("UNAVAILABLE"); }
      finally { writing = false; }
    },
    async reconcile() {
      const saved = journal.state();
      if (saved.state !== "pending" || writing) return fail("UNAVAILABLE");
      const pending = saved.requestId;
      writing = true;
      try {
        const query = new URLSearchParams({operation:"admin/command",requestId:pending});
        const result = receipt(await send("commands/status?" + query,{method:"GET"}),pending,source);
        if (!result) return fail("UNAVAILABLE");
        if (!journal.finish(pending)) return fail("UNAVAILABLE");
        snapshot = null; ++readEpoch;
        return ok(result);
      } catch { return fail("UNAVAILABLE"); }
      finally { writing = false; }
    },
    // Report scope, definition and artifact binding are not frozen; no fake exports.
    async exportReport() { return fail("POLICY_PENDING"); }
  };
}
