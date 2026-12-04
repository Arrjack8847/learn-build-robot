export type CentreCapacity={policy:"centre-weekly-capacity-v1";timeZone:"Asia/Kuala_Lumpur";allowedHours:number[];maxCapacity:5|1000;week:number[][];revision:string|null;updatedAt:number|null;observedAt:number;canEdit:boolean};
export type CentreCapacityCommand={action:"centre-capacity"}|{action:"centre-capacity-save";revision:string|null;week:number[][]};
export function validCapacityWeek(x:unknown):boolean;
export function validCentreCapacityCommand(x:unknown):boolean;
export function validCentreCapacityResponse(c:unknown,r:unknown):boolean;
export function centreCapacity(c:CentreCapacityCommand,request?:typeof fetch,signal?:AbortSignal):Promise<{ok:true;status:"CENTRE_CAPACITY";capacity:CentreCapacity}|{ok:false;status:string}>;
