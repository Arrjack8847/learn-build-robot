import {v2Fetch} from '../runtime-transport.mjs';
// Canonical parent HTTP adapter. Browser cookie handling is native; no token reads or storage.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const email=x=>typeof x==='string'&&x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)&&x===x.trim().toLowerCase();
const digits=x=>typeof x==='string'&&/^\d{6}$/.test(x);
export function createParentClient(fetcher=v2Fetch,mode='verified'){
 if(typeof fetcher!=='function'||(mode!=='verified'&&(mode!=='isolated-fixture'||fetcher===globalThis.fetch)))throw Error('INVALID_SCOPE');
 const source=mode==='isolated-fixture'?'fixture':'verified';let inFlight=false;
 async function request(action,input,validate,signal,base=''){
  if(inFlight||signal?.aborted)throw Error('RECONCILIATION_REQUIRED');inFlight=true;
  try{
   const local=mode==='verified'&&globalThis.location?.origin==='http://localhost:8000';
   const response=await fetcher('/api/v2/parent/'+base+action,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json','Content-Type':'application/json','X-STEM-Parent-Auth':'1',...(local?{'X-STEM-Request-Id':globalThis.crypto.randomUUID()}: {})},body:JSON.stringify(input),signal});
   if(signal?.aborted||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('RECONCILIATION_REQUIRED');
   const r=await response.json();if(signal?.aborted||!r||typeof r.ok!=='boolean'||!token(r.requestId)||!stamp(r.serverNow))throw Error('RECONCILIATION_REQUIRED');
   if(!r.ok){if(!response.ok&&['UNAUTHENTICATED','FORBIDDEN','INVALID_INPUT','CONFLICT','POLICY_PENDING','PROVIDER_UNVERIFIED','RATE_LIMIT'].includes(r.code))throw Error(r.code);throw Error('RECONCILIATION_REQUIRED');}
   if(!response.ok||r.source!==source||!token(r.version)||!validate(r.value,r.serverNow))throw Error('RECONCILIATION_REQUIRED');
   return {source,version:r.version,serverNow:r.serverNow,value:r.value};
  }catch(e){if(['UNAUTHENTICATED','FORBIDDEN','INVALID_INPUT','CONFLICT','POLICY_PENDING','PROVIDER_UNVERIFIED','RATE_LIMIT'].includes(e?.message))throw e;throw Error('RECONCILIATION_REQUIRED');}finally{inFlight=false;}
 }
 const status=(allowed)=>(v)=>exact(v,['status'])&&allowed.includes(v.status);
 const registrationValue=(v,now)=>{
  if(!v||typeof v!=='object'||Array.isArray(v)||!token(v.attemptId)||!token(v.consentVersion)||
   !['not-started','awaiting-payment','paid','complete'].includes(v.status)||
   !Number.isSafeInteger(v.amountMinor)&&v.amountMinor!==null||v.currency!=='MYR'||
   !['none','reserved','accepted'].includes(v.checkoutState)||typeof v.checkoutAllowed!=='boolean')return false;
  if(v.checkoutAllowed&&!(v.status==='awaiting-payment'&&v.checkoutState==='none'))return false;
  if(Object.hasOwn(v,'checkoutUrl')&&(typeof v.checkoutUrl!=='string'||v.checkoutUrl.length>2048||v.checkoutState!=='accepted'))return false;
  return true;
 };
 const registration=(action,input,signal)=>request(action,input,registrationValue,signal,'registration/');
 return {
  registrationStatus:(attemptId,signal)=>{if(!token(attemptId))throw Error('INVALID_INPUT');return registration('status',{attemptId},signal);},
  beginRegistration:(attemptId,expectedVersion,signal)=>{if(!token(attemptId)||!token(expectedVersion))throw Error('INVALID_INPUT');return registration('begin',{attemptId,expectedVersion},signal);},
  openRegistrationCheckout:(attemptId,expectedVersion,signal)=>{if(!token(attemptId)||!token(expectedVersion))throw Error('INVALID_INPUT');return registration('checkout/open',{attemptId,expectedVersion},signal);},
  recoverRegistrationCheckout:(attemptId,expectedVersion,signal)=>{if(!token(attemptId)||!token(expectedVersion))throw Error('INVALID_INPUT');return registration('checkout/recover',{attemptId,expectedVersion},signal);},
  reconcileRegistrationCheckout:(attemptId,expectedVersion,signal)=>{if(!token(attemptId)||!token(expectedVersion))throw Error('INVALID_INPUT');return registration('checkout/reconcile',{attemptId,expectedVersion},signal);},
  completeRegistration:(input,signal)=>{
   if(!exact(input,['attemptId','expectedVersion','fullName','dob','nickname','pin'])||!token(input.attemptId)||!token(input.expectedVersion)||
    typeof input.fullName!=='string'||!input.fullName.trim()||input.fullName.length>160||
    typeof input.dob!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.dob)||
    typeof input.nickname!=='string'||!input.nickname.trim()||input.nickname.length>80||!digits(input.pin))throw Error('INVALID_INPUT');
   return registration('complete',input,signal);
  },
  familyStatus:(signal)=>request('family/status',{},v=>exact(v,['status','students'])&&v.status==='FAMILY_READY'&&Array.isArray(v.students)&&v.students.length<=50&&v.students.every(s=>exact(s,['studentId','displayNickname','registrationStatus'])&&token(s.studentId)&&typeof s.displayNickname==='string'&&s.displayNickname.length<=80&&['awaiting-payment','paid','complete'].includes(s.registrationStatus)),signal),
  context:(signal)=>request('context',{},v=>exact(v,['attemptId','consentVersion','consentNotice','recoveryProofId','consentRecorded'])&&token(v.attemptId)&&token(v.consentVersion)&&typeof v.consentNotice==='string'&&!!v.consentNotice.trim()&&v.consentNotice.length<=4000&&typeof v.consentRecorded==='boolean'&&(v.recoveryProofId===null||token(v.recoveryProofId)),signal),
  requestOtp:(address,signal)=>{if(!email(address))throw Error('INVALID_INPUT');return request('otp/request',{email:address},status(['CODE_SENT']),signal);},
  verifyOtp:(address,code,signal)=>{if(!email(address)||!digits(code))throw Error('INVALID_INPUT');return request('otp/verify',{email:address,code},status(['VERIFIED']),signal);},
  status:signal=>request('status',{},status(['VERIFIED','NOT_VERIFIED']),signal),
  logout:signal=>request('logout',{},status(['SIGNED_OUT']),signal),
  consent:(input,signal)=>{if(!exact(input,['attemptId','consentVersion','accepted'])||!token(input.attemptId)||!token(input.consentVersion)||input.accepted!==true)throw Error('INVALID_INPUT');return request('consent',input,v=>exact(v,['status','attemptId','consentVersion'])&&v.status==='CONSENT_RECORDED'&&v.attemptId===input.attemptId&&v.consentVersion===input.consentVersion,signal);},
  recoveryStatus:(proofId,signal)=>{if(!token(proofId))throw Error('INVALID_INPUT');return request('recovery/status',{proofId},(v,now)=>exact(v,['proofId','state','expiresAt'])&&v.proofId===proofId&&['ready','pending','consumed','expired','review'].includes(v.state)&&stamp(v.expiresAt)&&v.expiresAt>0&&(v.state!=='ready'||v.expiresAt>now),signal);},
  recover:(input,signal)=>{if(!exact(input,['proofId','pin'])||!token(input.proofId)||!digits(input.pin))throw Error('INVALID_INPUT');return request('recovery/complete',input,status(['RECOVERY_COMMITTED']),signal);}
 };
}
