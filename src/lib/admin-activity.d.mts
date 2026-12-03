export type ActivityCategory="all"|"booking"|"attendance"|"checkin"|"learning"|"finance"|"centre"|"academic"|"recovery";
export const ACTIVITY_CATEGORIES:ActivityCategory[];
export type ActivityCommand={action:"admin-activity";page:number;category:ActivityCategory;days:7|30|90;nickname:string};
export type ActivityEvent={id:string;category:Exclude<ActivityCategory,"all">;action:string;at:number;staffId:string|null;subject:string;evidence:"recorded"|"latest-only"|"legacy-unattributed"};
export type ActivityResult={ok:true;status:"ADMIN_ACTIVITY";page:number;total:number;days:7|30|90;category:ActivityCategory;nickname:string;observedAt:number;items:ActivityEvent[]};
export function validActivityCommand(x:unknown):boolean;
export function validActivityResponse(c:unknown,r:unknown):boolean;
export function adminActivity(c:ActivityCommand,request?:typeof fetch,signal?:AbortSignal):Promise<ActivityResult|{ok:false;status:string}>;
