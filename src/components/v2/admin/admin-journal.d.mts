import type { AdminTransportMode } from "./canonical-admin.mjs";
export type JournalState = {state:"clear"|"blocked"} | {state:"pending";requestId:string};
export interface AdminCommandJournal {
  state(): JournalState;
  begin(requestId:string): boolean;
  finish(requestId:string): boolean;
}
export function createAdminCommandJournal(storage: Pick<Storage,"getItem"|"setItem"|"removeItem">, mode?: AdminTransportMode): AdminCommandJournal;
export function createMemoryAdminJournal(): AdminCommandJournal;
export function createBrowserAdminJournal(mode?: AdminTransportMode): AdminCommandJournal;
