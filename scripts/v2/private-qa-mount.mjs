// Separate, local-only request boundary. Never import into production server.ts.
const roles = new Map([['/v2/student','student'],['/v2/admin','admin']]);
const headers = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
const assetTypes=Object.freeze({js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',png:'image/png',webp:'image/webp',woff2:'font/woff2'});
function assetType(path){
 if(path==='/home/be-stem-ready-logo.svg')return assetTypes.svg;
 const m=/^\/qa-assets\/assets\/[A-Za-z0-9_-]+\.([a-z0-9]+)$/.exec(path);
 return m&&Object.hasOwn(assetTypes,m[1])?assetTypes[m[1]]:null;
}
const deny = (status=403) => new Response('Private QA unavailable',{status,headers});
const loopback = value => {
 try { const u=new URL(value); return u.origin===value && u.protocol==='https:' && u.hostname==='127.0.0.1' && !!u.port && !u.username && !u.password; } catch { return false; }
};
export function createPrivateQaMount({scope,origin,dispatch,admit,renderStudent,renderAdmin,readAsset}) {
 if(scope!=='isolated-local-test'||!loopback(origin)||![dispatch,admit,renderStudent,renderAdmin].every(f=>typeof f==='function'))throw Error('PRIVATE_QA_CONFIGURATION_REQUIRED');
 return async function handle(request) {
  try {
   const u=new URL(request.url);
   if(u.origin!==origin||u.username||u.password||u.hash||request.headers.get('host')!==u.host)return deny();
   const site=request.headers.get('sec-fetch-site');
   if(!['same-origin','none'].includes(site)|| (request.headers.has('origin')&&request.headers.get('origin')!==origin))return deny();
   if(typeof readAsset==='function'&&(u.pathname.startsWith('/qa-assets/assets/')||u.pathname==='/home/be-stem-ready-logo.svg')){
    if(request.method!=='GET'||u.search||site!=='same-origin'||(await admit(request,'student')!==true&&await admit(request,'admin')!==true))return deny();
    const type=assetType(u.pathname);if(!type)return deny(404);
    const asset=await readAsset(u.pathname);
    if(!(asset instanceof Response)||asset.status!==200)return deny(404);
    if(asset.headers.get('content-type')!==type||!asset.body)return deny(503);
    // Assets cannot change cookies, redirect the browser, or override the QA security headers.
    return new Response(asset.body,{status:200,headers:{...headers,'Content-Type':type,'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; sandbox"}});
   }
   const role=roles.get(u.pathname);
   if(role) {
    if(request.method!=='GET'||u.search||await admit(request,role)!==true)return deny();
    const page=await (role==='student'?renderStudent:renderAdmin)(request);
    if(typeof page!=='string'||!page.trim())return deny(503);
    return new Response(page,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
   }
   if(!u.pathname.startsWith('/api/v2/'))return deny(404);
   if(site!=='same-origin'||!['GET','POST'].includes(request.method)||(request.method==='POST'&&request.headers.get('origin')!==origin))return deny();
   const op=u.pathname.slice('/api/v2/'.length);
   const admin=op.startsWith('admin/')||(op==='commands/status'&&u.searchParams.getAll('operation').some(o=>o.startsWith('admin/')));
   // Internal evidence is server-only; never expose it through this mount.
   if(op.startsWith('internal/')||await admit(request,admin?'admin':'student')!==true)return deny();
   const result=await dispatch(request);
   if(!(result instanceof Response))return deny(503);
   const h=new Headers(result.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);
   return new Response(result.body,{status:result.status,headers:h});
  } catch { return deny(503); }
 };
}
