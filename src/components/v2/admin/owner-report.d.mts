export type OwnerReportFormat = 'xlsx' | 'pdf';
export type OwnerReportDefinition = {id:string;version:string;timezone:'Asia/Kuala_Lumpur';formats:readonly OwnerReportFormat[]};
export type OwnerReportMetrics = {verifiedCollectionsSen:number;completedRefundsSen:number;netCashCollectionsSen:number;activeMemberships:number;distinctStudents:number;attendedBookings:number;noShows:number};
export type OwnerReportBatch = {definitionId:string;definitionVersion:string;scopeRef:string;snapshotVersion:string;startAt:number;endAtExclusive:number;asOf:number;metrics:OwnerReportMetrics};
export function renderOwnerAggregateReport(definition:unknown,batch:unknown,format:OwnerReportFormat):{ok:true;value:{format:OwnerReportFormat;filename:string;mime:string;bytes:Uint8Array}}|{ok:false;code:'INVALID_INPUT'|'POLICY_PENDING'|'UNAVAILABLE'|'CONFLICT'};
