export type ReportKind="attendance"|"attendance-detail"|"capacity"|"resources"|"deposits"|"activity"|"progress"|"membership";
export type ReportCommand={action:"admin-report";report:ReportKind;days:0|7|30|90;nickname:string};
export type ReportResult={ok:true;status:"ADMIN_REPORT";report:ReportKind;days:0|7|30|90;nickname:string;environment:"private-qa";timeZone:"Asia/Kuala_Lumpur";observedAt:number;columns:string[];rows:(string|number|null)[][]};
export const REPORT_COLUMNS:Record<ReportKind,string[]>;
export function validReportCommand(x:unknown):boolean;
export function validReportResponse(c:unknown,r:unknown):boolean;
export function csvCell(x:string|number|null):string;
export function reportCsv(c:ReportCommand,r:ReportResult):string;
export function adminReport(c:ReportCommand,request?:typeof fetch,signal?:AbortSignal):Promise<ReportResult|{ok:false;status:string}>;
