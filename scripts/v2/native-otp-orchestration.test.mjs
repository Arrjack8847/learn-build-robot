import test from 'node:test';
import assert from 'node:assert/strict';
import {orchestrateNativeOtp} from './native-otp-orchestration.mjs';
test('retired Vercel OTP orchestration cannot issue permits or call a provider, even with old acceptance flag',async()=>{
 let calls=0;const forbidden=async()=>{calls++;throw Error('UNEXPECTED_CALL')};
 for(const flag of ['1',undefined])assert.deepEqual(await orchestrateNativeOtp({env:{V2_SHARED_PROVIDER_QUOTA_ACCEPTED:flag},method:'POST',email:'qa@example.invalid',prepare:forbidden,deliver:forbidden,request:forbidden}),{ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED'});
 assert.equal(calls,0);
});
