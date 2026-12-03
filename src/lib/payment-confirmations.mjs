// N4: read-only confirmation projection; only applied, verified sandbox membership grants.
import {validMembershipHistory} from "./student-auth-wix.mjs";
export function paymentConfirmations(history){
 if(!validMembershipHistory(history))return null;
 return history.entries.slice().reverse().map(e=>({id:"membership:"+e.kind+":"+e.startsAt,kind:e.kind,recordedAt:e.recordedAt,startsAt:e.startsAt,expiresAt:e.expiresAt,amountMinor:e.amountMinor,currency:e.currency,environment:"sandbox",status:"applied"}));
}
