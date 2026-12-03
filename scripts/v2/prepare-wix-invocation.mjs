// Server-only preparation for P2.4. No HTTP dispatch or business authorization.
import {createNativeBusinessInvocation} from './native-business-invocation.mjs';
import {reviewHold} from './protected-cloud-review-policy.mjs';
export function prepareWixInvocation({env,method,headers,operation,requestId,payload,sessionCookie=null,now}={}){
 const gate=reviewHold({env,method,headers});
 if(gate.status!==503)throw Error('PROTECTED_REVIEW_REQUIRED');
 // Request ID and cookie must be supplied by the reviewed P2.4 request adapter;
 // never manufacture an idempotency ID or infer an identity from a cookie.
 return createNativeBusinessInvocation({key:env.V2_REVIEW_BRIDGE_KEY,revision:env.V2_WIX_RELEASE_REVISION,origin:'https://'+env.VERCEL_URL,method,operation,requestId,payload,sessionCookie,now});
}
