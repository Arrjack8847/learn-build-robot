// Presentation-only guards for the existing parent/account adapters.
// These are not proof issuance, authentication, or provider authorization.
const token=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=="absent";
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
export function recoveryPayload(view,expectedProofId,pin,confirmation,elapsed=0,scope="verified"){
 const expectedSource=scope==="verified"?"verified":scope==="isolated-fixture"?"fixture":null;
 if(!expectedSource||!view||view.source!==expectedSource||view.state!=="ready"||!token(expectedProofId)||view.proofId!==expectedProofId||!stamp(view.serverNow)||!stamp(view.expiresAt)||!Number.isFinite(elapsed)||elapsed<0||view.serverNow+elapsed>=view.expiresAt)return null;
 if(typeof pin!=="string"||!/^\d{6}$/.test(pin)||pin!==confirmation)return null;
 return {proofId:expectedProofId,pin};
}
export function accountError(code){
 switch(code){
  case "UNAUTHENTICATED":return "Your session is no longer confirmed. Sign in again.";
  case "CONFLICT":return "Your account changed. Refresh before trying again.";
  case "FORBIDDEN":return "This action is not authorized for this account.";
  case "POLICY_PENDING":return "This action is awaiting centre approval.";
  case "PROVIDER_UNVERIFIED":return "Provider confirmation is unavailable. Do not repeat the payment.";
  case "RECONCILIATION_REQUIRED":return "The result is unconfirmed. Check the existing request before trying again.";
  default:return "The service is unavailable. No new confirmation has been received.";
 }
}
export function safeNotices(rows){
 if(!Array.isArray(rows)||rows.some(n=>!n||!token(n.id)||typeof n.text!=="string"||!n.text.trim()||!(n.readAt===null||stamp(n.readAt)))||new Set(rows.map(n=>n.id)).size!==rows.length)return null;
 return rows.map(({id,text,readAt})=>({id,text,readAt}));
}
