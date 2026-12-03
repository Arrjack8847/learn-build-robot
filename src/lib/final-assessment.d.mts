export type FinalAttempt={attemptId:string;level:number;projectId:string;startedAt:number;deadline:number;sessionEnd:number;submittedAt:number|null;gradedAt:number|null;status:"started"|"expired"|"submitted"|"passed"|"failed";criteriaMet:number|null;criteriaTotal:number};
export type FinalRead={action:"final-assessments";accountId:string};
export type FinalGrade={action:"grade-final";accountId:string;attemptId:string;checks:boolean[]};
export function validFinalAttempt(a:unknown):a is FinalAttempt;
export function validStudentFinalResponse(body:unknown,data:unknown):boolean;
export function validAdminFinalCommand(c:unknown):boolean;
export function validAdminFinalResponse(c:unknown,x:unknown):boolean;
export function adminFinal(c:FinalRead|FinalGrade,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_FINAL_ASSESSMENTS";accountId:string;canGrade:boolean;attempts:FinalAttempt[]}|{ok:true;status:"FINAL_GRADED";attempt:FinalAttempt}|{ok:false;status:string}>;
export function finalRubric(level:number):string[];
