export type LocalPerformanceSample={action:string;ms:number;outcome:"http-ok"|"http-error"|"network-error"};
export function localPerformanceEnabled():boolean;
export function setLocalPerformanceEnabled(enabled:boolean):void;
export function readLocalPerformance():LocalPerformanceSample[];
export function clearLocalPerformance():void;
export function summarizeLocalPerformance(rows:LocalPerformanceSample[]):{action:string;count:number;medianMs:number;p95Ms:number;errors:number}[];
export function measureLocalRequest<T extends {ok:boolean}>(action:string,send:()=>Promise<T>):Promise<T>;
