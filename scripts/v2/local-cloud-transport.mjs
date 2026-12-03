// Loopback transport only. No database, credentials in the browser, or local business decisions.
import {createRouteAdmission,verifyRouteHold,allowedRoute} from './cloud-business-wire.mjs';
import {createProbe,verifyProbeResult,validBridgeKey,LOCAL_REVIEW_ORIGIN} from './cloud-probe-protocol.mjs';
import {createNativeBusinessInvocation} from './native-business-invocation.mjs';
import {verifyNativeBusinessResponse} from './native-business-response.mjs';
const base='https://designerbestemread.wixstudio.com/my-site-1/_functions/';
const parentOps=new Set(['parent/status','parent/logout','parent/otp/request','parent/otp/verify']);
const hold=(extra={})=>({status:503,body:{ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED',...extra}});
const deny=(status=403)=>({status,body:{ok:false,code:status===403?'FORBIDDEN':'INVALID_INPUT'}});
const isToken=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function isLocalHost(req){return req.headers.host==='localhost:8000'&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);}
export function admitLocalApi(req){
 if(!isLocalHost(req)||!['GET','POST'].includes(req.method)||req.headers['sec-fetch-site']!=='same-origin')return false;
 return req.method==='POST'?req.headers.origin===LOCAL_REVIEW_ORIGIN:(!req.headers.origin||req.headers.origin===LOCAL_REVIEW_ORIGIN);
}
export function parentCookie(raw){
 if(raw===undefined)return null;
 if(typeof raw!=='string'||raw.length>4096)throw Error('COOKIE_REQUIRED');
 const selected=raw.split(';').map(x=>x.trim()).filter(x=>x.split('=')[0]==='__Host-bsr-v2-parent-proof');
 if(!selected.length)return null;
 if(selected.length!==1||!/^__Host-bsr-v2-parent-proof=[A-Za-z0-9_-]{43}$/.test(selected[0]))throw Error('COOKIE_REQUIRED');
 return selected[0];
}
async function readBounded(body,max){
 if(!body)return '';
 const chunks=[];let size=0;
 for await(const chunk of body){const b=Buffer.from(chunk);size+=b.length;if(size>max)throw Error('BODY_LIMIT');chunks.push(b);}
 return Buffer.concat(chunks).toString('utf8');
}
function parseParentBody(req,raw){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']??'')||req.headers['content-encoding']||req.headers['x-stem-parent-auth']!=='1')throw Error('INVALID_INPUT');
 return JSON.parse(raw);
}
async function post({request,endpoint,envelope,max=16384}){
 const r=await request(base+endpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(envelope),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(r.redirected||!/^application\/json(?:\s*;|$)/i.test(r.headers.get('content-type')??'')||!/no-store/i.test(r.headers.get('cache-control')??''))throw Error('UNVERIFIED_RESPONSE');
 const n=r.headers.get('content-length');if(n!==null&&(!/^\d+$/.test(n)||Number(n)>max))throw Error('BODY_LIMIT');
 const cookies=r.headers.getSetCookie();if(cookies.length>1)throw Error('UNVERIFIED_COOKIE');
 return {status:r.status,response:JSON.parse(await readBounded(r.body,max)),setCookie:cookies[0]??null};
}
export async function localCloudApi({req,env,request=fetch,clock=Date.now}){
 if(!admitLocalApi(req))return deny();
 const url=req.url??'';if(url.length>2048)return deny(400);
 const match=/^\/api\/v2\/([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)(\?[^#]*)?$/.exec(url);
 if(!match)return deny(400);
 const [,operation,query]=match;
 if(query){
  if(operation!=='commands/status'||req.method!=='GET')return deny(400);
  const params=new URLSearchParams(query);if([...params.keys()].length!==2||params.getAll('operation').length!==1||params.getAll('requestId').length!==1||!/^[-A-Za-z0-9_/]{1,128}$/.test(params.get('operation')??'')||!isToken(params.get('requestId')))return deny(400);
 }
 // Bound all browser request bodies before any outbound call, including diagnostic holds.
 // No raw body or arbitrary query is forwarded by route-only diagnostics.
 const length=req.headers['content-length'];
 if(req.headers['content-encoding']||length!==undefined&&(!/^\d+$/.test(length)||Number(length)>16384)||req.method==='GET'&&(req.headers['transfer-encoding']||Number(length??0)!==0))return deny(400);
 let raw='';try{if(req.method==='POST')raw=await readBounded(req,16384);}catch{return deny(400);}
 const key=env.V2_REVIEW_BRIDGE_KEY,revision=env.V2_WIX_RELEASE_REVISION,origin=LOCAL_REVIEW_ORIGIN;
 if(!validBridgeKey(key)||!(/^[a-f0-9]{40}$/.test(revision??'')))return hold();
 try{
  if(operation==='runtime/status'&&req.method==='GET'){
   const envelope=createProbe({key,revision,origin,now:clock()});
   const r=await post({request,endpoint:'v2RuntimeProbe',envelope,max:4096});
   return r.status===200&&r.setCookie===null&&verifyProbeResult({key,probe:envelope,result:r.response})?hold({runtimeVerified:true,revision:r.response.revision,configuration:r.response.status}):hold({runtimeVerified:false});
  }
  if(!allowedRoute(req.method,operation))return hold();
  // Only the exact published parent response contract is supported. Explicit owner review
  // enablement is transport admission, never Wix authority; all other routes send no payload.
  if(req.method==='POST'&&parentOps.has(operation)&&env.V2_LOCAL_NATIVE_PARENT_ENABLED==='1'){
   const requestId=req.headers['x-stem-request-id'];
   if(!isToken(requestId))return deny(400);
   let payload,sessionCookie;try{payload={body:parseParentBody(req,raw)};sessionCookie=parentCookie(req.headers.cookie);}catch{return deny(400);}
   const envelope=createNativeBusinessInvocation({key,revision,origin,method:req.method,operation,requestId,payload,sessionCookie,now:clock()});
   const r=await post({request,endpoint:'v2Business',envelope});
   if(!verifyNativeBusinessResponse({key,envelope,response:r.response,status:r.status,setCookie:r.setCookie,now:clock()}))return hold();
   const result=r.response.result;
   // The UI's existing verified-source contract is exposed only after cryptographic verification.
   return {status:r.status,body:{...result,...(result.ok?{source:'verified'}:{}),requestId:r.response.requestId,serverNow:r.response.serverNow},...(r.setCookie!==null?{setCookie:r.setCookie}:{})};
  }
  const envelope=createRouteAdmission({key,revision,origin,method:req.method,operation,now:clock()});
  const r=await post({request,endpoint:'v2Business',envelope,max:4096});
  return hold({routeVerified:r.status===503&&r.setCookie===null&&verifyRouteHold({key,envelope,result:r.response})});
 }catch{return hold();}
}
