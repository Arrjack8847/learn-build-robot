export const REGISTERED_VARIANT_COUNTS:readonly [60,60,42,50,45,41];
type Dependencies={getProject:(id:string)=>{level?:number}|undefined|null;resolveQuiz:(id:string,level:number)=>readonly unknown[]|null|undefined;resolveCandidates:(level:number,requirement:unknown)=>readonly unknown[];resolvePrivatePdf:(source:string,projectId:string,variantId:string)=>string|null;requireRegisteredInventory?:boolean};
export type BoundCurriculum={version:string;levels:{level:number;title:string;version:string;approved:true;activities:{id:string;projectId:string;mode:"learning"|"building"|"quiz";maxPosition?:number;questions?:unknown[]}[];variants:{id:string;registered:true;projectId:string;sourceVariantId:string;title:string;reference:{url:string;page:number;crop:{x:number;y:number;width:number;height:number};sourceLimited:boolean}}[]}[]};
export function bindExistingCurriculum(assignment:unknown,dependencies:Dependencies):BoundCurriculum|null;

export function createRegisteredPdfResolver(inventory:unknown):(source:string,projectId:string,variantId:string)=>string|null;
