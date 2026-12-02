export type AcademicSource='verified'|'fixture';
export type AcademicReply={ok:true;source:AcademicSource;version:string;requestId:string;serverNow:number;value:Record<string,unknown>};
export type QuizListRow={attemptId:string;activityId:string;level:number;score:number;passed:boolean;submittedAt:number};
export type QuizReview={attemptId:string;level:number;score:number;passed:boolean;questions:{id:string;prompt:string;choices:string[];selectedIndex:number;correctIndex:number;explanation:string}[]};
export function createAcademicClient(fetcher?:typeof fetch,mode?:'verified'|'isolated-fixture'):{history(signal?:AbortSignal):Promise<AcademicReply>;resume(level:number,signal?:AbortSignal):Promise<AcademicReply>;quizReview(id:string,signal?:AbortSignal):Promise<AcademicReply>;courseAccess(path:string,signal?:AbortSignal):Promise<AcademicReply>;documentAccess(path:string,id:string,signal?:AbortSignal):Promise<AcademicReply>};
export function courseFence(reply:unknown,source:AcademicSource,version:string,earliest:number,latest:number,deadline:number,elapsed?:number):{validUntil:number;serverNow:number}|null;
export function documentFence(reply:unknown,source:AcademicSource,version:string,earliest:number,latest:number,deadline:number,elapsed?:number):{validUntil:number;serverNow:number;url:string}|null;
export function projectQuizReview(reply:unknown,source:AcademicSource,listed:QuizListRow,earliest:number,latest:number):QuizReview|null;
