// Provider preparation only. Business-service activation remains gated by
// service-composition.mjs until all live authorization policies are accepted.
import {createWixRestTransport} from '../backend/wix-rest-transport.mjs';
import {composeWixRequestBridge} from '../backend/wix-service-bridge.mjs';

export async function preparePhase2WixAuthority({env,authorize,resolveTrustedRequest,request=fetch,clock=Date.now}={}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.VERCEL_GIT_COMMIT_REF!=='integration/v2-phase2-wix-providers')throw Error('PHASE2_PREVIEW_REQUIRED');
 const recordId=env.V2_PHASE2_PROVIDER_RECORD;
 if(typeof recordId!=='string'||!/^qa-v2-[a-zA-Z0-9_-]{1,100}$/.test(recordId)||typeof authorize!=='function'||typeof resolveTrustedRequest!=='function')throw Error('PHASE2_AUTHORITY_CONFIGURATION_REQUIRED');
 const transport=createWixRestTransport({env,recordId,request,clock});
 return composeWixRequestBridge({
  storageOptions:{transport,scope:'isolated-wix-preview',collection:'V2ProviderAcceptance',recordId,authorize,clock},
  resolveTrustedRequest
 });
}
