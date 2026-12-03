import type {MembershipSnapshot} from "./student-auth-wix.mjs";
export const EXPIRY_WINDOW_DAYS:7;
export type ExpiryReminder={kind:"expired"|"urgent"|"expiring";expiresAt:number;remainingDays:number;observedAt:number};
export function membershipExpiryReminder(m:MembershipSnapshot|null|undefined):ExpiryReminder|null;
