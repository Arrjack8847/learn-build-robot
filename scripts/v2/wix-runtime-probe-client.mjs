// Only server-side; never imported by Vite browser entry.
import {createProbe,verifyProbeResult} from './cloud-probe-protocol.mjs';
const url='https://designerbestemread.wixstudio.com/my-site-1/_functions/v2RuntimeProbe';
export async function checkWixRuntime({env,request=fetch,clock=Date.now}){
 const unavailable={ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED',runtimeVerified:false};
 try{
  if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.VERCEL_GIT_COMMIT_REF!=='integration/v2-protected-cloud-review'||!env.VERCEL_URL)return unavailable;
  const key=env.V2_REVIEW_BRIDGE_KEY,revision=env.V2_WIX_RELEASE_REVISION,origin='https://'+env.VERCEL_URL;
  const probe=createProbe({key,revision,origin,now:clock()});
  const r=await request(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(probe),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(r.status!==200||r.redirected||!/^application\/json\b/i.test(r.headers.get('content-type')??'')||!/no-store/i.test(r.headers.get('cache-control')??''))return unavailable;
  const raw=await r.text();if(Buffer.byteLength(raw)>4096)return unavailable;
  const result=JSON.parse(raw);
  if(!verifyProbeResult({key,probe,result}))return unavailable;
  return {...unavailable,runtimeVerified:true,revision:result.revision,configuration:result.status};
 }catch{return unavailable}
}
