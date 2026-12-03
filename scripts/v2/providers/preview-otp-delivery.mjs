// Server-only Phase 2 adapter. The caller must enforce origin/CSRF admission and
// persist the OTP challenge before invoking the returned mailer.
import {createPortalOtpMailer,validPreviewEmail} from '../../parent-auth/secure-auth-transport.mjs';

export function createPhase2OtpDelivery({env,selectRecipient,reserveEmail,request=fetch}){
 if(env?.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||env.VERCEL_GIT_COMMIT_REF!=='integration/v2-phase2-wix-providers'||env.V2_PHASE2_OPEN_EMAIL!=='1')throw Error('PHASE2_PREVIEW_REQUIRED');
 if(!validPreviewEmail(env.PARENT_PREVIEW_VERIFIED_SENDER)||env.PARENT_PREVIEW_VERIFIED_SENDER==='onboarding@resend.dev'||!env.RESEND_API_KEY?.trim())throw Error('VERIFIED_SENDER_REQUIRED');
 if(typeof selectRecipient!=='function'||typeof reserveEmail!=='function')throw Error('EMAIL_ADMISSION_REQUIRED');
 const configured={...env,PARENT_PREVIEW_OPEN_EMAIL:'1'};
 return Object.freeze({
  async mailerFor(userRequest,email,action){
   if(action!=='otp/request'||!validPreviewEmail(email)||await selectRecipient(userRequest,email,action)!==true||await reserveEmail(userRequest,email)!==true)throw Error('EMAIL_ADMISSION_DENIED');
   // Reuse Resend transport and challenge-based idempotency from the J2 provider.
   return createPortalOtpMailer(configured,email,request);
  }
 });
}
