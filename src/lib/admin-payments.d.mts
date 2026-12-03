export type PaymentTransaction={reference:string;kind:"initial"|"renewal";status:"applied"|"verified-not-applied"|"checkout-pending"|"reconciliation-required"|"closed-unpaid";amountMinor:36000;currency:"MYR";providerId:string|null;paymentId:string|null;recordedAt:number;startsAt:number|null;expiresAt:number|null};
export type PaymentFamily={parentId:string;nickname:string|null;latest:PaymentTransaction|null;available:boolean};
export type PaymentFamilies={ok:true;status:"PAYMENT_FAMILIES";page:number;total:number;observedAt:number;items:PaymentFamily[]};
export type PaymentDetail={ok:true;status:"PAYMENT_FAMILY_DETAIL";observedAt:number;parentId:string;nickname:string|null;transactions:PaymentTransaction[]};
export type PaymentCommand={action:"payment-families";page:number}|{action:"payment-family-detail";parentId:string};
export function validPaymentTransaction(x:unknown):boolean;
export function validAdminPaymentCommand(x:unknown):boolean;
export function validAdminPaymentResponse(c:unknown,r:unknown):boolean;
export function adminPayments(c:PaymentCommand,request?:typeof fetch,signal?:AbortSignal):Promise<PaymentFamilies|PaymentDetail|{ok:false;status:string}>;
