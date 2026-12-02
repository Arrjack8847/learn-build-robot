import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createV2PreviewHttp} from './preview-http.mjs';

const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-live-wix',VERCEL_URL:'preview.example',V2_PREVIEW_ENABLED:'1'};
const request=()=>new Request('https://preview.example/api/v2/auth/sign-in',{method:'POST'});
test('server mount is branch-scoped, origin-scoped, and fails closed without composition',async()=>{
 assert.equal((await createV2PreviewHttp({env:{...env,VERCEL_ENV:'production'}})(request())).status,404);
 assert.equal((await createV2PreviewHttp({env:{...env,V2_PREVIEW_ENABLED:'0'}})(request())).status,404);
 assert.equal((await createV2PreviewHttp({env})(request())).status,503);
 assert.equal((await createV2PreviewHttp({env,authOptions:{},createRequestRuntime:async()=>({handle:async()=>new Response('ok')})})(request())).status,200);
 assert.equal((await createV2PreviewHttp({env,authOptions:{},createRequestRuntime:async()=>({handle:async()=>new Response('ok')})})(new Request('https://other.example/api/v2/auth/sign-in'))).status,404);
 assert.equal((await createV2PreviewHttp({env,authOptions:{},createRequestRuntime:async()=>{throw Error('missing')}})(request())).status,503);
});
