import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewTarget,reviewApiPath,approveLocalApi} from './cloud-review-routing.mjs';
const base='https://designerbestemread.wixstudio.com/my-site-1/_functions/v2';
test('local review accepts only the isolated Wix endpoint',()=>{
 assert.equal(reviewTarget({BSR_V2_WIX_API_BASE:base}).href,base);
 for(const env of [{},{BSR_V2_WIX_API_BASE:'https://other.example/'},{BSR_V2_WIX_API_BASE:base,VERCEL:'1'},{BSR_V2_WIX_API_BASE:base,V2_LOCAL_AUTHORITY:'isolated-local-test'}])assert.throws(()=>reviewTarget(env),/VERIFIED_WIX_REVIEW_ENDPOINT_REQUIRED/);
});
test('only V2 API routes and same-origin browser requests are forwarded',()=>{
 assert.equal(reviewApiPath('/api/v2/parent/otp/request'),'/my-site-1/_functions/v2/parent/otp/request');
 for(const path of ['/api/v2/../admin','/api/v2/%2e%2e/admin','/api/v2//other','/api/v2/parent/status?x=1','/api/legacy'])assert.equal(reviewApiPath(path),null);
 const req={url:'/api/v2/parent/otp/request',method:'POST',headers:{host:'localhost:8000',origin:'http://localhost:8000','sec-fetch-site':'same-origin'}};
 assert.equal(approveLocalApi(req),true);
 assert.equal(approveLocalApi({...req,headers:{...req.headers,origin:'https://evil.example'}}),false);
 assert.equal(approveLocalApi({...req,headers:{...req.headers,host:'127.0.0.1:8000'}}),false);
 assert.equal(approveLocalApi({...req,headers:{...req.headers,'sec-fetch-site':'cross-site'}}),false);
});
