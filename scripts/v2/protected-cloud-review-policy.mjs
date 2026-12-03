// Build and runtime admission for frontend-only protected preview. Not authentication.
export const branch='integration/v2-protected-cloud-review';
export const candidateBranch='integration/v2-p23-frontend-connectivity';
export function assertReviewBuild({command,mode,env}){
 if(command!=='build'||mode!=='v2-protected-cloud-review'||env?.VERCEL_ENV==='production'||env?.VERCEL_TARGET_ENV==='production'||env?.V2_LOCAL_AUTHORITY==='isolated-local-test')throw Error('PROTECTED_CLOUD_PREVIEW_ONLY');
 const hosted=env?.VERCEL_ENV==='preview'&&env.VERCEL_GIT_COMMIT_REF===branch;
 const compileOnly=env?.GITHUB_ACTIONS==='true'&&env.GITHUB_REPOSITORY==='Arrjack8847/learn-build-robot'&&[branch,candidateBranch].some(b=>env.GITHUB_REF==='refs/heads/'+b)&&env.V2_REVIEW_BUILD_CHECK==='1'&&!env.VERCEL&&!env.VERCEL_ENV;
 if(!hosted&&!compileOnly)throw Error('PROTECTED_CLOUD_PREVIEW_ONLY');
}
export function reviewHold({method,headers={},env}){
 const privateHeaders={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.VERCEL_GIT_COMMIT_REF!==branch)return {status:404,headers:privateHeaders,body:{ok:false,code:'UNAVAILABLE'}};
 if(!['GET','POST'].includes(method)||headers['sec-fetch-site']!=='same-origin')return {status:403,headers:privateHeaders,body:{ok:false,code:'FORBIDDEN'}};
 const expected='https://'+env.VERCEL_URL;
 if(!env.VERCEL_URL||headers.host!==env.VERCEL_URL||(headers.origin&&headers.origin!==expected)||(method==='POST'&&headers.origin!==expected))return {status:403,headers:privateHeaders,body:{ok:false,code:'FORBIDDEN'}};
 return {status:503,headers:privateHeaders,body:{ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED'}};
}
