export type LearningRow={bookingId:string;revision:string;studentId:string;bookingEnd:number;canAuthorize:boolean;status:string;startedAt:number|null;endsAt:number|null};
export type LearningRead={action:"learning-sessions";day:string;page:number};
export type LearningWrite={action:"authorize-learning"|"end-learning";bookingId:string;revision:string};
export type LearningList={ok:true;status:"ADMIN_LEARNING";day:string;page:number;total:number;observedAt:number;canManage:boolean;items:LearningRow[]};
export function validAdminLearningCommand(c:unknown):boolean;
export function validAdminLearningResponse(c:unknown,x:unknown):boolean;
export function adminLearning(c:LearningRead|LearningWrite,request?:typeof fetch,signal?:AbortSignal):Promise<LearningList|{ok:true;status:"LEARNING_AUTHORIZED"|"LEARNING_ENDED";bookingId:string}|{ok:false;status:string}>;
