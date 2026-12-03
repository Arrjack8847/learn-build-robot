export type Certificate={reference:string;kind:"level"|"course";level:number|null;completedAt:number};
export type Certificates={policy:"qa-completion-certificates-v1";environment:"fictional-qa";observedAt:number;nickname:string;completedLevels:number;courseCompleted:boolean;certificates:Certificate[]};
export function validCertificates(x:unknown):x is Certificates;
export function validAdminCertificatesCommand(c:unknown):boolean;
export function validAdminCertificatesResponse(c:unknown,r:unknown):boolean;
export function adminCertificates(accountId:string,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"ADMIN_STUDENT_CERTIFICATES";accountId:string;certificates:Certificates}|{ok:false;status:string}>;
