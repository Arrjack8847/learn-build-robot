export type BadgeKind="quiz"|"practical"|"final"|"xp";
export type Badges={policy:"verified-badges-v1";observedAt:number;earned:number;total:number;badges:{id:string;kind:BadgeKind;target:number;progress:number;unlockedAt:number|null}[]};
export const BADGES:ReadonlyArray<{id:string;kind:BadgeKind;target:number;title:string;icon:string}>;
export function validBadges(x:unknown):x is Badges;
export function validAdminBadgesCommand(c:unknown):boolean;
export function validAdminBadgesResponse(c:unknown,r:unknown):boolean;
export function adminBadges(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_STUDENT_BADGES";accountId:string;badges:Badges}|{ok:false;status:string}>;
