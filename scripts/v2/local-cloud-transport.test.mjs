import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {localCloudApi,admitLocalApi,parentCookie} from './local-cloud-transport.mjs';
import {signRouteHold} from './cloud-business-wire.mjs';
import {signNativeBusinessResponse,parentProofCookie} from './native-business-response.mjs';
import {signProbeResult} from './cloud-probe-protocol.mjs';
const key=Buffer.from(Array.from({length:32},(_,i)=>i)).toString('hex'),revision='a'.repeat(40);
const env={V2_REVIEW_BRIDGE_KEY:key,V2_WIX_RELEASE_REVISION:revision,V2_LOCAL_NATIVE_PARENT_ENABLED:'1'};
const origin='http://localhost:8000',cookie='__Host-bsr-v2-parent-proof='+'b'.repeat(43);
function req(operation='parent/status',body={},extra={}){return Object.assign(Readable.from([JSON.stringify(body)]),{url:'/api/v2/'+operation,method:'POST',socket:{remoteAddress:'127.0.0.1'},headers:{host:'localhost:8000',origin,'sec-fetch-site':'same-origin','content-type':'application/json','x-stem-parent-auth':'1','x-stem-request-id':'request-1',cookie}},extra);}
const reply=(status,body,cookie)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'private, no-store',...(cookie?{'set-cookie':cookie}:{})}});
test('exact host, peer, fetch-site and origin; no outbound request on denial',async()=>{for(const x of [req('parent/status',{}, {socket:{remoteAddress:'192.168.1.1'}}),req('parent/status',{}, {headers:{host:'evil.example',origin,'sec-fetch-site':'same-origin'}}),req('parent/status',{}, {headers:{host:'localhost:8000',origin:'http://localhost:8001','sec-fetch-site':'same-origin'}})]){assert.equal(admitLocalApi(x),false);assert.equal((await localCloudApi({req:x,env,request:()=>assert.fail()})).status,403);}});
test('unsupported business operations send signed route only, no credential or payload',async()=>{const r=await localCloudApi({req:req('auth/sign-in',{pin:'123456'}),env,request:async(url,init)=>{assert.equal(url.endsWith('/v2Business'),true);const e=JSON.parse(init.body);assert.equal(e.origin,origin);assert.equal(Object.hasOwn(e,'payload'),false);assert.equal(Object.hasOwn(e,'sessionCookie'),false);assert.equal(init.headers.Cookie,undefined);return reply(503,signRouteHold({key,envelope:e}));}});assert.deepEqual(r,{status:503,body:{ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED',routeVerified:true}});});
test('only signed parent replies unwrap verified data and unchanged cookie',async()=>{const setCookie=parentProofCookie('c'.repeat(43));const r=await localCloudApi({req:req('parent/otp/verify',{email:'qa@example.com',code:'123456'}),env,request:async(url,init)=>{const e=JSON.parse(init.body);assert.equal(e.sessionCookie,cookie);return reply(200,signNativeBusinessResponse({key,envelope:e,status:200,result:{ok:true,value:{status:'VERIFIED'},version:'v1',source:'native-wix'},setCookie}),setCookie);}});assert.equal(r.body.source,'verified');assert.equal(r.setCookie,setCookie);});
test('tampered reply or cookie cannot succeed',async()=>{const setCookie=parentProofCookie('c'.repeat(43));const r=await localCloudApi({req:req('parent/otp/verify',{email:'qa@example.com',code:'123456'}),env,request:async(url,init)=>{const e=JSON.parse(init.body);return reply(200,signNativeBusinessResponse({key,envelope:e,status:200,result:{ok:true,value:{status:'VERIFIED'},version:'v1',source:'native-wix'},setCookie}),setCookie.replace('HttpOnly',''));}});assert.equal(r.status,503);assert.equal(r.setCookie,undefined);});
test('no bridge key, default parent hold, bounded body, duplicate cookie',async()=>{assert.equal((await localCloudApi({req:req(),env:{},request:()=>assert.fail()})).status,503);assert.throws(()=>parentCookie(cookie+'; '+cookie));assert.equal(parentCookie('unrelated=one; '+cookie),cookie);assert.equal((await localCloudApi({req:req('parent/status',{x:'x'.repeat(17000)}),env,request:()=>assert.fail()})).status,400);const r=await localCloudApi({req:req(),env:{...env,V2_LOCAL_NATIVE_PARENT_ENABLED:'0'},request:async(url,init)=>{const e=JSON.parse(init.body);assert.equal(e.payload,undefined);return reply(503,signRouteHold({key,envelope:e}));}});assert.equal(r.body.routeVerified,true);});
test('signed runtime probe never grants authority',async()=>{const x=req('runtime/status',{}, {method:'GET'});const r=await localCloudApi({req:x,env,request:async(url,init)=>{const e=JSON.parse(init.body);return reply(200,signProbeResult({key,probe:e,status:Object.fromEntries(['wixData','shard','parentAuth','studentAuth','resend','hitpay','merchant'].map(k=>[k,true]))}));}});assert.equal(r.status,503);assert.equal(r.body.runtimeVerified,true);});

test('route-only requests enforce body size, framing and exact command query before contacting Wix',async()=>{
 const noCall=async()=>assert.fail('Unexpected outbound call');
 const huge=req('auth/sign-in',{x:'x'.repeat(17000)});
 const encoded=req('auth/sign-in',{});encoded.headers['content-encoding']='gzip';
 const oversized=req('auth/sign-in',{});oversized.headers['content-length']='16385';
 const getBody=req('commands/status',{}, {method:'GET'});getBody.headers['content-length']='1';
 for(const x of [huge,encoded,oversized,getBody])assert.equal((await localCloudApi({req:x,env,request:noCall})).status,400);
 for(const suffix of ['?operation=booking/create&requestId=x&requestId=y','?operation=booking/create&other=x','?operation=booking/create&requestId=bad%20id','?operation=booking/create&requestId=x&extra=y','?']){
  const x=req('commands/status'+suffix,{}, {method:'GET'});assert.equal((await localCloudApi({req:x,env,request:noCall})).status,400);
 }
 const x=req('commands/status?operation=booking/create&requestId=command-1',{}, {method:'GET'});
 const r=await localCloudApi({req:x,env,request:async(url,init)=>{const e=JSON.parse(init.body);assert.equal(e.operation,'commands/status');assert.equal(e.payload,undefined);assert.equal(e.requestId,undefined);return reply(503,signRouteHold({key,envelope:e}));}});
 assert.equal(r.body.routeVerified,true);
});

import {isAllowedSandboxCheckoutUrl,openLocalSandboxCheckout} from './cloud-review-ui/sandbox-checkout.mjs';
test('sandbox checkout navigation rejects live hosts, noncanonical URLs and untrusted destinations',async()=>{
 const valid='https://securecheckout.sandbox.hit-pay.com/payment-request/@merchant/974ee233-bc3e-4aac-a212-15af0d155133/checkout';
 assert.equal(isAllowedSandboxCheckoutUrl(valid),true);
 for(const x of [valid.replace('.sandbox',''),valid.replace('https:','http:'),valid.replace('sandbox.hit-pay.com','sandbox.hit-pay.com.evil.example'),valid.replace('https://','https://user@'),valid+'?status=paid',valid+'#paid',valid.replace('/checkout','/checkout/extra'),valid.replace('@merchant','%40merchant'),valid.replace('974ee233','bad'),valid.replace('.com/','.com:443/'),' '+valid,'javascript:alert(1)','http://localhost:8000/parent/payment-return'])assert.equal(isAllowedSandboxCheckoutUrl(x),false,x);
 await assert.rejects(openLocalSandboxCheckout(valid),/POLICY_PENDING/);
});
test('checkout remains a route-only diagnostic before accepted native contract',async()=>{
 const r=await localCloudApi({req:req('parent/registration/checkout/open',{attemptId:'attempt-1',expectedVersion:'v1'}),env,request:async(url,init)=>{const e=JSON.parse(init.body);assert.equal(e.operation,'parent/registration/checkout/open');assert.equal(e.payload,undefined);assert.equal(e.sessionCookie,undefined);return reply(503,signRouteHold({key,envelope:e}));}});
 assert.equal(r.status,503);assert.equal(r.body.routeVerified,true);assert.equal(r.body.checkoutUrl,undefined);
});
