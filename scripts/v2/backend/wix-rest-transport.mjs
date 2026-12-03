// Server-only, isolated V2 preview transport. No business-record or production access.
const SITE='09d613aa-3a95-42ff-9ee3-2aa0c706c447';
const ROOT='https://www.wixapis.com/wix-data/v2/items';
export function createWixRestTransport({env,recordId,request=fetch,clock=Date.now}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||!['integration/v2-live-wix','integration/v2-phase2-wix-providers'].includes(env.VERCEL_GIT_COMMIT_REF)||env.WIX_DEV_SITE_ID!==SITE||!env.WIX_DEV_DATA_API_KEY?.trim()||!/^qa-v2-[a-zA-Z0-9_-]{1,100}$/.test(recordId))throw Error('WIX_PREVIEW_CONFIGURATION_REQUIRED');
 const key=env.WIX_DEV_DATA_API_KEY,collectionName='V2ProviderAcceptance';
 function check(collection,id){if(collection!==collectionName||id!==recordId)throw Error('WIX_SCOPE_DENIED')}
 async function call(url,method,body,deadline,signal){
  const remaining=deadline-clock();
  if(!Number.isSafeInteger(remaining)||remaining<=0||signal?.aborted)throw Error('WIX_DEADLINE');
  const timeout=AbortSignal.timeout(Math.min(remaining,10000));
  return request(url,{method,headers:{Authorization:key,'wix-site-id':SITE,'Content-Type':'application/json',Accept:'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:signal?AbortSignal.any([signal,timeout]):timeout});
 }
 async function data(response,collection,id){
  const row=(await response.json())?.dataItem;
  if(row?.id!==id||row?.dataCollectionId!==collection||!row.data||typeof row.data!=='object')throw Error('INVALID_WIX_RESPONSE');
  return row.data;
 }
 return Object.freeze({
 async readStrong({collection,recordId:id,deadline,signal}){
  check(collection,id);
  const r=await call(ROOT+'/'+encodeURIComponent(id)+'?dataCollectionId='+encodeURIComponent(collection)+'&consistentRead=true','GET',undefined,deadline,signal);
  if(!r.ok)throw Error('WIX_READ_FAILED');
  return data(r,collection,id);
 },
 async conditionalReplace({collection,recordId:id,expected,next,deadline,signal}){
  check(collection,id);
  if(typeof expected!=='string'||!expected||typeof next?.stateVersion!=='string'||next.stateVersion===expected||next.schemaVersion!==1||typeof next.stateJson!=='string')throw Error('INVALID_WIX_MUTATION');
  try{
   const r=await call(ROOT+'/'+encodeURIComponent(id),'PUT',{dataCollectionId:collection,dataItem:{id,data:next},condition:{filter:{stateVersion:{$eq:expected}}}},deadline,signal);
   if([409,412,428].includes(r.status)){const error=await r.json().catch(()=>null);if(error?.details?.applicationError?.code==='WDE0193')return {status:'conflict'};return {status:'unconfirmed'}}
   if(!r.ok)return {status:'unconfirmed'};
   const row=await data(r,collection,id);
   return row.stateVersion===next.stateVersion&&row.schemaVersion===next.schemaVersion&&row.stateJson===next.stateJson?{status:'committed',version:row.stateVersion}:{status:'unconfirmed'};
  }catch{return {status:'unconfirmed'}}
 }
 });
}
