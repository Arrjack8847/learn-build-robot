import test from 'node:test';
import assert from 'node:assert/strict';
import {signBootstrapReceipt} from './cloud-bootstrap-wire.mjs';
import {requestNativeBootstrap} from './wix-native-bootstrap-client.mjs';
const key=Array.from({length:32},(_,i)=>i.toString(16).padStart(2,'0')).join('');
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-protected-cloud-review',VERCEL_URL:'review.example.vercel.app',V2_REVIEW_BRIDGE_KEY:key,V2_WIX_RELEASE_REVISION:'a'.repeat(40),V2_QA_BOOTSTRAP_ENABLED:'1'};
const headers={host:env.VERCEL_URL,origin:'https://'+env.VERCEL_URL,'sec-fetch-site':'same-origin',cookie:'private-fixture'};
test('explicit protected bootstrap verifies signed create-only anchor and retains business hold',async()=>{
 const r=await requestNativeBootstrap({env,method:'POST',headers,request:async(url,init)=>{
  assert.equal(url,'https://designerbestemread.wixstudio.com/my-site-1/_functions/v2QaBootstrap');
  assert.equal(init.headers.cookie,undefined);assert.ok(!init.body.includes('private-fixture')&&!init.body.includes(key));
  const envelope=JSON.parse(init.body);return new Response(JSON.stringify(signBootstrapReceipt({key,envelope,state:'existing'})),{headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
 }});
 assert.equal(r.status,503);assert.equal(r.body.namespaceVerified,true);assert.equal(r.body.code,'LIVE_AUTHORITY_NOT_ACCEPTED');
});
test('bootstrap disabled by default and invalid origin or unsigned response cannot activate it',async()=>{
 for(const c of [{env:{...env,V2_QA_BOOTSTRAP_ENABLED:undefined},method:'POST',headers},{env,method:'GET',headers},{env,method:'POST',headers:{...headers,origin:'https://wrong.invalid'}},{env:{...env,VERCEL_ENV:'production'},method:'POST',headers}]){
  let called=false;const r=await requestNativeBootstrap({...c,request:async()=>{called=true;throw Error('NO_NETWORK')}});assert.equal(called,false);assert.notEqual(r.body.namespaceVerified,true);
 }
 const r=await requestNativeBootstrap({env,method:'POST',headers,request:async()=>new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})});
 assert.equal(r.body.namespaceVerified,false);
});
