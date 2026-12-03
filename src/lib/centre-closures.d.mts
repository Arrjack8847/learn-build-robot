export type ClosureEntry={day:string;hours:number[];reason:string};
export type CentreClosures={policy:"centre-date-closures-v1";timeZone:"Asia/Kuala_Lumpur";allowedHours:number[];entries:ClosureEntry[];revision:string|null;observedAt:number;canEdit:boolean};
export type CentreClosureCommand={action:"centre-closures"}|{action:"centre-closure-save";revision:string|null;day:string;hours:number[];reason:string}|{action:"centre-closure-remove";revision:string|null;day:string};
export function validClosureDay(x:unknown):boolean;
export function validClosedHours(x:unknown):boolean;
export function validAvailabilityClosures(rows:unknown,days:{day:string}[]):boolean;
export function validCentreClosureCommand(x:unknown):boolean;
export function validCentreClosureResponse(c:unknown,r:unknown):boolean;
export function centreClosures(c:CentreClosureCommand,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"CENTRE_CLOSURES";closures:CentreClosures}|{ok:false;status:string}>;
