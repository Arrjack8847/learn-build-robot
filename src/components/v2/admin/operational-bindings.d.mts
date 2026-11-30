import type {OwnerReportDefinition,OwnerReportBatch,OwnerReportFormat} from './owner-report.mjs';
export type Operation = 'admin/workflow'|'admin/refund/approve';
export type AdminOperationalCommand = {requestId:string;expectedVersion:string;input:Record<string,unknown>};
export type AuditStatus = {status:'unconfirmed'}|{status:'committed';version:string;auditRef:string};
export type AuthorityReply = {ok:false;code:string}|{ok:true;version:string;value:unknown};
export type ReportAuditInput = {selector:string;format:OwnerReportFormat;batch:OwnerReportBatch};
type CommandFn = (request:Request,command:AdminOperationalCommand)=>Promise<AuthorityReply>;
type StatusFn = (request:Request,id:string)=>Promise<AuditStatus>;
export function createAdminOperationalBindings(options?:{workflows?:{command:CommandFn;status:StatusFn};refund?:{approve:CommandFn;status:StatusFn};readReport?:(request:Request,selector:string)=>Promise<AuthorityReply>;resolveReportDefinition?:(request:Request,selector:string,id:string,version:string)=>OwnerReportDefinition|null|Promise<OwnerReportDefinition|null>;recordReportExport?:(request:Request,input:ReportAuditInput)=>Promise<unknown>}):{command(request:Request,op:Operation,cmd:AdminOperationalCommand):Promise<AuthorityReply>;status(request:Request,op:Operation,id:string):Promise<AuditStatus>;exportAggregate(request:Request,selector:string,format:OwnerReportFormat,expectedVersion:string):Promise<AuthorityReply>};
