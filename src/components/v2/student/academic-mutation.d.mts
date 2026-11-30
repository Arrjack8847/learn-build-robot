export type AcademicOperation='learning/checkpoint'|'quiz/begin'|'quiz/submit'|'final-build/begin'|'final-build/submit';
export type AcademicInput={resourceId:string;position:number}|{activityId:string}|{attemptId:string;answers:Record<string,number>}|{level:number}|{attemptId:string};
export function isAcademicOperation(op:unknown):op is AcademicOperation;
export function academicInput(op:unknown,input:unknown):AcademicInput|null;
export function academicReceipt(reply:unknown,source:'verified'|'fixture',requestId:string):boolean;
export function academicMutationAllowed(resume:unknown,path:string,op:AcademicOperation,input:unknown,expectedVersion:string):boolean;
export function admitAssessmentCourse(course:unknown,resume:unknown,path:string):boolean;
