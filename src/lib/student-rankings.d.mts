export type RankingStatus={approved:boolean;optedIn:boolean};
export type Rankings={scope:"g3-fictional-qa-only-v1";observedAt:number;ownNickname:string;entries:{nickname:string;xp:number;rank:number}[]};
export type AdminRankingCommand={action:"ranking-approval";accountId:string}|{action:"ranking-set-approval";accountId:string;approved:boolean};
export function validRankingStatus(r:unknown):boolean;
export function validRankings(r:unknown):boolean;
export function validAdminRankingCommand(c:unknown):boolean;
export function validAdminRankingResponse(c:unknown,r:unknown):boolean;
export function adminRanking(c:AdminRankingCommand,request?:typeof fetch,signal?:AbortSignal):Promise<({ok:true;status:"ADMIN_RANKING_APPROVAL";accountId:string;canManage:boolean}&RankingStatus)|{ok:false;status:string}>;
