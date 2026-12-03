export type AdminStudent={accountId:string;nickname:string;registeredAt:number};
export type AdminStudentProfile=AdminStudent&{membershipStatus:"active"|"expired"|"not_enrolled";expiresAt:number|null;completedLessons:number;totalLessons:number;completedProjects:number;totalProjects:number;completionPercent:number;verifiedQuizAttempts:number;lastActivityAt:number|null};
export type AdminStudentCommand={action:"students";page:number;nickname:string}|{action:"student-profile";accountId:string};
export type AdminStudentResult={ok:false;status:string}|{ok:true;status:"ADMIN_STUDENTS";page:number;total:number;items:AdminStudent[]}|{ok:true;status:"ADMIN_STUDENT_PROFILE";student:AdminStudentProfile};
export function validAdminStudentCommand(value:unknown):value is AdminStudentCommand;
export function validAdminStudentResponse(command:AdminStudentCommand,value:unknown):boolean;
export function readAdminStudents(command:AdminStudentCommand,request?:typeof fetch,signal?:AbortSignal):Promise<AdminStudentResult>;
