type Reply={ok:boolean;status:string;students?:{id:string;name:string}[];student?:{id:string;name:string}};
export const STUDENT_AUTH_URL:string;
export function createDirectStudentAuth(options:{storage:Storage;request?:typeof fetch;url?:string}):(action:string,body?:object)=>Promise<Reply>;

export type ProgressEvent={kind:"visit"|"finish";projectId:string;mode:"learning"|"building"}|{kind:"quiz";projectId:string;attemptId:string;score:number};
export function captureProgressWriter(options:{storage:Storage;request?:typeof fetch;url?:string}):((event:ProgressEvent)=>Promise<Reply>)|null;
