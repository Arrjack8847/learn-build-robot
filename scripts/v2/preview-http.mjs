import {prepareWixStudentAuthRequest} from './backend/auth-runtime.mjs';

export function v2PreviewEnabled(env){
 return env?.VERCEL_ENV==='preview'&&env.VERCEL_TARGET_ENV!=='production'&&env.VERCEL_GIT_COMMIT_REF==='integration/v2-live-wix'&&env.V2_PREVIEW_ENABLED==='1'&&typeof env.VERCEL_URL==='string'&&!!env.VERCEL_URL;
}

// Server mount: no local fixture fallback. Every dependency must be supplied
// by the server composition before a request can reach an account service.
export function createV2PreviewHttp({env,createRequestRuntime=prepareWixStudentAuthRequest,authOptions}={}){
 return async request=>{
  const headers={'Content-Type':'application/json','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
  const unavailable=()=>new Response(JSON.stringify({ok:false,code:'UNAVAILABLE'}),{status:503,headers});
  const missing=()=>new Response(null,{status:404,headers});
  if(!v2PreviewEnabled(env))return missing();
  const url=new URL(request.url),origin='https://'+env.VERCEL_URL;
  if(url.origin!==origin||url.search||!['/api/v2/auth/sign-in','/api/v2/auth/sign-out'].includes(url.pathname))return missing();
  if(!authOptions||typeof authOptions!=='object')return unavailable();
  try{const runtime=await createRequestRuntime({request,env,origin,...authOptions});return await runtime.handle(request)}catch{return unavailable()}
 };
}
