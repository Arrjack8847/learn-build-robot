import {m1ProgressEnabled,openProgressReader} from "./m1-progress";
export async function readResumePosition(projectId:string,mode:"learning"|"building",maximum:number,fallback:number):Promise<number>;
export async function readResumePosition(projectId:string,mode:"learning"|"building",maximum:number,fallback:null):Promise<number|null>;
export async function readResumePosition(projectId:string,mode:"learning"|"building",maximum:number,fallback:number|null):Promise<number|null>{
 const requested=Number(new URLSearchParams(window.location.search).get("slide"));
 if(Number.isSafeInteger(requested)&&requested>=1)return Math.min(maximum,requested);
 if(!m1ProgressEnabled)return fallback;
 const read=openProgressReader();if(!read)throw Error("STUDENT_AUTH_REQUIRED");
 const reply=await read();if(!reply.ok||!reply.courses)throw Error("PROGRESS_UNAVAILABLE");
 const resume=reply.courses.find(c=>c.course==="robot")?.resumeActivity;
 return resume?.kind==="visit"&&resume.projectId===projectId&&resume.mode===mode&&typeof resume.position==="number"?Math.min(maximum,resume.position):fallback;
}
