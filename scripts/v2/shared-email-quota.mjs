// Server-only shared legacy QA quota. Existing parent key never leaves Vercel.
// No HTTP route, no email send, no automatic quota reset or migration.
import {createAuthCrypto,validPreviewEmail} from '../parent-auth/secure-auth-transport.mjs';
import {reserveIntegratedEmail} from '../parent-auth/preview-email-budget.mjs';
import {createHmac, timingSafeEqual} from 'node:crypto';
import {branch,reviewHold} from './protected-cloud-review-policy.mjs';
const site='09d613aa-3a95-42ff-9ee3-2aa0c706c447',collection='SandboxBillingState',globalId='qa-j1-open-email-budget-v1',root='https://www.wixapis.com/wix-data/v2/items';
const hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[a-f0-9]+$/.test(x);
const keyOK=k=>hex(k,64)&&new Set(Buffer.from(k,'hex')).size>=16;
const validVersion=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const permitMac=(key,p)=>createHmac('sha256',Buffer.from(key,'hex')).update(JSON.stringify(['v2-shared-email-quota-v1',site,p.revision,p.origin,p.challengeId,p.recipient,p.expiresAt])).digest('hex');
export function verifySharedEmailPermit(key,p,now){
 return keyOK(key)&&p&&Object.keys(p).length===6&&hex(p.revision,40)&&typeof p.origin==='string'&&hex(p.challengeId,32)&&validPreviewEmail(p.recipient)&&Number.isSafeInteger(p.expiresAt)&&now<p.expiresAt&&p.expiresAt<=now+30000&&hex(p.signature,64)&&timingSafeEqual(Buffer.from(p.signature,'hex'),Buffer.from(permitMac(key,p),'hex'));
}
export function createSharedEmailQuota({env,request=fetch,clock=Date.now,resolvePersistedChallenge}={}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.VERCEL_GIT_COMMIT_REF!==branch||env.WIX_DEV_SITE_ID!==site||typeof env.WIX_DEV_DATA_API_KEY!=='string'||!/^[!-~]+$/.test(env.WIX_DEV_DATA_API_KEY)||!keyOK(env.PARENT_AUTH_SECRET?.toLowerCase())||!keyOK(env.V2_REVIEW_BRIDGE_KEY)||env.PARENT_AUTH_SECRET.toLowerCase()===env.V2_REVIEW_BRIDGE_KEY||!hex(env.V2_WIX_RELEASE_REVISION,40)||typeof resolvePersistedChallenge!=='function')throw Error('SHARED_EMAIL_QUOTA_NOT_CONFIGURED');
 const crypto=createAuthCrypto(env),key=env.V2_REVIEW_BRIDGE_KEY;
 // Only the exact legacy global and derived recipient rows may be accessed.
 function scopedStore(email){
  const recipientId='qa-j12-email-'+crypto.identityDigest('j12-shared-email-budget',email);
  function check(c,id){if(c!==collection||![globalId,recipientId].includes(id))throw Error('QUOTA_SCOPE_DENIED')}
  async function call(url,method,body){return request(url,{method,headers:{Authorization:env.WIX_DEV_DATA_API_KEY,'wix-site-id':site,'Content-Type':'application/json',Accept:'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)})}
  async function read(r,id){const item=(await r.json())?.dataItem;if(item?.id!==id||item.dataCollectionId!==collection||!item.data)throw Error('QUOTA_RESPONSE_UNVERIFIED');return item.data}
  function verifyData(d,id){if(d?.environment!=='sandbox-qa'||!validVersion(d.stateVersion)||typeof d.stateJson!=='string'||d.stateJson.length>2048)throw Error('INVALID_QUOTA_ROW');const v=JSON.parse(d.stateJson);if(v.kind!==(id===globalId?'j1-open-email-budget':'j12-recipient-budget'))throw Error('INVALID_QUOTA_ROW')}
  const same=(a,b)=>a.environment===b.environment&&a.stateVersion===b.stateVersion&&a.stateJson===b.stateJson;
  return {
   async get(c,id){check(c,id);const r=await call(root+'/'+id+'?dataCollectionId='+collection+'&consistentRead=true','GET');if(r.status===404)return null;if(!r.ok)throw Error('QUOTA_READ_UNCONFIRMED');const d=await read(r,id);verifyData(d,id);return d},
   async insert(c,id,next){check(c,id);verifyData(next,id);const r=await call(root,'POST',{dataCollectionId:collection,dataItem:{id,data:next}});if(r.status===409)return false;if(!r.ok||!same(await read(r,id),next))throw Error('QUOTA_WRITE_UNCONFIRMED');return true},
   async replaceIfVersion(c,id,expected,next){check(c,id);verifyData(next,id);if(!validVersion(expected)||expected===next.stateVersion)throw Error('INVALID_QUOTA_VERSION');const r=await call(root+'/'+id,'PUT',{dataCollectionId:collection,dataItem:{id,data:next},condition:{filter:{stateVersion:{$eq:expected}}}});if([409,412,428].includes(r.status)){const e=await r.json().catch(()=>null);if(e?.details?.applicationError?.code==='WDE0193')return false;throw Error('QUOTA_WRITE_UNCONFIRMED')}if(!r.ok||!same(await read(r,id),next))throw Error('QUOTA_WRITE_UNCONFIRMED');return true}
  }
 }
 return Object.freeze({async reserve({email,challengeId,headers,method}={}){
  try{
   if(env.V2_SHARED_PROVIDER_QUOTA_ACCEPTED!=='1'||method!=='POST'||reviewHold({method,headers,env}).status!==503||!validPreviewEmail(email)||!hex(challengeId,32))return null;
   const validate=async()=>{const c=await resolvePersistedChallenge({email,challengeId});return c?.verified===true&&c.email===email&&c.challengeId===challengeId&&Number.isSafeInteger(c.expiresAt)&&c.expiresAt>clock()?c:null};
   const before=await validate();if(!before)return null;
   if(await reserveIntegratedEmail({store:scopedStore(email),crypto,clock:{now:clock},email})!==null)return null;
   const after=await validate();if(!after||after.expiresAt!==before.expiresAt)return null;
   const p={revision:env.V2_WIX_RELEASE_REVISION,origin:'https://'+env.VERCEL_URL,challengeId,recipient:email,expiresAt:Math.min(clock()+30000,after.expiresAt)};
   return {...p,signature:permitMac(key,p)};
  }catch{return null}
 }});
}
