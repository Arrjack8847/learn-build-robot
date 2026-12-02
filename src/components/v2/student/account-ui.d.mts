// Component-only projection, not an HTTP schema. Master must supply authorized proof.
export type RecoveryView={proofId:string;source:"verified"|"fixture";state:"ready"|"pending"|"consumed"|"expired"|"review";serverNow:number;expiresAt:number};
export type NoticeView={id:string;text:string;readAt:number|null};
export function recoveryPayload(view:RecoveryView|null,expectedProofId:string,pin:string,confirmation:string,elapsed?:number,scope?:"verified"|"isolated-fixture"):{proofId:string;pin:string}|null;
export function accountError(code:unknown):string;
export function safeNotices(rows:unknown):NoticeView[]|null;
