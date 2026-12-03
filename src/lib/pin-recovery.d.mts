export type RecoveryView={nickname:string;status:"none"|"expired"|"approved"|"completed";requestId:string|null;expiresAt:number|null;observedAt:number};
export type RecoveryCommand={action:"pin-recovery-status";accountId:string}|{action:"pin-recovery-approve";accountId:string;reason:string};
export function validRecoveryView(x:unknown):x is RecoveryView;
export function validRecoveryCommand(x:unknown):boolean;
export function validRecoveryResponse(c:unknown,r:unknown):boolean;
export function adminRecovery(c:RecoveryCommand,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"PIN_RECOVERY";accountId:string;recovery:RecoveryView}|{ok:false;status:string}>;
