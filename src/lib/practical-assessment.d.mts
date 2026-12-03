export type PracticalScores={assembly:number;components:number;functionality:number;explanation:number};
export type PracticalAttempt={attemptId:string;projectId:string;submittedAt:number;gradedAt:number|null;scores:PracticalScores|null;feedback:string|null;status:"submitted"|"passed"|"retry";total:number|null};
export const practicalCriteria: (keyof PracticalScores)[];
export type PracticalCommand={action:"practical-assessments";accountId:string;page:number}|{action:"grade-practical";accountId:string;attemptId:string;scores:PracticalScores;feedback:string};
export function validPracticalAttempt(a:unknown):a is PracticalAttempt;
export function validStudentPracticalResponse(body:unknown,data:unknown):boolean;
export function validAdminPracticalCommand(c:unknown):boolean;
export function validAdminPracticalResponse(c:unknown,x:unknown):boolean;
export function adminPractical(c:PracticalCommand,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_PRACTICAL_ASSESSMENTS";accountId:string;page:number;total:number;canGrade:boolean;items:PracticalAttempt[]}|{ok:true;status:"PRACTICAL_GRADED";attempt:PracticalAttempt}|{ok:false;status:string}>;
