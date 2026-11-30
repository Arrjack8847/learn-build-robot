export type AcademicHistory={currentLevel:number;quizHistory:{attemptId:string;activityId:string;level:number;score:number;passed:boolean;submittedAt:number}[];buildHistory:{level:number;variantId:string;state:string;submittedAt:number|null}[];progress:{activityId:string;level:number;mode:string;position:number;completed:boolean}[]};
export type AcademicResume={level:number;version:string;serverNow:number;endsAt:number;activities:{activityId:string;mode:"learning"|"building"|"quiz";path:string|null;position:number;completed:boolean}[];finalBuildPath:string|null;continuePath:string|null};
export function projectAcademicHistory(reply:unknown,source:"fixture"|"verified",dashboard:unknown):AcademicHistory|null;
export function projectAcademicResume(reply:unknown,source:"fixture"|"verified",dashboard:unknown,requestedLevel:number,grantEndsAt:number):AcademicResume|null;
export function wixReferenceUrl(value:unknown):string|null;
