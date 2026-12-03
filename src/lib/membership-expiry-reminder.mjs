// N3: project reminders from the verified Wix membership snapshot, never from the browser clock.
import {validMembershipSnapshot} from "./student-auth-wix.mjs";
export const EXPIRY_WINDOW_DAYS=7;
export function membershipExpiryReminder(m){
 if(!validMembershipSnapshot(m))return null;
 if(m.status==="not_enrolled"||m.status==="active"&&m.remainingDays>EXPIRY_WINDOW_DAYS)return null;
 return {kind:m.status==="expired"?"expired":m.remainingDays<=1?"urgent":"expiring",expiresAt:m.expiresAt,remainingDays:m.remainingDays,observedAt:m.observedAt};
}
