// Same-origin parent registration transport. Payment, proof and provider policy remain server-owned.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const codes=['UNAUTHENTICATED','FORBIDDEN','INVALID_INPUT','CONFLICT','POLICY_PENDING','PROVIDER_UNVERIFIED','RECONCILIATION_REQUIRED'];
const fields=['attemptId','status','consentVersion','amountMinor','currency','checkoutState','checkoutAllowed'];
export function registrationView(r,source,attemptId,consentVersion,action='status',isAllowedCheckoutUrl){
 const v=r?.value,withUrl=action==='checkout/open'||action==='checkout/recover';
 if(r?.ok!==true||!['verified','fixture'].includes(source)||r.source!==source||!token(r.version)||!stamp(r.serverNow)||!token(attemptId)||!token(consentVersion)||!exact(v,withUrl?[...fields,'checkoutUrl']:fields)||v.attemptId!==attemptId||v.consentVersion!==consentVersion||v.currency!=='MYR'||!['not-started','awaiting-payment','paid','complete'].includes(v.status)||!['none','reserved','accepted'].includes(v.checkoutState)||typeof v.checkoutAllowed!=='boolean')return null;
 if(v.status==='not-started'?(v.amountMinor!==null||v.checkoutState!=='none'):(!Number.isSafeInteger(v.amountMinor)||v.amountMinor<=0))return null;
 if(['paid','complete'].includes(v.status)&&v.checkoutState!=='accepted'||v.checkoutAllowed&&(action!=='status'||v.status!=='awaiting-payment'||v.checkoutState!=='none'))return null;
 if(action==='begin'&&v.status!=='awaiting-payment'||action==='checkout/reconcile'&&v.status!=='paid'||action==='complete'&&v.status!=='complete')return null;
 if(withUrl){try{const u=new URL(v.checkoutUrl);if(v.status!=='awaiting-payment'||v.checkoutState!=='accepted'||typeof v.checkoutUrl!=='string'||v.checkoutUrl.length>2048||v.checkoutUrl!==v.checkoutUrl.trim()||u.protocol!=='https:'||u.username||u.password||u.hash||typeof isAllowedCheckoutUrl!=='function'||isAllowedCheckoutUrl(v.checkoutUrl)!==true)return null;}catch{return null;}}
 return {source,version:r.version,serverNow:r.serverNow,...Object.fromEntries(fields.map(k=>[k,v[k]])),...(withUrl?{checkoutUrl:v.checkoutUrl}:{})};
}
export function createRegistrationClient({fetcher=globalThis.fetch,mode='verified',attemptId,consentVersion,isAllowedCheckoutUrl}={}){
 if(!token(attemptId)||!token(consentVersion)||typeof fetcher!=='function'||(mode!=='verified'&&(mode!=='isolated-fixture'||fetcher===globalThis.fetch)))throw Error('INVALID_SCOPE');
 const source=mode==='isolated-fixture'?'fixture':'verified';let pending=false;
 async function request(action,input,signal){
  if(pending||signal?.aborted)throw Error('RECONCILIATION_REQUIRED');pending=true;
  try{const response=await fetcher('/api/v2/parent/registration/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json','Content-Type':'application/json','X-STEM-Parent-Auth':'1'},body:JSON.stringify(input),signal});
   if(signal?.aborted||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('RECONCILIATION_REQUIRED');const r=await response.json();
   if(signal?.aborted||!r||typeof r.ok!=='boolean'||!token(r.requestId)||!stamp(r.serverNow))throw Error('RECONCILIATION_REQUIRED');
   if(!r.ok){if(!response.ok&&codes.includes(r.code))throw Error(r.code);throw Error('RECONCILIATION_REQUIRED');}
   const v=response.ok&&registrationView(r,source,attemptId,consentVersion,action,isAllowedCheckoutUrl);if(!v)throw Error('RECONCILIATION_REQUIRED');return v;
  }catch(e){if(codes.includes(e?.message))throw e;throw Error('RECONCILIATION_REQUIRED');}finally{pending=false;}
 }
 async function act(action,view,details,signal){
  if(view?.source!==source||view?.attemptId!==attemptId||view?.consentVersion!==consentVersion||!token(view?.version))throw Error('FORBIDDEN');
  const awaiting=view.status==='awaiting-payment',allowed=action==='begin'?view.status==='not-started':action==='checkout/open'?awaiting&&view.checkoutState==='none'&&view.checkoutAllowed===true:action==='checkout/recover'?awaiting&&['reserved','accepted'].includes(view.checkoutState):action==='checkout/reconcile'?awaiting&&view.checkoutState==='accepted':action==='complete'?view.status==='paid':false;
  if(!allowed)throw Error('CONFLICT');
  if(action==='complete'&&(!exact(details,['fullName','dob','nickname','pin'])||typeof details.fullName!=='string'||!details.fullName.trim()||details.fullName.length>160||typeof details.nickname!=='string'||!details.nickname.trim()||details.nickname.length>80||typeof details.dob!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(details.dob)||typeof details.pin!=='string'||!/^\d{6}$/.test(details.pin)))throw Error('INVALID_INPUT');
  if(action!=='complete'&&details!==undefined)throw Error('INVALID_INPUT');
  return request(action,{attemptId,expectedVersion:view.version,...(action==='complete'?details:{})},signal);
 }
 return {status:signal=>request('status',{attemptId},signal),act};
}
