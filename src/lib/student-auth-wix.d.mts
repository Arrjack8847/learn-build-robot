type Reply={ok:boolean;status:string;students?:{id:string;name:string}[];student?:{id:string;name:string}};
export const STUDENT_AUTH_URL:string;
export function createDirectStudentAuth(options:{storage:Storage;request?:typeof fetch;url?:string}):(action:string,body?:object)=>Promise<Reply>;
