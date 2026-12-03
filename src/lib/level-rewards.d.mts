export type LevelRewards={policy:"verified-level-rewards-v1";observedAt:number;earnedCount:number;totalLevels:6;levelXP:number;xpPerLevel:100;courseCompleted:boolean;rewards:{level:number;rewardId:string;status:"earned"|"locked";earnedAt:number|null;xp:number}[]};
export function validLevelRewards(x:unknown):x is LevelRewards;
export function validAdminLevelRewardsCommand(c:unknown):boolean;
export function validAdminLevelRewardsResponse(c:unknown,r:unknown):boolean;
export function adminLevelRewards(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_STUDENT_LEVEL_REWARDS";accountId:string;rewards:LevelRewards}|{ok:false;status:string}>;
