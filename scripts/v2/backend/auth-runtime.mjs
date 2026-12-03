// Server-only V2.1 boundary; Agent 1 owns mounting. Local isolated integration only.
import {randomUUID} from 'node:crypto';
import {createStudentAuthCrypto} from '../../student-auth/crypto.mjs';
import {createAccountService} from './account-service.mjs';
const cookieName='__Host-bsr-v2-student';
const flags='; Path=/; Secure; HttpOnly; SameSite=Strict';
const validToken=t=>typeof t==='string'&&/^[A-Za-z0-9_-]{43}$/.test(t);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const getToken=request=>{const parts=(request.headers.get('cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookieName+'='));const t=parts.length===1?parts[0].slice(cookieName.length+1):'';return validToken(t)?t:null};
const cookie=(value,age)=>`${cookieName}=${value}; Max-Age=${age}${flags}`;
const codes=new Set(['UNAUTHENTICATED','FORBIDDEN','INVALID_INPUT','CONFLICT','POLICY_PENDING','PROVIDER_UNVERIFIED','UNAVAILABLE','RECONCILIATION_REQUIRED','MEMBERSHIP_REQUIRED']);
async function readBody(request){
 if(!request.headers.get('content-type')?.startsWith('application/json')||!request.body)throw Error('INVALID_INPUT');
 const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;
 try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>1024){await reader.cancel();throw Error('INVALID_INPUT')}raw+=decoder.decode(r.value,{stream:true})}raw+=decoder.decode();return JSON.parse(raw)}finally{reader.releaseLock()}
}
async function createAuthCore({env,origin,store,clock=Date.now,limits,resolveParentProof,observePayment,resolvePeriod,resolveAdmin,initializeAcademic,resolveRecoverySnapshot,requireCheckoutReceipt=false,requireVerifiedPaymentEvent=false,resolveParentProofSnapshot,resolveDeviceSnapshot,requestMutation,deriveSessionToken,reserveNickname,requireNicknameClaim=false}){
 const crypto=createStudentAuthCrypto(env),dummyCredential=await crypto.hashPin('dummy','000000');
 const accounts=createAccountService({store,crypto,clock,newId:randomUUID,limits,resolveParentProof,observePayment,resolvePeriod,resolveAdmin,dummyCredential,initializeAcademic,resolveRecoverySnapshot,requireCheckoutReceipt,requireVerifiedPaymentEvent,resolveParentProofSnapshot,requestMutation,deriveSessionToken,reserveNickname,requireNicknameClaim});
 const resolveSnapshot=(request,state,now)=>{const t=getToken(request);if(!t||!Number.isSafeInteger(now))return null;const digest=crypto.sessionDigest(t),session=state.sessions.find(x=>x.digest===digest&&!x.revoked&&now<x.expiresAt);const student=session&&state.students.find(x=>x.id===session.studentId&&x.credentialVersion===session.credentialVersion);if(!student)return null;const deviceId=resolveDeviceSnapshot?resolveDeviceSnapshot(request,state,now,{studentId:student.id,sessionDigest:digest}):crypto.rateDigest('local-session-device',digest);return typeof deviceId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(deviceId)?{principal:{role:'student',studentId:student.id,version:student.credentialVersion},deviceId}:null};
 const resolvePrincipal=async request=>{const t=getToken(request),p=t&&await accounts.resolve(t);return p?{role:'student',studentId:p.id,version:p.version}:null};
 const readProfile=async request=>accounts.readProfile(getToken(request));
 return {accounts,resolveSnapshot,resolvePrincipal,readProfile};
}
export async function createLocalAuthRuntime({env,origin,store,clock=Date.now,limits,resolveParentProof,observePayment,resolvePeriod,resolveAdmin,initializeAcademic,resolveRecoverySnapshot,requireCheckoutReceipt=false,requireVerifiedPaymentEvent=false,resolveParentProofSnapshot}){
 if(env?.V2_LOCAL_AUTHORITY!=='isolated-local-test'||env.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||new URL(origin).origin!==origin||!origin.startsWith('https://'))throw Error('LOCAL_PREVIEW_REQUIRED');
 const {accounts,resolveSnapshot,resolvePrincipal}=await createAuthCore({env,origin,store,clock,limits,resolveParentProof,observePayment,resolvePeriod,resolveAdmin,initializeAcademic,resolveRecoverySnapshot,requireCheckoutReceipt,requireVerifiedPaymentEvent,resolveParentProofSnapshot});
 const handle=createAuthHttpHandler({accounts,origin,clock,source:'fixture'});
 return {handle,resolvePrincipal,resolveSnapshot,accounts};
}

 // Internal preview account composition; no HTTP mounting or fixture fallback.
 export async function prepareWixAuthRuntime(options){
 const {env,storage,accountRequestContext}=options;
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.V2_LOCAL_AUTHORITY==='isolated-local-test')throw Error('PREVIEW_SCOPE_REQUIRED');
 for(const name of ['resolveParentProofSnapshot','resolveRecoverySnapshot','resolveDeviceSnapshot','resolveParentProof','observePayment','resolvePeriod','resolveAdmin','initializeAcademic'])if(typeof options[name]!=='function')throw Error('DEPENDENCY_REQUIRED:'+name);
 if(options.requireCheckoutReceipt!==true||options.requireVerifiedPaymentEvent!==true)throw Error('VERIFIED_PAYMENT_POLICY_REQUIRED');
 const {createAccountRequestMutation}=await import('./wix-service-bridge.mjs');
 const {createAccountRequestResolver}=await import('./account-request-context.mjs');
 const resolveAccountMutation=options.accountRequestAuthority?.resolveAccountMutation??createAccountRequestResolver(accountRequestContext??{});
 if(typeof resolveAccountMutation!=='function'||typeof resolveAccountMutation.sessionToken!=='function')throw Error('ACCOUNT_CONTEXT_REQUIRED');
 const requestMutation=createAccountRequestMutation({storage,resolveAccountMutation});
 // Bind the global claim to a server-authorized registration operation. The
 // provider receives only the consent-derived IDs and normalized nickname.
 // Create lazily so the existing sign-in-only request scope stays unchanged.
 const reserveNickname=async ({proof,nickname,operationArgs})=>{
  const context=await resolveAccountMutation({operation:'complete-registration',args:operationArgs});
  if(!context?.identity||context.operation!=='complete-registration')return {status:'denied'};
  const {createPhase2NicknameClaims}=await import('../providers/wix-nickname-claims.mjs');
  const registration=Object.freeze({operation:'complete-registration',parentId:proof.parentId,studentId:proof.studentId,attemptId:proof.attemptId,nickname});
  const claims=createPhase2NicknameClaims({env,clock:options.clock??Date.now,resolveRegistration:async input=>input===registration?registration:null});
  return claims.reserve(registration);
 };
 return createAuthCore({...options,store:storage,requestMutation,deriveSessionToken:resolveAccountMutation.sessionToken,reserveNickname,requireNicknameClaim:true});
 }

// Compose only the student auth boundary for a single validated request. The
// injected transport remains constrained by the caller's preview configuration.
export async function prepareWixStudentAuthRequest({request,env,origin,storageOptions,clock=Date.now,...options}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.V2_LOCAL_AUTHORITY==='isolated-local-test'||!env.VERCEL_URL||origin!=='https://'+env.VERCEL_URL)throw Error('PREVIEW_SCOPE_REQUIRED');
 const url=new URL(request.url),path=url.pathname,requestId=request.headers.get('idempotency-key');
 if(url.origin!==origin||url.search||request.method!=='POST'||request.headers.get('origin')!==origin||request.headers.get('sec-fetch-site')!=='same-origin'||request.headers.get('x-stem-student-auth')!=='1'||!requestId||!/^[A-Za-z0-9_-]{1,128}$/.test(requestId)||!['/api/v2/auth/sign-in','/api/v2/auth/sign-out'].includes(path))throw Error('INVALID_AUTH_REQUEST');
 if(!/^[a-fA-F0-9]{64}$/.test(env.V2_REQUEST_AUTH_SECRET??''))throw Error('REQUEST_AUTH_SECRET_REQUIRED');
 const key=Buffer.from(env.V2_REQUEST_AUTH_SECRET,'hex');if(new Set(key).size<8||env.V2_REQUEST_AUTH_SECRET.toLowerCase()===env.STUDENT_AUTH_SECRET?.toLowerCase())throw Error('WEAK_REQUEST_AUTH_SECRET');
 const body=path.endsWith('sign-in')?await readBody(request.clone()):null;
 const {createWixAuthRequestAuthority}=await import('./wix-auth-request-authority.mjs');
 const authority=createWixAuthRequestAuthority({requestId,key,crypto:createStudentAuthCrypto(env),path,body,sessionToken:getToken(request)});
 const {createWixAdmissionStorage}=await import('./wix-request-storage.mjs');
 const storage=createWixAdmissionStorage({...storageOptions,authorize:authority.authorizeAdmission,clock});
 const runtime=await prepareWixAuthRuntime({...options,env,origin,clock,storage,accountRequestAuthority:authority});
 return Object.freeze({...runtime,handle:createAuthHttpHandler({accounts:runtime.accounts,origin,clock,source:'wix'})});
}

// Shared HTTP boundary; live callers must supply a request-scoped authorized account service.
export function createAuthHttpHandler({accounts,origin,clock=Date.now,source}){
 if(!['fixture','wix'].includes(source)||typeof clock!=='function'||typeof origin!=='string'||!origin.startsWith('https://')||new URL(origin).origin!==origin)throw Error('AUTH_HTTP_CONFIGURATION_REQUIRED');
 for(const name of ['signIn','signOut','resolve'])if(typeof accounts?.[name]!=='function')throw Error('AUTH_HTTP_DEPENDENCY_REQUIRED');
 return async function handle(request){
  const requestId=randomUUID(),now=clock();
  const response=(status,body,setCookie)=>{const h=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});if(setCookie)h.set('Set-Cookie',setCookie);return new Response(JSON.stringify({...body,requestId,serverNow:now}),{status,headers:h})};
  const refuse=(status,code)=>response(status,{ok:false,code});
  const failure=r=>{const code=codes.has(r.error)?r.error:'INVALID_INPUT';return refuse(code==='UNAUTHENTICATED'?401:code==='FORBIDDEN'?403:code==='INVALID_INPUT'?400:code==='CONFLICT'?409:503,code)};
  const url=new URL(request.url);
  if(url.origin!==origin||url.search||request.method!=='POST'||request.headers.get('origin')!==origin||request.headers.get('sec-fetch-site')!=='same-origin'||request.headers.get('x-stem-student-auth')!=='1')return refuse(403,'FORBIDDEN');
  try{
   if(url.pathname==='/api/v2/auth/sign-in'){
    let body;try{body=await readBody(request)}catch{return refuse(400,'INVALID_INPUT')}
    if(!exact(body,['nickname','pin'])||typeof body.nickname!=='string'||typeof body.pin!=='string'||!/^\d{6}$/.test(body.pin))return refuse(400,'INVALID_INPUT');
    const old=getToken(request),result=await accounts.signIn(body);if(!result.ok)return failure(result);
    if(!validToken(result.token))return refuse(503,'UNAVAILABLE');
    if(old&&old!==result.token&&await accounts.resolve(old)){const revoked=await accounts.signOut(old);if(!revoked.ok){await accounts.signOut(result.token);return refuse(503,'RECONCILIATION_REQUIRED')}}
    const p=await accounts.resolve(result.token);if(!p){await accounts.signOut(result.token);return refuse(503,'RECONCILIATION_REQUIRED')}
    const age=Math.floor((result.expiresAt-clock())/1000);if(age<1){await accounts.signOut(result.token);return refuse(503,'UNAVAILABLE')}
    return response(200,{ok:true,value:{status:'signed-in'},version:p.version,source:source==='wix'?'verified':source},cookie(result.token,age));
   }
   if(url.pathname==='/api/v2/auth/sign-out'){
    const t=getToken(request);if(!t)return refuse(401,'UNAUTHENTICATED');const p=await accounts.resolve(t);if(!p)return refuse(401,'UNAUTHENTICATED');const result=await accounts.signOut(t);if(!result.ok)return failure(result);
    return response(200,{ok:true,value:{status:'signed-out'},version:p.version,source:source==='wix'?'verified':source},cookie('',0));
   }
   return refuse(404,'UNAVAILABLE');
  }catch{return refuse(503,'UNAVAILABLE')}
 }
}

 // Construct a fresh authorized runtime for each validated HTTP request.
 export function createWixAuthHttpRuntime({env,origin,clock=Date.now,resolveRequestContext,...options}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.V2_LOCAL_AUTHORITY==='isolated-local-test'||!env.VERCEL_URL||origin!=='https://'+env.VERCEL_URL||typeof resolveRequestContext!=='function')throw Error('PREVIEW_SCOPE_REQUIRED');
 return async function handle(request){
 const deny=(status,code)=>new Response(JSON.stringify({ok:false,code,requestId:randomUUID(),serverNow:clock()}),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const url=new URL(request.url);
 if(url.origin!==origin||url.search||request.method!=='POST'||request.headers.get('origin')!==origin||request.headers.get('sec-fetch-site')!=='same-origin'||request.headers.get('x-stem-student-auth')!=='1')return deny(403,'FORBIDDEN');
 if(!['/api/v2/auth/sign-in','/api/v2/auth/sign-out'].includes(url.pathname))return deny(404,'UNAVAILABLE');
 try{
 const context=await resolveRequestContext({request,path:url.pathname});
 if(!context)return deny(403,'FORBIDDEN');
 const runtime=await prepareWixAuthRuntime({...options,env,origin,clock,accountRequestContext:context});
 return await createAuthHttpHandler({accounts:runtime.accounts,origin,clock,source:'wix'})(request);
 }catch{return deny(503,'UNAVAILABLE')}
 };
 }
