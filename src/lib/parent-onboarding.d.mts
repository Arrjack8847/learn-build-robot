export function submitParentEmail(email:string,request?:typeof fetch):Promise<{ok:boolean;status:string}>;
export function sendParentOtp(email:string,request?:typeof fetch):Promise<{ok:boolean;status:string}>;
export function createParentConsentSession(request?:typeof fetch):{verify:(email:string,code:string)=>Promise<{ok:boolean;status:string;noticeVersion?:string}>;consent:(accepted:boolean,noticeVersion:string)=>Promise<{ok:boolean;status:string;noticeVersion?:string}>;logout:()=>Promise<{ok:boolean;status:string}>;checkout:(create?:boolean,verify?:boolean)=>Promise<{ok:boolean;status:string;checkoutUrl?:string}>;studentDetails:(name:string,birthYear:number)=>Promise<{ok:boolean;status:string;student?:{id:string;name:string;birthYear:number}}>;enroll:(nickname:string,pin:string,confirmPin:string,expectedId:string)=>Promise<{ok:boolean;status:string;student?:{id:string;nickname:string}}>};

export function allowedSandboxCheckoutUrl(value:unknown):value is string;
