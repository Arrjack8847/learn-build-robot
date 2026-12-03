export type AcademicNotice={id:string;kind:"quiz"|"practical"|"final"|"badge"|"level"|"course";at:number;projectId:string|null;level:number|null;badgeId:string|null;xp:number};
export type AcademicNotices={policy:"verified-academic-notices-v1";observedAt:number;total:number;items:AcademicNotice[]};
export function validAcademicNotices(x:unknown):x is AcademicNotices;
export function validAdminAcademicNoticesCommand(c:unknown):boolean;
export function validAdminAcademicNoticesResponse(c:unknown,r:unknown):boolean;
export function adminAcademicNotices(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_ACADEMIC_NOTICES";accountId:string;notices:AcademicNotices}|{ok:false;status:string}>;
