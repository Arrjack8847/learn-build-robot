export type ConsentInput={attemptId:string;consentVersion:string;accepted:true};
export function consentPayload(attempt:unknown,expectedAttemptId:string,noticeVersion:unknown,acceptedVersion:unknown,emailProofReady:unknown,initialVerification?:boolean):ConsentInput|null;
