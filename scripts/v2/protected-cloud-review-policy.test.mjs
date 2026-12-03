import test from 'node:test';
import assert from 'node:assert/strict';
import {branch,assertReviewBuild,reviewHold} from './protected-cloud-review-policy.mjs';
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:branch,VERCEL_URL:'review.example.invalid'};
const build={command:'build',mode:'v2-protected-cloud-review',env};
const req={method:'POST',headers:{host:env.VERCEL_URL,origin:'https://'+env.VERCEL_URL,'sec-fetch-site':'same-origin'},env};
test('isolated preview is the only permitted cloud build',()=>{assert.doesNotThrow(()=>assertReviewBuild(build));for(const e of [{...env,VERCEL_ENV:'production'},{...env,VERCEL_TARGET_ENV:'production'},{...env,VERCEL_GIT_COMMIT_REF:'main'},{...env,V2_LOCAL_AUTHORITY:'isolated-local-test'}])assert.throws(()=>assertReviewBuild({...build,env:e}),/PROTECTED_CLOUD_PREVIEW_ONLY/)});
test('same-origin review requests remain explicitly on hold, with no caching',()=>{const r=reviewHold(req);assert.equal(r.status,503);assert.equal(r.body.code,'LIVE_AUTHORITY_NOT_ACCEPTED');assert.equal(r.headers['Cache-Control'],'private, no-store')});
test('cross-site, wrong deployment host and production are denied',()=>{for(const h of [{...req.headers,origin:'https://evil.invalid'},{...req.headers,host:'wrong.invalid'},{...req.headers,'sec-fetch-site':'cross-site'}])assert.equal(reviewHold({...req,headers:h}).status,403);assert.equal(reviewHold({...req,env:{...env,VERCEL_ENV:'production'}}).status,404)});

test('public GitHub standard runner may compile only; runtime API still refuses it',()=>{const ci={GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:'Arrjack8847/learn-build-robot',GITHUB_REF:'refs/heads/'+branch,V2_REVIEW_BUILD_CHECK:'1'};assert.doesNotThrow(()=>assertReviewBuild({...build,env:ci}));assert.equal(reviewHold({...req,env:ci}).status,404);assert.throws(()=>assertReviewBuild({...build,env:{...ci,GITHUB_REF:'refs/heads/main'}}),/PROTECTED_CLOUD_PREVIEW_ONLY/)});
