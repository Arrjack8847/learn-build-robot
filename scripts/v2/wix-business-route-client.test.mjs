import test from 'node:test';
import assert from 'node:assert/strict';
import {signRouteHold} from './cloud-business-wire.mjs';
import {checkBusinessRoute,routeFromRequest} from './wix-business-route-client.mjs';
const key=Array.from({length:32},(_,i)=>i.toString(16).padStart(2,'0')).join('');
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-protected-cloud-review',VERCEL_URL:'review.example.vercel.app',V2_REVIEW_BRIDGE_KEY:key,V2_WIX_RELEASE_REVISION:'a'.repeat(40)};
const headers={host:env.VERCEL_URL,origin:'https://'+env.VERCEL_URL,'sec-fetch-site':'same-origin',cookie:'secret-session-fixture'};
const config={env,method:'POST',headers,operation:'parent/otp/request',body:{email:'private@example.invalid'}};
test('server proxy verifies exact signed native route hold without transmitting credentials or browser data',async()=>{
 const r=await checkBusinessRoute({...config,request:async(url,init)=>{
  assert.equal(url,'https://designerbestemread.wixstudio.com/my-site-1/_functions/v2Business');assert.equal(init.redirect,'error');assert.equal(init.headers.cookie,undefined);
  assert.ok(!init.body.includes('private@example.invalid')&&!init.body.includes('secret-session-fixture'));
  const envelope=JSON.parse(init.body);assert.equal(envelope.operation,'parent/otp/request');
  return new Response(JSON.stringify(signRouteHold({key,envelope})),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
 }});
 assert.equal(r.status,503);assert.deepEqual(r.body,{ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED',routeVerified:true});assert.ok(!JSON.stringify(r).includes(key));
});
test('unprotected environment, foreign origin, unknown route and unsigned response fail closed',async()=>{
 for(const c of [{...config,env:{...env,VERCEL_ENV:'production'}},{...config,headers:{...headers,origin:'https://wrong.invalid'}},{...config,operation:'admin/delete-all'}]){
  let calls=0;const r=await checkBusinessRoute({...c,request:async()=>{calls++;throw Error('NO_NETWORK')}});assert.equal(calls,0);assert.notEqual(r.body.routeVerified,true);
 }
 const r=await checkBusinessRoute({...config,request:async()=>new Response(JSON.stringify({ok:true}),{status:200,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})});assert.equal(r.status,503);assert.equal(r.body.routeVerified,false);
 assert.equal(routeFromRequest({url:'/api/v2/learning/history?level=1'}),'learning/history');
 assert.equal(routeFromRequest({url:'/api/review-hold',query:{v2Route:['a','b']}}),null);
});
