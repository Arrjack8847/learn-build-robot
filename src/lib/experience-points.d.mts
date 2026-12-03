export type XPKind="quiz"|"practical"|"final";
export type XP={policy:"verified-achievements-v1";observedAt:number;totalXP:number;achievementCount:number;breakdown:{kind:XPKind;count:number;xpPerAchievement:number;xp:number}[];recent:{kind:XPKind;projectId:string;level:number|null;at:number;xp:number}[]};
export function validXP(x:unknown):x is XP;
export function validAdminXPCommand(c:unknown):boolean;
export function validAdminXPResponse(c:unknown,r:unknown):boolean;
export function adminXP(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_STUDENT_XP";accountId:string;xp:XP}|{ok:false;status:string}>;
