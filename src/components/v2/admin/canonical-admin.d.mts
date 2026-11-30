import type { AdminAdapter, Module } from "./model";
import type { AdminCommandJournal } from "./admin-journal.mjs";
export type AdminRequest = (path: string, init: RequestInit) => Promise<Response>;
export type AdminTransportMode = "verified" | "isolated-fixture";
export function createAdminApiAdapter(request: AdminRequest, journal?: AdminCommandJournal, mountedModules?: readonly Module[], mode?: AdminTransportMode): AdminAdapter;
