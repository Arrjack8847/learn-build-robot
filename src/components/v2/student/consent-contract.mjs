// Match Agent 3 recordConsent input; local checks do not establish parent proof.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
export function consentPayload(attempt,expectedAttemptId,noticeVersion,acceptedVersion,emailProofReady,initialVerification=false){
 if(!token(expectedAttemptId)||!token(noticeVersion)||acceptedVersion!==noticeVersion||emailProofReady!==true)return null;
 if(attempt===null){if(initialVerification!==true)return null;}
 else if(attempt?.id!==expectedAttemptId||attempt.source!=='verified'||attempt.state!=='open'||attempt.consent!=='pending'||attempt.payment!=='unpaid')return null;
 return {attemptId:expectedAttemptId,consentVersion:noticeVersion,accepted:true};
}
