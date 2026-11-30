import type { AdminAdapter, Module } from "./model";
import type { AdminCommandJournal } from "./admin-journal.mjs";
export type AdminRequest = (path: string, init: RequestInit) => Promise<Response>;
export function createAdminApiAdapter(request: AdminRequest, journal?: AdminCommandJournal, mountedModules?: readonly Module[]): AdminAdapter;
