// A separate, server-selected CMS record per private QA authority domain.
// Only operations proven to be local to one domain may be admitted here.
import {createHmac,randomUUID} from 'node:crypto';
import {createWixRestTransport} from '../backend/wix-rest-transport.mjs';
import {composeWixRequestBridge} from '../backend/wix-service-bridge.mjs';

const collection='V2Phase2AuthorityShards';
const arrays=['attempts','students','periods','payments','outbox','rates','sessions','refunds','audit','bookings','strikes','commands','waitlist','offers','attendance','grants'];
const token=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value);

export async function preparePhase2WixShardAuthority({env,tenantId,allowedOperations,authorize,resolveTrustedRequest,request=fetch,clock=Date.now}={}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||!['integration/v2-phase2-wix-providers','integration/v2-phase2-consolidated'].includes(env.VERCEL_GIT_COMMIT_REF)||env.V2_LOCAL_AUTHORITY==='isolated-local-test'||env.WIX_DEV_SITE_ID!=='09d613aa-3a95-42ff-9ee3-2aa0c706c447'||!env.WIX_DEV_DATA_API_KEY?.trim())throw Error('PHASE2_PREVIEW_REQUIRED');
 if(!token(tenantId)||!Array.isArray(allowedOperations)||!allowedOperations.length||allowedOperations.some(x=>!token(x))||typeof authorize!=='function'||typeof resolveTrustedRequest!=='function'||!(/^[a-f0-9]{64,}$/.test(env.V2_PHASE2_SHARD_KEY??'')))throw Error('PHASE2_SHARD_CONFIGURATION_REQUIRED');
 // No global capacity, payment, registration, or account-uniqueness mutation
 // is valid on a tenant-local record without a separate shared reservation.
 const forbidden=/booking|waitlist|capacity|payment|checkout|registration|membership|nickname|refund|global/i;
 if(allowedOperations.some(x=>forbidden.test(x)))throw Error('CROSS_SHARD_OPERATION_DENIED');
 const operations=new Set(allowedOperations);
 const tenantDigest=createHmac('sha256',Buffer.from(env.V2_PHASE2_SHARD_KEY,'hex')).update(tenantId).digest('hex');
 const recordId='qa-v2-shard-'+tenantDigest;
 const transport=createWixRestTransport({env,recordId,collectionName:collection,tenantDigest,request,clock});
 const deadline=clock()+5000;
 try{await transport.readStrong({collection,recordId,deadline})}
 catch(error){
  if(error?.message!=='WIX_NOT_FOUND')throw error;
  const initial={schemaVersion:1,tenantDigest,stateVersion:randomUUID(),stateJson:JSON.stringify(Object.fromEntries(arrays.map(key=>[key,[]])))};
  await transport.initializeShard({collection,recordId,initial,deadline});
 }
 const scopedTransport={
  readStrong:params=>transport.readStrong(params),
  conditionalReplace:params=>transport.conditionalReplace({...params,next:{...params.next,tenantDigest}})
 };
 return composeWixRequestBridge({
  storageOptions:{transport:scopedTransport,scope:'isolated-wix-preview',collection,recordId,authorize:context=>operations.has(context.operation)&&authorize({...context,tenantId}),clock},
  resolveTrustedRequest:async request=>{
   const context=await resolveTrustedRequest(request);
   return context?.tenantId===tenantId&&operations.has(context.operation)?context:null;
  }
 });
}
