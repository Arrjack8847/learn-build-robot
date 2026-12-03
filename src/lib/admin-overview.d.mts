export type AdminOverview={ok:true;status:"ADMIN_OVERVIEW";actor:{staffId:string;displayName:string;role:"admin"};observedAt:number;metrics:Record<"registeredPreviewAccounts"|"roboticsBookingsToday"|"upcomingRoboticsBookings"|"attendanceRecordedToday"|"waitingListEntries"|"activeWaitlistOffers",number>};
export const adminMetricKeys:(keyof AdminOverview["metrics"])[];
export function validAdminOverview(value:unknown):value is AdminOverview;
export function readLocalAdminOverview(request?:typeof fetch,signal?:AbortSignal):Promise<{ok:boolean;status:string;overview?:AdminOverview}>;
