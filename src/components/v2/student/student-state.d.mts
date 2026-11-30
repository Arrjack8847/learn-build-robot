// Agent-local adapter shape, not a frozen shared API or authorization mechanism.
export type StudentTransportMode = "verified" | "isolated-fixture";
export function studentSourceMatches(source:unknown,mode?:StudentTransportMode):boolean;
export type Source = "fixture" | "verified";
export type Membership = "active" | "expired" | "suspended" | "pending" | "unavailable";
export type Grant = "none" | "expired" | "authorized" | "active" | "other-device" | "policy-pending";
export interface ViewBoundary {studentId:string;source:Source;membership:Membership;grant:Grant;bookingPolicy:"ready"|"pending";serverNow:number}
export interface Offer {studentId:string;status:"offered"|"waiting"|"expired";expiresAt:number|null}
export interface Attempt {id:string;source:Source;state:"open"|"complete"|"expired"|"review";consent:"verified"|"pending";payment:"verified"|"pending"|"unpaid"}
export function learningAction(view:ViewBoundary|null,expectedStudentId:string,mode?:StudentTransportMode):"unavailable"|"membership"|"pending"|"book"|"device"|"fixture"|"start"|"continue";
export function bookingAction(view:ViewBoundary|null,expectedStudentId:string,offer?:Offer,mode?:StudentTransportMode):boolean;
export function registrationStep(attempt:Attempt|null,expectedAttemptId:string):"unavailable"|"expired"|"review"|"consent"|"payment-pending"|"payment"|"fixture"|"complete"|"student-details";
export function credentials(nickname:string,pin:string):{nickname:string;pin:string}|null;
