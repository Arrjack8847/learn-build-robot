export type ClassroomSession={id:string;day:string;startAt:number;endAt:number;openedAt:number;closedAt:number|null;staffId:string;codeGeneration:number};
export type ClassroomCapacity={limit:number;occupied:number;available:number;reserved:number;present:number;released:number;graceEndsAt:number|null};
export type ClassroomStatus={ok:true;status:"ADMIN_CLASSROOM";observedAt:number;slot:{startAt:number;endAt:number}|null;session:ClassroomSession|null;capacity?:ClassroomCapacity|null;items:{bookingId:string;studentId:string;name:string|null;status:string;checkedInAt:number|null}[]};
export type ClassroomCommand={action:"classroom-status"}|{action:"classroom-open";startAt:number}|{action:"classroom-close";sessionId:string}|{action:"classroom-issue";sessionId:string;expectedGeneration:number};
export type ClassroomReply=ClassroomStatus|{ok:true;status:"CLASSROOM_OPEN";session:ClassroomSession;code?:string;expiresAt?:number}|{ok:true;status:"CLASSROOM_CLOSED";session:ClassroomSession}|{ok:true;status:"CLASSROOM_CODE_ISSUED";session:ClassroomSession;code:string;expiresAt:number}|{ok:false;status:string};
export const classroomErrors:string[];
export function validClassroomCommand(c:unknown):boolean;
export function validClassroomResponse(c:unknown,r:unknown):boolean;
export function adminClassroom(c:ClassroomCommand,request?:typeof fetch,signal?:AbortSignal):Promise<ClassroomReply>;
