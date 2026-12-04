import {validLevelProgress} from "./level-progression.mjs";
import {learningIds,buildingIds,referenceIds} from "./resume-catalog.mjs";
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const learning=new Set(learningIds),building=new Set([...buildingIds,...referenceIds]);
export function validLabOverview(x){
 if(!exact(x,["ok","status","observedAt","endsAt","progression","resume"])||x.ok!==true||x.status!=="LAB_OVERVIEW"||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||!Number.isSafeInteger(x.endsAt)||x.endsAt<=x.observedAt||x.endsAt-x.observedAt>7200000||!validLevelProgress(x.progression))return false;
 const r=x.resume;if(r===null)return true;
 if(!exact(r,["projectId","mode","level","position"])||typeof r.projectId!=="string"||!["learning","building"].includes(r.mode)||!(r.mode==="learning"?learning:building).has(r.projectId))return false;
 const n=Number(/^level-([2-6])-/.exec(r.projectId)?.[1]??1);
 return r.level===n&&x.progression.levels[n-1].status!=="locked"&&(r.position===null||Number.isSafeInteger(r.position)&&r.position>=1&&r.position<=10000);
}
export function labResumeHref(r){return "/practical/"+encodeURIComponent(r.projectId)+"?mode="+r.mode+(r.position===null?"":"&slide="+r.position);}
