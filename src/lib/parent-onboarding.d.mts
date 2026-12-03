export function submitParentEmail(email:string,request?:typeof fetch):Promise<{ok:boolean;status:string}>;
export function sendParentOtp(email:string,request?:typeof fetch):Promise<{ok:boolean;status:string}>;
