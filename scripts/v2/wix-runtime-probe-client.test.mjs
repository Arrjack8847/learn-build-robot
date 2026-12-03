import test from 'node:test';
import assert from 'node:assert/strict';
import {signProbeResult} from './cloud-probe-protocol.mjs';
import {checkWixRuntime} from './wix-runtime-probe-client.mjs';
const key=Array.from({length:32},(_,i)=>i.toString(16).padStart(2,'0')).join('');
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-protected-cloud-review',VERCEL_URL:'review.example.vercel.app',V2_REVIEW_BRIDGE_KEY:key,V2_WIX_RELEASE_REVISION:'a'.repeat(40)};
const status={wixData:true,shard:false,parentAuth:false,studentAuth:false,resend:false,hitpay:true,merchant:false};
test('protected server probe verifies signed native response but preserves business HOLD',async()=>{
 const r=await checkWixRuntime({env,request:async(url,init)=>{
  assert.equal(url,'https://designerbestemread.wixstudio.com/my-site-1/_functions/v2RuntimeProbe');assert.equal(init.redirect,'error');
  const probe=JSON.parse(init.body);return new Response(JSON.stringify(signProbeResult({key,probe,status})),{headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
 }});
 assert.equal(r.runtimeVerified,true);assert.equal(r.code,'LIVE_AUTHORITY_NOT_ACCEPTED');assert.equal(r.configuration.resend,false);assert.ok(!JSON.stringify(r).includes(key));
});
test('production, wrong branch, missing config, unsigned and wrong revision fail closed',async()=>{
 for(const e of [{...env,VERCEL_ENV:'production'},{...env,VERCEL_GIT_COMMIT_REF:'main'},{...env,V2_REVIEW_BRIDGE_KEY:undefined}]){
  let called=false;const r=await checkWixRuntime({env:e,request:async()=>{called=true;throw Error('NO_NETWORK')}});assert.equal(r.runtimeVerified,false);assert.equal(called,false);
 }
 const r=await checkWixRuntime({env,request:async()=>new Response(JSON.stringify({status,revision:'a'.repeat(40)}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})});assert.equal(r.runtimeVerified,false);
});
