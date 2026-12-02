export type ReportFormat = 'xlsx' | 'pdf';
export type ReportColumn = {key:string;label:string;type:'enum';values:readonly string[]} | {key:string;label:string;type:'count'|'minorMYR';signed:boolean};
export type ReportDefinition = {id:string;version:string;timezone:'Asia/Kuala_Lumpur';formats:readonly ReportFormat[];columns:readonly ReportColumn[]};
export type ReportBatch = {definitionId:string;definitionVersion:string;scopeRef:string;snapshotVersion:string;startAt:number;endAtExclusive:number;asOf:number;rowCount:number;rows:readonly {id:string;cells:Readonly<Record<string,string|number>>}[];totals:Readonly<Record<string,number>>};
export type ReportPlan = {format:ReportFormat;definitionId:string;definitionVersion:string;scopeRef:string;snapshotVersion:string;timezone:'Asia/Kuala_Lumpur';startAt:number;endAtExclusive:number;asOf:number;columns:{label:string;type:ReportColumn['type']}[];rows:(string|number)[][];totals:(number|null)[]};
export function prepareReportPlan(definition:unknown,batch:unknown,format:ReportFormat):{ok:true;value:ReportPlan}|{ok:false;code:'INVALID_INPUT'|'POLICY_PENDING'|'UNAVAILABLE'|'CONFLICT'};
