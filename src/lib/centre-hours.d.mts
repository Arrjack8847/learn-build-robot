export const ALLOWED_HOURS:ReadonlyArray<number>;
export type CentreHours={policy:"centre-weekly-hours-v1";timeZone:"Asia/Kuala_Lumpur";allowedHours:number[];week:number[][];revision:string|null;updatedAt:number|null;observedAt:number;canEdit:boolean};
export type CentreHoursCommand={action:"centre-hours"}|{action:"centre-hours-save";revision:string|null;week:number[][]};
export function validOperatingWeek(x:unknown):boolean;
export function validCentreHoursCommand(x:unknown):boolean;
export function validCentreHoursResponse(c:unknown,r:unknown):boolean;
export function centreHours(c:CentreHoursCommand,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"CENTRE_HOURS";hours:CentreHours}|{ok:false;status:string}>;
