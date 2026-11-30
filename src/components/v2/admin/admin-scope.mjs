// Client scope selection only. The canonical dispatcher must independently admit and authorize every request.
const legacy = new Set(["bookings","sessions","assessments"]);
export const operationsReadModules = Object.freeze(["overview","students","memberships","payments","violations","content","announcements","reports","settings"]);
export const expandedAdminModules = Object.freeze(["overview","students","bookings","sessions","memberships","payments","violations","assessments","content","announcements","reports","settings"]);
export function adminScope(mode,request,mountedModules) {
  if (mode === "verified") return {source:"verified",snapshotMode:"authorized"};
  const valid = Array.isArray(mountedModules) && mountedModules.length > 0 && new Set(mountedModules).size === mountedModules.length;
  const approved = valid && (mountedModules.every(module => legacy.has(module)) ||
    (mountedModules.length === expandedAdminModules.length && expandedAdminModules.every(module => mountedModules.includes(module))));
  if (mode !== "isolated-fixture" || typeof request !== "function" || request === globalThis.fetch || !approved)
    throw new TypeError("INVALID_ADMIN_QA_SCOPE");
  return {source:"fixture",snapshotMode:"isolated-fixture"};
}
export function adminJournalKey(mode) {
  if (mode === "verified") return "stem.v2.admin.pending";
  if (mode === "isolated-fixture") return "stem.v2.admin.qa.pending";
  throw new TypeError("INVALID_ADMIN_QA_SCOPE");
}
// Agent 3's nine exact read projections: no cursor, individual fields or mutation capabilities added by the client.
export function validOperationsPage(body,module) {
  if (!operationsReadModules.includes(module)) return true;
  const v = body.value;
  const exact = (x,keys) => x !== null && typeof x === "object" && !Array.isArray(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
  return exact(v,["actorLabel","readable","rows","cursor"]) &&
    Array.isArray(v.readable) && v.readable.length === 1 && v.readable[0] === module && v.cursor === null &&
    Array.isArray(v.rows) && v.rows.length <= 100 && v.rows.every(row =>
      exact(row,["id","version","title","detail","status","allowedActions"]) && row.version === body.version &&
      Array.isArray(row.allowedActions) && row.allowedActions.length === 0);
}
