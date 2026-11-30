// Same-tab recovery only: this is not authorization, deduplication or a server audit.
import { adminJournalKey } from "./admin-scope.mjs";
const operation = "admin/command";
const token = x => typeof x === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(x);
export function createAdminCommandJournal(storage, mode = "verified") {
  const KEY = adminJournalKey(mode);
  let fault = false;
  const blocked = () => ({state:"blocked"});
  function state() {
    if (fault) return blocked();
    try {
      const raw = storage.getItem(KEY);
      if (raw === null) return {state:"clear"};
      const value = JSON.parse(raw);
      if (!value || typeof value !== "object" || Array.isArray(value) ||
          Object.keys(value).length !== 2 || value.operation !== operation || !token(value.requestId)) return blocked();
      return {state:"pending",requestId:value.requestId};
    } catch { return blocked(); }
  }
  return {
    state,
    begin(requestId) {
      if (!token(requestId) || state().state !== "clear") return false;
      try {
        storage.setItem(KEY,JSON.stringify({operation,requestId}));
        const saved = state();
        if (saved.state === "pending" && saved.requestId === requestId) return true;
      } catch { /* Do not send a command if durable preparation is uncertain. */ }
      fault = true;
      return false;
    },
    finish(requestId) {
      const current = state();
      if (current.state !== "pending" || current.requestId !== requestId) return false;
      try {
        storage.removeItem(KEY);
        if (state().state === "clear") return true;
      } catch { /* A verified receipt does not justify silently bypassing a broken journal. */ }
      fault = true;
      return false;
    }
  };
}
export function createMemoryAdminJournal() {
  let raw = null;
  return createAdminCommandJournal({
    getItem: () => raw,
    setItem: (_key,value) => { raw = value; },
    removeItem: () => { raw = null; }
  });
}
// Lazy access avoids reading browser storage during SSR. Unavailable storage fails closed.
export function createBrowserAdminJournal(mode = "verified") {
  return createAdminCommandJournal({
    getItem: key => window.sessionStorage.getItem(key),
    setItem: (key,value) => window.sessionStorage.setItem(key,value),
    removeItem: key => window.sessionStorage.removeItem(key)
  }, mode);
}
