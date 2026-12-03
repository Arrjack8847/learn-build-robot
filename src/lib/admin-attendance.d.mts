export type AttendanceStatus="booked"|"attended"|"checked-out"|"no-show"|"excused"|"held-unpaid";
export type AttendanceRead={action:"attendance";day:string;page:number;filter:"all"|AttendanceStatus};
export type AttendanceWrite={action:"mark-attendance"|"check-out";bookingId:string;revision:string;requestId:string;reason:string};
export type AttendanceRow={bookingId:string;studentId:string;revision:string;startAt:number;endAt:number;status:AttendanceStatus;checkInAt:number|null;checkOutAt:number|null;checkInMethod:string|null;codeStatus:string|null};
export type AttendanceResult={ok:true;status:"ADMIN_ATTENDANCE";day:string;page:number;total:number;observedAt:number;canRecord:boolean;items:AttendanceRow[]};
export function validAdminAttendanceCommand(x:unknown):x is AttendanceRead|AttendanceWrite;
export function validAdminAttendanceResponse(c:unknown,x:unknown):boolean;
export function adminAttendance(c:AttendanceRead|AttendanceWrite,request?:typeof fetch,signal?:AbortSignal):Promise<AttendanceResult|{ok:true;status:"ATTENDANCE_RECORDED";bookingId:string;revision:string}|{ok:false;status:string}>;
