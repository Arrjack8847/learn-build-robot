export type CheckinRow={bookingId:string;revision:string;studentId:string;startAt:number;endAt:number;status:string;codeStatus:string|null;expiresAt:number|null};
export type CheckinRead={action:"checkins";day:string;page:number};
export type CheckinWrite={action:"issue-checkin"|"revoke-checkin";bookingId:string;revision:string};
export type CheckinList={ok:true;status:"ADMIN_CHECKINS";day:string;page:number;total:number;observedAt:number;canIssue:boolean;items:CheckinRow[]};
export function validAdminCheckinCommand(c:unknown):boolean;
export function validAdminCheckinResponse(c:unknown,x:unknown):boolean;
export function adminCheckins(c:CheckinRead|CheckinWrite,request?:typeof fetch,signal?:AbortSignal):Promise<CheckinList|{ok:true;status:"ISSUED";code:string;expiresAt:number}|{ok:true;status:"CHECKIN_REVOKED";bookingId:string}|{ok:false;status:string}>;
export function checkinIssueState(row:CheckinRow,snapshot:CheckinList|null):{enabled:boolean;reason:string};
export function nextCheckinRefreshMs(snapshot:CheckinList):number;
