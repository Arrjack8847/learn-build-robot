// Frontend-only review routing. No database, provider credentials, or application handlers.
const localOrigin='http://localhost:8000';
const wixBase='https://designerbestemread.wixstudio.com/my-site-1/_functions/v2';
export function reviewTarget(env){
 if(env?.VERCEL||env?.VERCEL_ENV==='production'||env?.VERCEL_TARGET_ENV==='production'||env?.V2_LOCAL_AUTHORITY==='isolated-local-test'||env?.BSR_V2_WIX_API_BASE!==wixBase)throw Error('VERIFIED_WIX_REVIEW_ENDPOINT_REQUIRED');
 return new URL(wixBase);
}
export function reviewApiPath(path){
 if(typeof path!=='string')return null;
 const [route,...query]=path.split('?');
 if(query.length>1||!/^\/api\/v2\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(route))return null;
 if(query.length&&route!=='/api/v2/commands/status')return null;
 return '/my-site-1/_functions/v2'+route.slice('/api/v2'.length)+(query.length?'?'+query[0]:'');
}
export function approveLocalApi(req){
 if(req?.headers?.host!=='localhost:8000'||!reviewApiPath(req.url)||!['GET','POST'].includes(req.method)||req.headers['sec-fetch-site']!=='same-origin')return false;
 if(req.method==='POST'&&req.headers.origin!==localOrigin)return false;
 return !req.headers.origin||req.headers.origin===localOrigin;
}
