import {createRouteAdmission,verifyRouteHold,allowedRoute} from './cloud-business-wire.mjs';
import {reviewHold} from './protected-cloud-review-policy.mjs';
const url='https://designerbestemread.wixstudio.com/my-site-1/_functions/v2Business';
export async function checkBusinessRoute({env,method,headers,operation,request=fetch,clock=Date.now}){
 const local=reviewHold({method,headers,env});
 if(local.status!==503)return local;
 const hold={...local,body:{...local.body,routeVerified:false}};
 if(!allowedRoute(method,operation))return hold;
 try{
  const key=env.V2_REVIEW_BRIDGE_KEY;
  const envelope=createRouteAdmission({key,revision:env.V2_WIX_RELEASE_REVISION,origin:'https://'+env.VERCEL_URL,method,operation,now:clock()});
  // Do not forward request bodies, cookies, query values, or browser headers while authority is held.
  const r=await request(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(envelope),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(r.status!==503||r.redirected||!/^application\/json\b/i.test(r.headers.get('content-type')??'')||!/no-store/i.test(r.headers.get('cache-control')??''))return hold;
  const raw=await r.text();if(Buffer.byteLength(raw)>4096)return hold;
  if(!verifyRouteHold({key,envelope,result:JSON.parse(raw)}))return hold;
  return {...hold,body:{...hold.body,routeVerified:true}};
 }catch{return hold}
}
export function routeFromRequest(req){
 // Prefer the original route when exposed by the platform. Otherwise accept only a single
 // exact route label from the internal rewrite. This is transport diagnostics, not authority.
 try{
  const u=new URL(req.url,'https://review.invalid');
  if(u.pathname.startsWith('/api/v2/'))return u.pathname.slice('/api/v2/'.length);
  const v=req.query?.v2Route;
  return typeof v==='string'?v:null;
 }catch{return null}
}
