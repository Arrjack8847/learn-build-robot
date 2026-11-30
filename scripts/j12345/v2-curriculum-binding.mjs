// Server-only binding of an explicitly approved assignment to the existing source catalog.
import {createHash} from "node:crypto";
import {wixReference} from "./v2-wix-document-policy.mjs";
const token=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const text=x=>typeof x==="string"&&x.trim().length>0;
const privatePdf=x=>typeof x==="string"&&/^\/api\/dev\/j5\/pdf\/pdf-\d{4}$/.test(x);
const crop=x=>x&&["x","y","width","height"].every(k=>Number.isFinite(x[k])&&x[k]>=0&&x[k]<=1)&&x.width>0&&x.height>0&&x.x+x.width<=1.000001&&x.y+x.height<=1.000001;
// Exact owner-registered release inventory; changes require reviewed curriculum migration.
export const REGISTERED_VARIANT_COUNTS=Object.freeze([60,60,42,50,45,41]);
const variantKey=(l,p,v)=>"variant-"+createHash("sha256").update(JSON.stringify([l,p,v])).digest("hex");
// No automatic curriculum approval, no guessed completion requirements, no public URL fallback.
export function bindExistingCurriculum(assignment,{getProject,resolveQuiz,resolveCandidates,resolvePrivatePdf,resolveWixPdf,documentMode="wix-link",requireRegisteredInventory=false}){
 if(!["wix-link","legacy-private"].includes(documentMode)||(documentMode==="wix-link"?typeof resolveWixPdf!=="function":typeof resolvePrivatePdf!=="function"))return null;
 if(assignment?.approved!==true||!token(assignment.version)||!Array.isArray(assignment.levels)||assignment.levels.length!==6)return null;
 const levels=[];
 for(let l=1;l<=6;l++){
  const rows=assignment.levels.filter(x=>x.level===l),row=rows[0];
  if(rows.length!==1||!token(row.version)||!text(row.title)||!Array.isArray(row.activities)||!row.activities.length)return null;
  const ids=new Set(),activities=[];
  for(const a of row.activities){
   if(!token(a.id)||ids.has(a.id)||!token(a.projectId)||!["learning","building","quiz"].includes(a.mode)||getProject(a.projectId)?.level!==l)return null;
   ids.add(a.id);
   if(a.mode==="quiz"){
    const bank=resolveQuiz(a.projectId,l);
    if(!Array.isArray(bank)||bank.length<5||new Set(bank.map(q=>q.id)).size!==bank.length||bank.some(q=>!token(q.id)||!text(q.prompt)||!Array.isArray(q.choices)||q.choices.length!==4||!q.choices.every(text)||!Number.isInteger(q.correctIndex)||q.correctIndex<0||q.correctIndex>3||!text(q.explanation)))return null;
    activities.push({id:a.id,projectId:a.projectId,mode:a.mode,questions:structuredClone(bank)});
   }else{
    if(!Number.isSafeInteger(a.maxPosition)||a.maxPosition<1)return null;
    activities.push({id:a.id,projectId:a.projectId,mode:a.mode,maxPosition:a.maxPosition});
   }
  }
  if(!["learning","building","quiz"].every(m=>activities.some(a=>a.mode===m)))return null;
  const pool=resolveCandidates(l,row.finalBuildRequirement);
  if(!Array.isArray(pool)||!pool.length||(requireRegisteredInventory&&pool.length!==REGISTERED_VARIANT_COUNTS[l-1]))return null;
  const variants=[],keys=new Set();
  for(const v of pool){
   if(!token(v.projectId)||!text(v.variantId)||!text(v.title)||!Number.isInteger(v.page)||v.page<1||!crop(v.crop))return null;
   let reference;
   if(documentMode==="wix-link"){reference=wixReference(v,resolveWixPdf);if(!reference)return null;}
   else {const url=resolvePrivatePdf(v.sourceUrl,v.projectId,v.variantId);if(!privatePdf(url))return null;reference={url,page:v.page,crop:{...v.crop},sourceLimited:v.sourceLimited===true};}
   const id=variantKey(l,v.projectId,v.variantId);
   if(keys.has(id))return null;keys.add(id);
   // Preserve exact source IDs, approved Wix link, page/crop and available robot image. Legacy private fixture mode is explicit only.
   variants.push({id,registered:true,projectId:v.projectId,sourceVariantId:v.variantId,title:v.title,reference});
  }
  levels.push({level:l,title:row.title,version:row.version,approved:true,activities,variants});
 }
 return {version:assignment.version,levels};
}
// Source-to-private-ID mapping is server-only. This locates inventory records,
// not verified storage: the existing PDF transport must still verify bytes and access.
// A grouped Final Build project can contain a separately registered variant project.
export function createRegisteredPdfResolver(inventory){
 if(inventory?.schema!==1||!Array.isArray(inventory.documents))throw Error("INVALID_PDF_INVENTORY");
 const normalize=value=>{
  if(typeof value!=="string")return null;
  // Exact registered HTTPS origin and media path; query parameters do not select another media object.
  const match=/^(https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[a-zA-Z0-9_]+\.pdf)(?:\?[^#\s]*)?$/.exec(value);
  return match?.[1]??null;
 };
 const docs=inventory.documents.map(d=>({id:d.id,source:normalize(d.legacyUrl),kind:d.kind,projects:Array.isArray(d.projectIds)?[...d.projectIds]:[]}));
 if(docs.some(d=>!/^pdf-\d{4}$/.test(d.id))||new Set(docs.map(d=>d.id)).size!==docs.length)throw Error("INVALID_PDF_INVENTORY");
 return (source,projectId,variantId)=>{
  const url=normalize(source);if(!url||!token(projectId)||!text(variantId))return null;
  const rows=docs.filter(d=>d.source===url);
  if(rows.length!==1)return null;
  const d=rows[0];
  if(d.kind!=="course"||!d.projects.length||!d.projects.every(token)||(!d.projects.includes(projectId)&&!d.projects.includes(variantId)))return null;
  return "/api/dev/j5/pdf/"+d.id;
 };
}

// Strict identity association for the owner-approved Wix links. No media retrieval.
export function createRegisteredWixResolver(inventory){
 const locate=createRegisteredPdfResolver(inventory);
 return (source,projectId,variantId)=>typeof source==="string"&&locate(source,projectId,variantId)&&!source.includes("?")?source:null;
}
