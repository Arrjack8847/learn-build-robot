export type WixReference={mode:"wix-link";url:string;page:number;crop:{x:number;y:number;width:number;height:number};sourceLimited:boolean;imageUrl?:string};
export function isWixPdfUrl(value:unknown):value is string;
export function isWixRobotImage(value:unknown):value is string;
export function safeWixReference(ref:unknown):WixReference|null;
export function wixReference(candidate:unknown,resolveWixPdf:(source:string,projectId:string,variantId:string)=>string|null):WixReference|null;
export function createWixLinkReader(config:unknown):(actor:unknown,documentId:string,coursePath:string)=>Promise<{ok:true;version:string;serverNow:number;value:{url:string;validUntil:number;serverNow:number}}|{ok:false;code:string}>;
