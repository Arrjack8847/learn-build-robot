import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedEmailQuota,verifySharedEmailPermit} from './shared-email-quota.mjs';
import {createAuthCrypto} from '../parent-auth/secure-auth-transport.mjs';
import {reserveIntegratedEmail} from '../parent-auth/preview-email-budget.mjs';
const key=n=>Array.from({length:32},(_,i)=>(i+n).toString(16).padStart(2,'0')).join('');
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-protected-cloud-review',VERCEL_URL:'review.example.vercel.app',WIX_DEV_SITE_ID:'09d613aa-3a95-42ff-9ee3-2aa0c706c447',WIX_DEV_DATA_API_KEY:'fixture',PARENT_AUTH_SECRET:key(0),V2_REVIEW_BRIDGE_KEY:key(32),V2_WIX_RELEASE_REVISION:'a'.repeat(40),V2_SHARED_PROVIDER_QUOTA_ACCEPTED:'1'};
const now=1796280000000,email='qa@example.invalid',challengeId='b'.repeat(32),headers={host:env.VERCEL_URL,origin:'https://'+env.VERCEL_URL,'sec-fetch-site':'same-origin'};
const input={email,challengeId,headers,method:'POST'};
function fixture(){
 const rows=new Map(),calls=[];let lost=false;
 const store={async get(c,id){return structuredClone(rows.get(id)??null)},async insert(c,id,d){if(rows.has(id))return false;rows.set(id,structuredClone(d));return true},async replaceIfVersion(c,id,e,d){if(rows.get(id)?.stateVersion!==e)return false;rows.set(id,structuredClone(d));return true}};
 const request=async(url,init)=>{
  calls.push({url,method:init.method});const u=new URL(url),id=u.pathname.split('/').at(-1),reply=(data,status=200)=>new Response(JSON.stringify(data),{status});
  assert.equal(u.origin,'https://www.wixapis.com');
  const wrap=(id,data)=>({dataItem:{id,dataCollectionId:'SandboxBillingState',data}});
  if(init.method==='GET')return rows.has(id)?reply(wrap(id,rows.get(id))):reply({},404);
  const b=JSON.parse(init.body);assert.equal(b.dataCollectionId,'SandboxBillingState');const i=b.dataItem.id,d=b.dataItem.data;
  const won=init.method==='POST'?await store.insert(b.dataCollectionId,i,d):await store.replaceIfVersion(b.dataCollectionId,i,b.condition.filter.stateVersion.$eq,d);
  if(!won)return init.method==='POST'?reply({},409):reply({details:{applicationError:{code:'WDE0193'}}},428);
  if(lost)throw Error('LOST_ACK');return reply(wrap(i,d));
 };
 const make=(extra={})=>createSharedEmailQuota({env,request,clock:()=>now,resolvePersistedChallenge:async({email,challengeId})=>({verified:true,email,challengeId,expiresAt:now+300000}),...extra});
 return {rows,calls,store,make,lose:()=>{lost=true}};
}
test('legacy sender and new broker contend on identical global and recipient rows',async()=>{
 const f=fixture();const crypto=createAuthCrypto(env);
 assert.equal(await reserveIntegratedEmail({store:f.store,crypto,clock:{now:()=>now},email}),null);
 assert.equal(await f.make().reserve(input),null);
 const legacyId='qa-j12-email-'+crypto.identityDigest('j12-shared-email-budget',email);
 assert.equal(f.rows.size,2);assert.ok(f.rows.has(legacyId));assert.equal(JSON.parse(f.rows.get('qa-j1-open-email-budget-v1').stateJson).hourCount,2);
});
test('shared quota permits exact challenge once under cooldown and never exposes old auth key',async()=>{
 const f=fixture(),q=f.make();const p=await q.reserve(input);assert.ok(verifySharedEmailPermit(env.V2_REVIEW_BRIDGE_KEY,p,now));assert.equal(await q.reserve(input),null);assert.ok(!JSON.stringify(p).includes(env.PARENT_AUTH_SECRET));assert.equal(verifySharedEmailPermit(env.V2_REVIEW_BRIDGE_KEY,{...p,recipient:'other@example.invalid'},now),false);
});
test('disabled or unauthorized requests never write; ambiguous CAS never grants permit',async()=>{
 const f=fixture();assert.equal(await f.make({env:{...env,V2_SHARED_PROVIDER_QUOTA_ACCEPTED:undefined}}).reserve(input),null);assert.equal(await f.make({resolvePersistedChallenge:async()=>null}).reserve(input),null);assert.equal(f.calls.length,0);f.lose();assert.equal(await f.make().reserve(input),null);assert.equal(f.rows.size,1);
});
