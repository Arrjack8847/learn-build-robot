export type InstructorProfile={id:string;name:string;role:"lead"|"assistant";active:boolean;week:number[][]};
export type InstructorAssignment={day:string;hour:number;instructorId:string};
export type InstructorRoster={policy:"qa-instructor-roster-v1";timeZone:"Asia/Kuala_Lumpur";allowedHours:number[];revision:string|null;observedAt:number;canEdit:boolean;profiles:InstructorProfile[];assignments:InstructorAssignment[]};
export type InstructorCommand={action:"instructors"}|({action:"instructor-save";revision:string|null;id:string|null}&Omit<InstructorProfile,"id">)|({action:"instructor-assign";revision:string|null}&InstructorAssignment)|{action:"instructor-unassign";revision:string|null;day:string;hour:number};
export function validInstructorCommand(x:unknown):boolean;
export function validInstructorResponse(c:unknown,r:unknown):boolean;
export function instructors(c:InstructorCommand,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"INSTRUCTORS";roster:InstructorRoster}|{ok:false;status:string}>;
