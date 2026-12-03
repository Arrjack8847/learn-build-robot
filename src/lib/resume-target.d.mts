import type {CourseProgress} from "./student-auth-wix.mjs";
export function resumeTarget(course:CourseProgress|undefined,projects:readonly {id:string;level?:number;number?:number}[]):{href:string;projectId?:string;mode?:"learning"|"building";kind:"resume"|"next"|"review"|"browse"}|null;
