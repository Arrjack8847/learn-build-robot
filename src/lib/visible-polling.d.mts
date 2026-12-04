export function startVisiblePolling(options:{poll:()=>void;interval:number;documentRef?:Document;schedule?:typeof setInterval;cancel?:typeof clearInterval}):()=>void;
