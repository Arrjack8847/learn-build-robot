import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPhase2OtpDelivery} from './preview-otp-delivery.mjs';

const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-phase2-wix-providers',V2_PHASE2_OPEN_EMAIL:'1',PARENT_PREVIEW_VERIFIED_SENDER:'otp@example.com',RESEND_API_KEY:'fictional-key'};
test('user-requested valid addresses use the existing Resend transport after admission and budget',async()=>{
 const events=[],userRequest={userInitiated:true};
 const delivery=createPhase2OtpDelivery({env,
  selectRecipient:async(request,email)=>request===userRequest&&email==='second@example.net',
  reserveEmail:async(request,email)=>{events.push('reserve:'+email);return request===userRequest;},
  request:async(url,init)=>{events.push('send:'+url);const message=JSON.parse(init.body);assert.deepEqual(message.to,['second@example.net']);assert.equal(init.headers['Idempotency-Key'],'stem-parent-otp-'+'a'.repeat(32));return new Response(JSON.stringify({id:'accepted'}),{status:200});}
 });
 const mailer=await delivery.mailerFor(userRequest,'second@example.net','otp/request');
 await mailer.sendParentCode('second@example.net','123456',300000,'a'.repeat(32));
 assert.deepEqual(events,['reserve:second@example.net','send:https://api.resend.com/emails']);
 await assert.rejects(delivery.mailerFor(userRequest,'bad@@example.net','otp/request'),/EMAIL_ADMISSION_DENIED/);
 await assert.rejects(delivery.mailerFor({},'second@example.net','otp/request'),/EMAIL_ADMISSION_DENIED/);
 await assert.rejects(delivery.mailerFor(userRequest,'second@example.net','otp/verify'),/EMAIL_ADMISSION_DENIED/);
});

test('provider is unavailable outside the exact isolated preview and verified sender',()=>{
 const input={env,selectRecipient:()=>true,reserveEmail:()=>true};
 for(const override of [{VERCEL_ENV:'production'},{VERCEL_TARGET_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'integration/v2-phase1-foundation'},{V2_PHASE2_OPEN_EMAIL:'0'}])
  assert.throws(()=>createPhase2OtpDelivery({...input,env:{...env,...override}}),/PHASE2_PREVIEW_REQUIRED/);
 assert.throws(()=>createPhase2OtpDelivery({...input,env:{...env,PARENT_PREVIEW_VERIFIED_SENDER:'onboarding@resend.dev'}}),/VERIFIED_SENDER_REQUIRED/);
 assert.throws(()=>createPhase2OtpDelivery({env}),/EMAIL_ADMISSION_REQUIRED/);
});
