// Protected server-side bootstrap transport. No browser secret or business data.
import {createBootstrapChallenge,verifyBootstrapReceipt} from './cloud-bootstrap-wire.mjs';
import {reviewHold} from './protected-cloud-review-policy.mjs';
const url='https://designerbestemread.wixstudio.com/my-site-1/_functions/v2QaBootstrap';
export async function requestNativeBootstrap({env,method,headers,request=fetch,clock=Date.now}){
 const local=reviewHold({method,headers,env});
 if(local.status!==503)return local;
 const hold={...local,body:{...local.body,namespaceVerified:false}};
 if(method!=='POST'||env.V2_QA_BOOTSTRAP_ENABLED!=='1')return hold;
 try{
  const key=env.V2_REVIEW_BRIDGE_KEY;
  const envelope=createBootstrapChallenge({key,revision:env.V2_WIX_RELEASE_REVISION,origin:'https://'+env.VERCEL_URL,now:clock()});
  const r=await request(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(envelope),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(r.status!==200||r.redirected||!/^application\/json\b/i.test(r.headers.get('content-type')??'')||!/no-store/i.test(r.headers.get('cache-control')??''))return hold;
  const raw=await r.text();if(Buffer.byteLength(raw)>4096)return hold;
  const result=JSON.parse(raw);
  if(!verifyBootstrapReceipt({key,envelope,result}))return hold;
  // Preserve hold even when the namespace anchor is verified.
  return {...hold,body:{...hold.body,namespaceVerified:true,namespace:result.namespace,anchor:result.state}};
 }catch{return hold}
}
