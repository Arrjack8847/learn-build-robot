// Master-only composition: all authorities share one store. No dispatcher, network defaults or scheduler.
import {createLocalParentBindings} from './parent-bindings.mjs';
import {createLocalAuthRuntime} from './auth-runtime.mjs';
import {createPaymentInbox} from './payment-inbox.mjs';
import {createProviderEffects} from './provider-effects.mjs';
import {createNotificationPreferenceGate} from './student-notifications.mjs';
import {createNotificationBatchRunner} from './notification-batch.mjs';
import {createStudentNotificationPreferences,createStudentNotificationHttp} from './student-notifications.mjs';
const parentCookie=request=>{const rows=(request?.headers?.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-bsr-v2-parent-proof='));const t=rows.length===1?rows[0].slice('__Host-bsr-v2-parent-proof='.length):'';return /^[A-Za-z0-9_-]{43}$/.test(t)?t:null;};
export async function createLocalHttpBindings({scope,env,origin,store,clock=Date.now,parentCrypto,parentPolicy={},studentPolicy={},payment={},registrationPolicy={},notification={}}){
 if(scope!=='isolated-local-test'||env?.V2_LOCAL_AUTHORITY!==scope||env.VERCEL_ENV!=='preview'||env.VERCEL_TARGET_ENV==='production'||new URL(origin).origin!==origin||!origin.startsWith('https://'))throw Error('LOCAL_PREVIEW_REQUIRED');
 const {selectApprovedConsent,selectRecipient,reserveEmail,mailerFor,authorizeRecoveryView,resolveRecoverySnapshot,resolveParentContext}=parentPolicy;
 const parent=createLocalParentBindings({scope,store,crypto:parentCrypto,clock,selectApprovedConsent,selectRecipient,reserveEmail,mailerFor,authorizeRecoveryView,resolveRecoverySnapshot,resolveParentContext});
 const inbox=createPaymentInbox({scope,env,store,clock,signatures:payment.signatures,lookupSettlement:payment.lookupSettlement});
 // Deliver only server-generated fixture events through the existing signed inbox.
 const observePayment=async attemptId=>{
  if(typeof payment.deliverFixtureEvent==='function'){
   const snap=await store.read();
   const matches=(snap.state.providerEffects??[]).filter(e=>e.key==='checkout:'+attemptId&&e.kind==='checkout'&&e.state==='accepted');
   if(matches.length===1){
    const event=await payment.deliverFixtureEvent(matches[0].operationId,matches[0].receipt?.providerRef);
    if(event){const received=await inbox.receive(event.raw,event.signature);if(received?.ok!==true)return null;}
   }
  }
  return inbox.observe(attemptId);
 };
 const gate=createNotificationPreferenceGate({classify:notification.classify,selectDue:notification.selectDue,notifications:notification.provider});
 const effects=createProviderEffects({scope,store,clock,resolveParent:(request,state,now)=>parent.resolveParentSnapshot(parentCookie(request),state,now),checkout:payment.checkout,notifications:gate.notifications});
 const auth=await createLocalAuthRuntime({env,origin,store,clock,limits:studentPolicy.limits,resolvePeriod:studentPolicy.resolvePeriod,resolveAdmin:studentPolicy.resolveAdmin,initializeAcademic:studentPolicy.initializeAcademic,resolveParentProof:parent.resolveParentProof,resolveParentProofSnapshot:parent.resolveParentProofSnapshot,resolveRecoverySnapshot:parent.resolveRecoverySnapshot,observePayment,requireCheckoutReceipt:true,requireVerifiedPaymentEvent:true,resolveNotificationPolicy:notification.resolvePolicy});
 const handleParent=parent.createHandler({origin,accounts:auth.accounts});
 const registration=parent.createRegistrationHandler({origin,accounts:auth.accounts,effects,approveAction:registrationPolicy.approveAction,isAllowedCheckoutUrl:payment.checkout?.isAllowedCheckoutUrl});
 // Once a fictional checkout has been accepted, ingest its server-generated signed
 // event before returning the version used by the next fenced reconciliation.
 // The browser cannot submit evidence or authorize a settlement through this path.
 const handleRegistration=async request=>{
  const response=await registration(request);
  if(response.status!==200||!['/api/v2/parent/registration/checkout/open','/api/v2/parent/registration/checkout/recover'].includes(new URL(request.url).pathname)||typeof payment.deliverFixtureEvent!=='function')return response;
  try{
   const body=await response.json(),snap=await store.read();
   const rows=(snap.state.providerEffects??[]).filter(row=>row.key==='checkout:'+body.value.attemptId&&row.kind==='checkout'&&row.state==='accepted');
   if(rows.length!==1||rows[0].receipt?.checkoutUrl!==body.value.checkoutUrl)throw Error('UNCONFIRMED_CHECKOUT');
   const event=await payment.deliverFixtureEvent(rows[0].operationId,rows[0].receipt.providerRef);
   if(!event)throw Error('UNCONFIRMED_EVENT');
   const received=await inbox.receive(event.raw,event.signature);
   if(received?.ok!==true)throw Error('UNCONFIRMED_EVENT');
   const latest=await store.read();
   return new Response(JSON.stringify({...body,version:latest.version,serverNow:clock()}),{status:200,headers:response.headers});
  }catch{return new Response(JSON.stringify({ok:false,code:'RECONCILIATION_REQUIRED'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});}
 };
 const preferences=createStudentNotificationPreferences({store,auth,clock,resolvePolicy:notification.resolvePolicy});
 const handleNotificationPreferences=createStudentNotificationHttp({scope,origin,service:preferences,clock});
 const batch=notification.maxBatch===undefined?null:createNotificationBatchRunner({scope,store,clock,effects,authorizeTick:notification.authorizeTick,selectDue:gate.selectDue,maxBatch:notification.maxBatch});
 return {auth,handleStudentAuth:auth.handle,handleParent,handleRegistration,handleNotificationPreferences,receivePaymentEvent:inbox.receive,runNotificationBatch:batch?.run??null};
}
