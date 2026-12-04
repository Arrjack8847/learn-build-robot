export type AdminOverview={ok:true;status:"ADMIN_OVERVIEW";actor:{staffId:string;displayName:string;role:"admin"};observedAt:number;metrics:Record<"registeredPreviewAccounts"|"roboticsBookingsToday"|"upcomingRoboticsBookings"|"attendanceRecordedToday"|"waitingListEntries"|"activeWaitlistOffers",number>};
export const adminMetricKeys:(keyof AdminOverview["metrics"])[];
export function validAdminOverview(value:unknown):value is AdminOverview;
export function readLocalAdminOverview(request?:typeof fetch,signal?:AbortSignal):Promise<{ok:boolean;status:string;overview?:AdminOverview}>;

export type AdminDirectorySeed={ok:true;status:"ADMIN_STUDENTS";page:1;total:number;items:import("./admin-students.mjs").AdminStudent[]};
export function validCombinedAdminOverview(value:unknown):value is AdminOverview & {directory:AdminDirectorySeed};
export function readLocalAdminDashboard(request?:typeof fetch,signal?:AbortSignal):Promise<{ok:boolean;status:string;overview?:AdminOverview;directory?:AdminDirectorySeed}>;
