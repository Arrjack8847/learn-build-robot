// Server-only quota orchestration inside the authenticated browser request's Vercel invocation.
import {reviewHold} from './protected-cloud-review-policy.mjs';
import {verifyOtpHandoff} from './otp-handoff-wire.mjs';
import {createSharedEmailQuota} from './shared-email-quota.mjs';
import {validPreviewEmail} from '../parent-auth/secure-auth-transport.mjs';
export async function orchestrateNativeOtp({env,headers,method,email,prepare,deliver,request=fetch,clock=Date.now}={}){
 const held={ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED'};
 if(env?.V2_SHARED_PROVIDER_QUOTA_ACCEPTED!=='1'||method!=='POST'||reviewHold({env,method,headers}).status!==503||!validPreviewEmail(email)||typeof prepare!=='function'||typeof deliver!=='function')return held;
 try{
  const prepared=await prepare({email});
  const ticket=prepared?.ticket;
  const check=()=>verifyOtpHandoff({key:env.V2_REVIEW_BRIDGE_KEY,ticket,revision:env.V2_WIX_RELEASE_REVISION,origin:'https://'+env.VERCEL_URL,email,now:clock()});
  if(prepared?.status!=='HANDOFF_READY'||!check())return held;
  const quota=createSharedEmailQuota({env,request,clock,resolvePersistedChallenge:async({email:e,challengeId})=>check()&&e===email&&challengeId===ticket.challengeId?{verified:true,email:e,challengeId,expiresAt:ticket.expiresAt}:null});
  const permit=await quota.reserve({email,challengeId:ticket.challengeId,headers,method});
  if(!permit||!check())return held;
  // Only the native endpoint decrypts the code and consumes the permit. No ticket or permit in response.
  const result=await deliver({ticket,permit});
  return result?.ok===true&&result.status==='CODE_SENT'?{ok:true,status:'CODE_SENT'}:held;
 }catch{return held}
}
