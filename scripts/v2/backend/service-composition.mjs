import {createAdmissionBoundary} from './admission-boundary.mjs';
// Server-only composition boundary. No routes, SQLite import or provider activation.


const required = (value, names) => {
  for (const name of names) if (typeof value?.[name] !== 'function') throw Error('DEPENDENCY_REQUIRED:'+name);
};
export function validateComposition({scope,env,store,authOptions,centreOptions}={}) {
  if (!['isolated-local-test','live-preview'].includes(scope) || env?.VERCEL_ENV !== 'preview' || env.VERCEL_TARGET_ENV === 'production') throw Error('PREVIEW_SCOPE_REQUIRED');
  required(store,['read','compareAndSet']);
  if (scope === 'live-preview') {
    if (env.V2_LOCAL_AUTHORITY === 'isolated-local-test') throw Error('FIXTURE_CONFIGURATION_FORBIDDEN');
    required(authOptions,['resolveParentProof','resolveParentProofSnapshot','observePayment','resolvePeriod','resolveAdmin','resolveRecoverySnapshot','initializeAcademic','resolveDeviceSnapshot']);
    required(centreOptions,['resolveAdminSnapshot','resolveCentreAdminSnapshot','projectGrant','resolveVerifiedActivityEvidence']);
    if (authOptions.requireCheckoutReceipt !== true || authOptions.requireVerifiedPaymentEvent !== true) throw Error('VERIFIED_PAYMENT_POLICY_REQUIRED');
    // Option B: admission-time expiry with atomic state-version CAS.
    required(authOptions,['resolveAdmissionAuthorization']);
    // Native Wix conditional update and consistent read acceptance remains pending.
    // A caller-supplied capability flag is not evidence of atomicity.
    throw Error('LIVE_AUTHORITY_NOT_ACCEPTED');
  }
  if (env.V2_LOCAL_AUTHORITY !== 'isolated-local-test') throw Error('LOCAL_SCOPE_REQUIRED');
  required(authOptions,['resolveParentProof','observePayment','resolvePeriod','resolveAdmin']);
  if (!centreOptions || typeof centreOptions !== 'object') throw Error('CENTRE_CONFIGURATION_REQUIRED');
}
export async function composeV2Services(options) {
  validateComposition(options);
  const {scope,env,store,origin,clock=Date.now,authOptions,centreOptions}=options;
  if (typeof clock !== 'function') throw Error('CLOCK_REQUIRED');
  // Bind the same authority instance to both runtimes; options cannot override it.
  const {createLocalAuthRuntime}=await import('./auth-runtime.mjs');
  const {createLocalCentreRuntime}=await import('./centre-runtime.mjs');
  const auth=await createLocalAuthRuntime({...authOptions,env,origin,store,clock});
  const centre=createLocalCentreRuntime({...centreOptions,scope,store,auth,clock});
  // Do not expose HTTP handlers or mount public routes from this composition.
  return Object.freeze({accounts:auth.accounts,resolvePrincipal:auth.resolvePrincipal,
    resolveSnapshot:auth.resolveSnapshot,centre,academicAuthority:centre.authority});
}

// Internal integration seam; does not activate live services or mount routes.
export function composeAdmissionAuthorization({store,clock=Date.now,maxDurationMs,resolveAdmissionAuthorization}) {
  return createAdmissionBoundary({store,clock,maxDurationMs,resolveAuthorization:resolveAdmissionAuthorization});
}

 // Prepare the request authority without enabling live business services.
 export async function prepareWixRequestAuthority({env,storageOptions,resolveTrustedRequest}={}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.V2_LOCAL_AUTHORITY==='isolated-local-test')throw Error('PREVIEW_SCOPE_REQUIRED');
 required(storageOptions,['authorize']);
 if(storageOptions.scope!=='isolated-wix-preview')throw Error('WIX_PREVIEW_SCOPE_REQUIRED');
 if(typeof resolveTrustedRequest!=='function')throw Error('TRUSTED_REQUEST_RESOLVER_REQUIRED');
 const {composeWixRequestBridge}=await import('./wix-service-bridge.mjs');
 return composeWixRequestBridge({storageOptions,resolveTrustedRequest});
 }

// Explicit isolated integration root. No live activation or fixture promotion.
export async function composeIsolatedV2Http(options){
 const {scope,env,store,origin,clock=Date.now,centreOptions,learningOptions,httpOptions,approveRequest,readDashboard,mapAdminAction}=options;
 if(scope!=='isolated-local-test'||env?.V2_LOCAL_AUTHORITY!==scope||env.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||typeof approveRequest!=='function')throw Error('LOCAL_PREVIEW_REQUIRED');
 required(store,['read','compareAndSet']);
 const {createLocalHttpBindings}=await import('./local-http-bindings.mjs');
 const {createLocalCentreRuntime}=await import('./centre-runtime.mjs');
 const {createV2LearningBindings}=await import('../../j12345/v2-learning-bindings.mjs');
 const {createV2LocalDispatcher}=await import('../local-dispatcher.mjs');
 const contracts=await import('../../../src/lib/v2/contracts.mjs');
 const http=await createLocalHttpBindings({...httpOptions,scope,env,store,origin,clock});
 const centre=createLocalCentreRuntime({...centreOptions,scope,store,auth:http.auth,clock});
 const academic=createV2LearningBindings({...learningOptions,scope,centre,contracts,clock});
 const dispatch=createV2LocalDispatcher({scope,origin,auth:http.auth,centre,learning:academic.learning,authorizeCourse:academic.authorizeCourse,readWixDocument:academic.readWixDocument,approveRequest,readDashboard,mapAdminAction,clock});
 const dispatchShared=async request=>{
  const unavailable=()=>new Response(JSON.stringify({ok:false,code:'UNAVAILABLE'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
  try{
   const url=new URL(request.url),prefix='/api/v2/';
   if(url.origin!==origin||!url.pathname.startsWith(prefix)||request.signal.aborted)return unavailable();
   const op=url.pathname.slice(prefix.length);
   let handler;
   if(op.startsWith('parent/registration/'))handler=http.handleRegistration;
   else if(op.startsWith('parent/'))handler=http.handleParent;
   else if(op==='student/notification-preferences')handler=http.handleNotificationPreferences;
   else return await dispatch(request);
   if(await approveRequest(request,op)!==true||request.signal.aborted||typeof handler!=='function')return unavailable();
   return await handler(request);
  }catch{return unavailable();}
 };
 return Object.freeze({...http,centre,academic,dispatch:dispatchShared});
}
