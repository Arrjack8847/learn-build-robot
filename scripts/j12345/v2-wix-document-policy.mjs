// V2 document references only. Never fetch, copy, proxy or store PDF bytes.
const pdf=/^https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[a-z0-9_]+\.pdf$/i;
const image=/^https:\/\/static\.wixstatic\.com\/media\/[a-z0-9_]+~mv2\.(?:webp|png|jpe?g)$/i;
export const isWixPdfUrl=value=>typeof value==='string'&&pdf.test(value);
export const isWixRobotImage=value=>typeof value==='string'&&image.test(value);
const cropOK=c=>c&&['x','y','width','height'].every(k=>Number.isFinite(c[k])&&c[k]>=0&&c[k]<=1)&&c.width>0&&c.height>0&&c.x+c.width<=1.000001&&c.y+c.height<=1.000001;
export function wixReference(candidate,resolveWixPdf){
 if(typeof resolveWixPdf!=='function'||!isWixPdfUrl(candidate?.sourceUrl)||resolveWixPdf(candidate.sourceUrl,candidate.projectId,candidate.variantId)!==candidate.sourceUrl||!Number.isSafeInteger(candidate.page)||candidate.page<1||!cropOK(candidate.crop))return null;
 const ref={mode:'wix-link',url:candidate.sourceUrl,page:candidate.page,crop:{x:candidate.crop.x,y:candidate.crop.y,width:candidate.crop.width,height:candidate.crop.height},sourceLimited:candidate.sourceLimited===true};
 if(candidate.imageUrl!==null&&candidate.imageUrl!==undefined){
  if(!isWixRobotImage(candidate.imageUrl))return null;
  ref.imageUrl=candidate.imageUrl;
 }
 return ref;
}
export function safeWixReference(ref){
 if(ref?.mode!=='wix-link'||!isWixPdfUrl(ref.url)||!Number.isSafeInteger(ref.page)||ref.page<1||!cropOK(ref.crop)||(ref.imageUrl!==undefined&&!isWixRobotImage(ref.imageUrl)))return null;
 return {mode:'wix-link',url:ref.url,page:ref.page,crop:{x:ref.crop.x,y:ref.crop.y,width:ref.crop.width,height:ref.crop.height},sourceLimited:ref.sourceLimited===true,...(ref.imageUrl?{imageUrl:ref.imageUrl}:{})};
}
// Immutable approved document metadata + fresh existing academic authorization.
// The URL is publicly hosted by Wix. Authorization gates disclosure in our app,
// not the external URL itself after disclosure. No byte reads or local fallback.
export function createWixLinkReader({scope,lookupDocument,learning,resolveCourseResource,clock=Date.now}){
 if(scope!=='isolated-local-test'||typeof lookupDocument!=='function'||typeof learning?.authorizeCourse!=='function'||typeof resolveCourseResource!=='function')throw Error('REVIEWED_WIX_LINK_BINDINGS_REQUIRED');
 return async function read(actor,documentId,coursePath){
  try{
   if(typeof documentId!=='string'||!/^pdf-\d{4}$/.test(documentId)||typeof coursePath!=='string'||!/^\/projects\/[A-Za-z0-9_-]{1,128}$/.test(coursePath))return {ok:false,code:'INVALID_INPUT'};
   const d=lookupDocument(documentId);
   if(d?.id!==documentId||!isWixPdfUrl(d.url)||!Array.isArray(d.coursePaths)||!d.coursePaths.includes(coursePath))return {ok:false,code:'CONTENT_UNAVAILABLE'};
   const r=await learning.authorizeCourse(actor,coursePath,resolveCourseResource),now=clock();
   if(r?.ok!==true)return {ok:false,code:r?.code??'FORBIDDEN'};
   if(!Number.isSafeInteger(now)||!Number.isSafeInteger(r.value?.validUntil)||!Number.isSafeInteger(r.value?.serverNow)||r.value.serverNow!==r.serverNow||typeof r.version!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(r.version)||r.version==='absent'||r.value.serverNow>now||now>=r.value.validUntil)return {ok:false,code:'GRANT_EXPIRED'};
   return {ok:true,version:r.version,serverNow:r.serverNow,value:{url:d.url,validUntil:r.value.validUntil,serverNow:r.serverNow}};
  }catch{return {ok:false,code:'UNAVAILABLE'};}
 };
}
