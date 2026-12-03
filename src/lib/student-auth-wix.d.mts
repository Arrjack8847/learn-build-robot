export type Reply={ok:boolean;status:string;students?:{id:string;name:string}[];student?:{id:string;name:string};courses?:CourseProgress[]};
export const STUDENT_AUTH_URL:string;
export function createDirectStudentAuth(options:{storage:Storage;request?:typeof fetch;url?:string}):(action:string,body?:object)=>Promise<Reply>;

export type ProgressEvent={kind:"visit"|"finish";projectId:string;mode:"learning"|"building"}|{kind:"quiz";projectId:string;attemptId:string;score:number};
export function captureProgressWriter(options:{storage:Storage;request?:typeof fetch;url?:string}):((event:ProgressEvent)=>Promise<Reply>)|null;

export type ReportedQuiz={attemptId:string;projectId:string;score:number;total:5;scorePercent:number;status:"reported-pass"|"reported-retry";verification:"client-reported";submittedAt:number};
export type CourseProgress={course:"robot"|"drone";available:boolean;totalLessons:number;totalProjects:number;completedLessonIds:string[];completedProjectIds:string[];currentLessonId:string;quizResults:ReportedQuiz[];completionPercent:number|null;lastActivityAt:number|null;completionTimes?:Record<string,number>;resumeActivity?:{projectId:string;mode:"learning"|"building";kind:"visit"|"finish"}|null};
export type ProgressSnapshot={student:{id:string;name:string};courses:CourseProgress[]};
export function captureProgressReader(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function captureNicknameProgressReader(options:{storage:Storage;request?:typeof fetch;url?:string}):(()=>Promise<Reply>)|null;

export function captureNicknameProgressWriter(options:{storage:Storage;request?:typeof fetch;url?:string}):((event:ProgressEvent)=>Promise<Reply>)|null;
export function captureNicknameCourseSelector(options:{storage:Storage;request?:typeof fetch;url?:string}):((course:"robot"|"drone")=>Promise<Reply>)|null;
