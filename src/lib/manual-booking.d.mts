export const HOURS:number[];
export type ManualContext={ok:true;status:"MANUAL_BOOKING_CONTEXT";student:{accountId:string;nickname:string;registeredAt:number};membershipStatus:"active"|"expired"|"not_enrolled";expiresAt:number|null;observedAt:number;bookings:{bookingId:string;revision:string;day:string;startAt:number;endAt:number;canReschedule:boolean}[]};
export type ManualBookingCommand={action:"manual-booking-context";nickname:string}|({action:"manual-booking-create"}&ManualTarget)|({action:"manual-booking-reschedule";bookingId:string;revision:string}&ManualTarget);
type ManualTarget={nickname:string;day:string;hour:number;requestId:string;reason:string};
export type ManualMutation=Exclude<ManualBookingCommand,{action:"manual-booking-context"}>;
export function validManualBookingCommand(c:unknown):boolean;
export function validManualBookingResponse(c:unknown,r:unknown):boolean;
export function manualBooking(c:ManualBookingCommand,request?:typeof fetch,signal?:AbortSignal):Promise<ManualContext|{ok:true;status:"ALREADY_COMMITTED";booking:{bookingId:string;day:string;startAt:number;endAt:number;activity:"robotics";bookingStatus:string}}|{ok:false;status:string}>;
