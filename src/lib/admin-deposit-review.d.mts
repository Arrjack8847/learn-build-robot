export type ReviewCase={id:string;dueAt:number;depositId:string|null;paymentId:string|null;paidAt:number|null;decision:"approved"|"rejected"|null;reviewedAt:number|null;reason:string|null;canReview:boolean};
export type DepositReview={month:string;page:number;total:number;observedAt:number;canReview:boolean;items:{studentId:string;noShows:number;balance:{held:0|5000;due:0|5000};charges:{id:string;status:"dispatching"|"pending"|"settled";providerId:string|null;paymentId:string|null;createdAt:number;paidAt:number|null}[];cases:ReviewCase[]}[]};
export type DepositReviewCommand={action:"deposit-review";month:string;page:number}|{action:"deposit-review-decide";caseId:string;decision:"approved"|"rejected";reason:string};
export function validDepositReviewCommand(x:unknown):boolean;
export function validDepositReviewResponse(c:unknown,r:unknown):boolean;
export function depositReview(c:DepositReviewCommand,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"DEPOSIT_REVIEW";review:DepositReview}|{ok:true;status:"REFUND_REVIEW_RECORDED";caseId:string;decision:"approved"|"rejected"}|{ok:false;status:string}>;
