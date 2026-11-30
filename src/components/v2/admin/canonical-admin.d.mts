import type { AdminAdapter } from "./model";
export type AdminRequest = (path: string, init: RequestInit) => Promise<Response>;
export function createAdminApiAdapter(request: AdminRequest): AdminAdapter;
