// V2 Wix-only link delivery. Legacy private byte transport is unchanged.
const prefix='/api/dev/j5/pdf/';
const idPattern=/^pdf-\d{4}$/;
const projectPattern=/^[a-z0-9_-]{1,128}$/;
const wixPattern=/^https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[A-Za-z0-9_]+\.pdf$/;
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
export function createWixDocumentLookup(inventory){
 if(inventory?.schema!==1||!Array.isArray(inventory.documents))throw Error('INVALID_PDF_INVENTORY');
 const ids=new Set(),urls=new Map(),docs=new Map();
 for(const d of inventory.documents){
  if(!idPattern.test(d?.id??'')||ids.has(d.id))throw Error('INVALID_PDF_INVENTORY');
  ids.add(d.id);
  const url=typeof d.legacyUrl==='string'?d.legacyUrl.split('?')[0]:'';
  if(!wixPattern.test(url))continue;
  urls.set(url,(urls.get(url)??0)+1);
  if(d.kind!=='course'||!Array.isArray(d.projectIds)||!d.projectIds.length||!d.projectIds.every(p=>typeof p==='string'&&projectPattern.test(p)))continue;
  docs.set(d.id,{id:d.id,url,paths:[...new Set(d.projectIds)].map(p=>'/projects/'+p)});
 }
 return id=>{const d=docs.get(id);return d&&urls.get(d.url)===1?{...d,paths:[...d.paths]}:null;};
}
export function createV2WixPdfHttp({inventory,authorizeCourse,now=Date.now}){
 if(typeof authorizeCourse!=='function')throw Error('REVIEWED_ACADEMIC_AUTHORITY_REQUIRED');
 const lookup=createWixDocumentLookup(inventory);
 return async (request,env)=>{
  const fail=(status,extra={})=>new Response(request.method==='HEAD'?null:JSON.stringify({ok:false,code:'PDF_UNAVAILABLE'}),{status,headers:{...headers,...extra,'Content-Type':'application/json; charset=utf-8'}});
  if(env?.VERCEL_ENV!=='preview'||env?.VERCEL_TARGET_ENV==='production'||env?.J5_PRIVATE_ENABLED!=='true')return fail(404);
  if(!['GET','HEAD'].includes(request.method))return fail(405,{Allow:'GET, HEAD'});
  try{
   const url=new URL(request.url),origin=request.headers.get('origin'),site=request.headers.get('sec-fetch-site');
   if(url.protocol!=='https:'||(origin!==null&&origin!==url.origin)||(site!==null&&!['same-origin','none'].includes(site)))return fail(403);
   if(!url.pathname.startsWith(prefix)||url.search||url.hash||!idPattern.test(url.pathname.slice(prefix.length)))return fail(404);
   const doc=lookup(url.pathname.slice(prefix.length));if(!doc)return fail(404);
   for(const path of doc.paths){
    if(request.signal.aborted)return fail(403);
    const r=await authorizeCourse(request,path);
    if(r?.ok===true&&Number.isSafeInteger(r.value?.validUntil)&&r.value.validUntil>now()&&!request.signal.aborted){
     // No remote fetch, local file, cache, or PDF byte transfer. The external URL is public once revealed.
     return new Response(null,{status:303,headers:{...headers,Location:doc.url}});
    }
    if(r?.code==='UNAVAILABLE'||r?.code==='RECONCILIATION_REQUIRED')return fail(503);
   }
   return fail(403);
  }catch{return fail(503);}
 };
}
