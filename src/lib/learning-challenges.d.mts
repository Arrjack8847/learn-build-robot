export type Challenges={policy:"optional-verified-challenges-v1";timeZone:"Asia/Kuala_Lumpur";observedAt:number;periods:{kind:"daily"|"weekly";startDay:string;endDayExclusive:string;endsAt:number}[];challenges:{id:string;period:"daily"|"weekly";kind:"achievement"|"quiz"|"practical";target:number;progress:number;completedAt:number|null}[]};
export const RULES:ReadonlyArray<readonly [string,string,string,number]>;
export function validChallenges(x:unknown):x is Challenges;
export function validAdminChallengesCommand(c:unknown):boolean;
export function validAdminChallengesResponse(c:unknown,r:unknown):boolean;
export function adminChallenges(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_STUDENT_CHALLENGES";accountId:string;challenges:Challenges}|{ok:false;status:string}>;
