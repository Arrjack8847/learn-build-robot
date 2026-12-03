// Internal provisional server adapter; not public DTOs or HTTP routes.
export type Result<T extends object = {}> = ({ok:true}&T)|{ok:false;error:string};
export type AttemptView = {attemptId:string;status:'awaiting-payment'|'paid'|'complete'};
export type StudentPrincipal = {id:string;role:'student';version:string};
export type ParentProof = {attemptId:string;parentId:string;studentId:string;consentVersion:string;verified:true;expiresAt:number};
export type RegistrationFence = object;
export type PaymentObservation = {environment:'sandbox';kind:'manual-membership';authenticated:true;state:'succeeded';refundedMinor:0;currency:'MYR';providerRef:string;evidenceRef:string;paidAt:number;attemptId:string;studentId:string;parentId:string;amountMinor:number};
export interface AccountDeps {
 store:{read():Promise<{state:any;version:string|number}>;compareAndSet(version:string|number,state:any):Promise<{status:'committed'|'conflict'|'unconfirmed'}>};
 crypto:{hashPin(id:string,pin:string):Promise<string>;verifyPin(id:string,pin:string,hash:string):Promise<boolean>;rateDigest(kind:string,subject:string):string;sessionToken():string;sessionDigest(token:string):string};
 resolveParentProof(actor:unknown):Promise<ParentProof|null>;
 observePayment(attemptId:string):Promise<PaymentObservation|null>;
 clock():number;newId():string;limits:{global:number;nickname:number;windowMs:number;sessionMs:number};dummyCredential:string;
 resolvePeriod(input:{attempt:any;paidAt:number;history:any[]}):Promise<{startAt:number;endAtExclusive:number}|null>;
 resolveAdmin(actor:unknown):Promise<{id:string;permissions:string[]}|null>;
 resolveParentProofSnapshot?(actor:unknown,state:any,now:number):ParentProof|null;
 requireNicknameClaim?:boolean;
 reserveNickname?(input:{proof:ParentProof;nickname:string;operationArgs:unknown[]}):Promise<{status:string;claimId?:string}>;
}
export function createAccountService(deps:AccountDeps):{
 supportsRegistrationFence(store:AccountDeps['store']):boolean;
 beginRenewal(actor:unknown,attemptId:string):Promise<Result<{attempt:AttemptView}>>;
 begin(actor:unknown,attemptId:string,fence?:RegistrationFence):Promise<Result<{attempt:AttemptView}>>;
 resume(actor:unknown,attemptId:string,fence?:RegistrationFence):Promise<Result<{attempt:AttemptView}>>;
 reconcile(attemptId:string,fence?:RegistrationFence):Promise<Result<{paymentId:string;periodId:string}>>;
 complete(actor:unknown,input:{attemptId:string;fullName:string;dob:string;nickname:string;pin:string},fence?:RegistrationFence):Promise<Result<{attempt:AttemptView}>>;
 signIn(input:{nickname:string;pin:string}):Promise<Result<{token:string;expiresAt:number}>>;
 resolve(token:string):Promise<StudentPrincipal|null>;
 signOut(token:string):Promise<Result>;
 recover():Promise<Result>;
 requestRefund(actor:unknown,paymentId:string):Promise<Result<{refundId:string;status:string}>>;
};
