export type Streak={policy:"verified-activity-days-v1";timeZone:"Asia/Kuala_Lumpur";observedAt:number;today:string;currentStreak:number;longestStreak:number;totalActiveDays:number;activeToday:boolean;lastActiveDay:string|null;calendar:{day:string;active:boolean}[]};
export function validStreak(x:unknown):x is Streak;
export function validAdminStreakCommand(c:unknown):boolean;
export function validAdminStreakResponse(c:unknown,r:unknown):boolean;
export function adminStreak(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_STUDENT_STREAK";accountId:string;streak:Streak}|{ok:false;status:string}>;
