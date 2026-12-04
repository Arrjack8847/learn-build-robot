export const DISPLAY_TTL_MS:number;
export const PASSIVE_REFRESH_WINDOW_MS:number;
export function affectedDisplayActions(event:unknown):string[]|null;
export function createDisplayReadCache(options?:{now?:()=>number}):{
 read<T>(key:string,options:{current:()=>boolean;load:()=>Promise<T>;force?:boolean}):Promise<T|{ok:false;status:string}>;
 invalidate():void;
 expirePassive():void;
 invalidateActions(actions:string[]|null):void;
};
export function affectedFlightActions(event:unknown):string[]|null;
export function createDisplaySingleFlight():{
 read<T>(key:string,options:{current:()=>boolean;load:(stillCurrent:()=>boolean)=>Promise<T>;signal?:AbortSignal}):Promise<T|{ok:false;status:string}>;
 invalidate():void;
 invalidateActions(actions:string[]|null):void;
};
