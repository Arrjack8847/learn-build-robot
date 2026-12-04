export function createProgressRefreshGate(): {
 begin(passive?:boolean):number|null;
 isCurrent(id:number):boolean;
 finish(id:number):void;
 invalidate():void;
};
