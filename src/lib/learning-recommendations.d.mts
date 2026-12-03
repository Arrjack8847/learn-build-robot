export type Recommendation={kind:"learning"|"building"|"quiz"|"practical"|"final";reason:string;projectId:string|null;level:number;scorePercent:number|null;skill:string|null};
export type Recommendations={observedAt:number;currentLevel:number;courseCompleted:boolean;items:Recommendation[]};
export function validRecommendations(r:unknown):r is Recommendations;
export function recommendationHref(x:Recommendation):string;
export function validAdminRecommendationsCommand(c:unknown):boolean;
export function validAdminRecommendationsResponse(c:unknown,r:unknown):boolean;
export function adminRecommendations(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_STUDENT_RECOMMENDATIONS";accountId:string;recommendations:Recommendations}|{ok:false;status:string}>;
