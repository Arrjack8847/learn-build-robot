export type LearningRow={bookingId:string;revision:string;studentId:string;bookingEnd:number;canAuthorize:boolean;canExtend?:boolean;status:string;startedAt:number|null;endsAt:number|null};
export type LearningRead={action:"learning-sessions";day:string;page:number};
export type LearningWrite={action:"authorize-learning"|"end-learning";bookingId:string;revision:string};
export type LearningExtension={action:"extend-learning";bookingId:string;revision:string;requestId:string;minutes:15|30|60;expectedEnd:number;reason:string};
export type LearningList={ok:true;status:"ADMIN_LEARNING";day:string;page:number;total:number;observedAt:number;canManage:boolean;items:LearningRow[]};
export function validAdminLearningCommand(c:unknown):boolean;
export function validAdminLearningResponse(c:unknown,x:unknown):boolean;
export function adminLearning(c:LearningRead|LearningWrite|LearningExtension,request?:typeof fetch,signal?:AbortSignal):Promise<LearningList|{ok:true;status:"LEARNING_AUTHORIZED"|"LEARNING_ENDED";bookingId:string}|{ok:true;status:"LEARNING_EXTENDED";bookingId:string;endsAt:number}|{ok:false;status:string}>;
