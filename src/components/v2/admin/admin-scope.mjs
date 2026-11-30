// Client scope selection only. The canonical dispatcher must independently admit and authorize every request.
const supported = new Set(["bookings","sessions","assessments"]);
export function adminScope(mode,request,mountedModules) {
  if (mode === "verified") return {source:"verified",snapshotMode:"authorized"};
  if (mode !== "isolated-fixture" || typeof request !== "function" || request === globalThis.fetch ||
      !Array.isArray(mountedModules) || !mountedModules.length ||
      mountedModules.some(module => !supported.has(module))) throw new TypeError("INVALID_ADMIN_QA_SCOPE");
  return {source:"fixture",snapshotMode:"isolated-fixture"};
}
export function adminJournalKey(mode) {
  if (mode === "verified") return "stem.v2.admin.pending";
  if (mode === "isolated-fixture") return "stem.v2.admin.qa.pending";
  throw new TypeError("INVALID_ADMIN_QA_SCOPE");
}
