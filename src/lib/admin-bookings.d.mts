export type BookingStatus="booked"|"cancelled"|"attended"|"no-show"|"excused"|"checked-out"|"held-unpaid";
export type AdminBookingCommand={action:"bookings";day:string;page:number;filter:"all"|BookingStatus};
export type AdminBookingResult={ok:true;status:"ADMIN_BOOKINGS";day:string;page:number;observedAt:number;total:number;slots:{startAt:number;endAt:number;capacity:number;occupied:number;reserved:number;remaining:number;queued:number;open?:boolean}[];items:{bookingId:string;studentId:string;startAt:number;endAt:number;status:BookingStatus;nickname?:string|null;checkinStatus?:"issued"|"checking"|"locked"|"redeemed"|"expired"|null}[]};
export function validAdminBookingCommand(x:unknown):x is AdminBookingCommand;
export function validAdminBookingResponse(c:unknown,x:unknown):x is AdminBookingResult;
export function readAdminBookings(c:AdminBookingCommand,request?:typeof fetch,signal?:AbortSignal):Promise<AdminBookingResult|{ok:false;status:string}>;
