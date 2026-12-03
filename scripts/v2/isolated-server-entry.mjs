// Shared server-owned entry boundary; no production or legacy fallback.
export function createServerEntryWithIsolatedV2(runtime,origin){
 const parsed=new URL(origin);
 if(parsed.origin!==origin||parsed.protocol!=='https:'||!['localhost','127.0.0.1','[::1]'].includes(parsed.hostname)||typeof runtime?.dispatch!=='function')throw Error('LOCAL_ORIGIN_REQUIRED');
 return {async fetch(request){
  const url=new URL(request.url),e=process.env;
  if(e.VERCEL||e.VERCEL_TARGET_ENV==='production'||e.V2_LOCAL_AUTHORITY!=='isolated-local-test'||e.VERCEL_ENV!=='preview'||url.origin!==origin)return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  return runtime.dispatch(request);
 }};
}
