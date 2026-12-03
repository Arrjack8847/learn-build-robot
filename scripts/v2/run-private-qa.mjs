// Owner-local synthetic application launcher. Never execute through an unapproved Terminal queue.
import {randomBytes,randomInt,randomUUID,timingSafeEqual,createHmac} from 'node:crypto';
import {chmodSync,lstatSync,mkdtempSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {signatures} from '../hitpay/j3-node-transport.mjs';
import {openDevAuthority} from './backend/dev-authority.mjs';
import {createLearningLedger} from '../j12345/v2-learning-ledger.mjs';
import {loadPrivateQaBundle} from './private-qa-bundle.mjs';
import {createServerEntryWithIsolatedV2} from './isolated-server-entry.mjs';
import {startPrivateQaApplication} from './private-qa-application.mjs';
if(process.env.BSR_PRIVATE_QA_RUN!=='1'||process.env.VERCEL_ENV==='production'||process.env.VERCEL_TARGET_ENV==='production'||process.platform==='win32'||process.argv.length!==5)throw Error('EXPLICIT_ISOLATED_LINUX_QA_REQUIRED');
const [keyFile,certFile,portText]=process.argv.slice(2),port=Number(portText);
function readTls(path){const p=resolve(path),s=lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||realpathSync(p)!==p||s.size>65536)throw Error('INVALID_LOCAL_TLS_FILE');return readFileSync(p);}
const tls={key:readTls(keyFile),cert:readTls(certFile)};
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=loadPrivateQaBundle({directory:join(root,'.v2-private-qa-dist'),logoFile:join(root,'public','home','be-stem-ready-logo.svg')});
const dir=mkdtempSync(join(tmpdir(),'bsr-v2-private-qa-'));chmodSync(dir,0o700);
const store=openDevAuthority({file:join(dir,'authority.sqlite'),scope:'isolated-local-test'});
const proof=new Map(),payment=new Map(),studentToken=randomBytes(32).toString('hex'),adminToken=randomBytes(32).toString('hex');
const tokenMatches=(request,expected)=>{const actual=request.headers.get('x-bsr-qa-admission');return typeof actual==='string'&&/^[a-f0-9]{64}$/.test(actual)&&timingSafeEqual(Buffer.from(actual,'hex'),Buffer.from(expected,'hex'));};
const admit=(request,role)=>tokenMatches(request,role==='admin'?adminToken:studentToken);
const admin=request=>admit(request,'admin')?{role:'admin',actorId:'qa-operator',version:'qa-admin-v1',permissions:['centre:operate'],canReadAssessments:true,canApproveFinalBuild:true}:null;
// Deterministic fictional Monday clock, not a live centre policy or external provider.
const anchor=performance.now(),clock=()=>Math.floor(Date.parse('2026-11-30T08:00:00+08:00')+performance.now()-anchor);
const catalog=()=>({levels:Array.from({length:6},(_,i)=>({level:i+1,title:'Fictional Level '+(i+1),version:'qa-catalog-v1',approved:true,activities:[{id:'learn'+i,mode:'learning',maxPosition:10},{id:'build'+i,mode:'building',maxPosition:10},{id:'quiz'+i,mode:'quiz',questions:Array.from({length:5},(_,j)=>({id:'q'+j,prompt:'Fictional question '+j,choices:['a','b','c','d'],correctIndex:0,explanation:'QA review'}))}],variants:[{id:'robot'+i,registered:true}]}))});
const pin=String(randomInt(0,1000000)).padStart(6,'0'),studentId=randomUUID(),attemptId=randomUUID(),parentId=randomUUID();
// Local-only parent adapter; no external mail transport or real recipient.
const fictionalRecipient='parent@example.test',parentKey=randomBytes(32);
const digest=(...parts)=>createHmac('sha256',parentKey).update(JSON.stringify(parts)).digest('hex');
const parentCrypto={
 identityDigest:(...parts)=>digest('identity',...parts),
 codeDigest:(...parts)=>digest('code',...parts),
 sessionDigest:token=>digest('session',token),
 newVersion:randomUUID,sessionToken:()=>randomBytes(32).toString('base64url'),
 sixDigits:()=>String(randomInt(0,1000000)).padStart(6,'0'),
 constantTimeEqual:(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[a-f0-9]{64}$/.test(a)&&/^[a-f0-9]{64}$/.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'))
};
// Recovery approval is explicitly provisioned by the local fixture, never by browser input.
const recoveryApproval={proofId:randomUUID(),parentId,studentId,policyVersion:'qa-recovery-v1',purpose:'pin-recovery',approved:true};
const resolveRecoverySnapshot=(actor,state,now)=>{
 if(typeof actor!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(actor)||!Number.isSafeInteger(now))return null;
 const sessionDigest=parentCrypto.sessionDigest(actor),accountId=parentCrypto.identityDigest('parent-preview-session',fictionalRecipient);
 const sessions=(state.parentEmailSessions??[]).filter(x=>x.sessionDigest===sessionDigest);
 if(sessions.length!==1)return null;
 const session=sessions[0],expiresAt=typeof session.expiresAt==='number'?session.expiresAt:Date.parse(session.expiresAt),createdAt=typeof session.createdAt==='number'?session.createdAt:Date.parse(session.createdAt);
 if(session.accountType!=='student-email-proof-v2'||session.accountId!==accountId||session.revokedAt!==null||!Number.isSafeInteger(expiresAt)||expiresAt-createdAt!==300000||now<createdAt||now>=expiresAt)return null;
 const consents=(state.parentConsents??[]).filter(x=>x.sessionDigest===sessionDigest);
 if(consents.length!==1)return null;
 const c=consents[0];
 if(c.accountId!==accountId||c.sessionVersion!==session.stateVersion||c.verified!==true||c.parentId!==parentId||c.studentId!==studentId||c.attemptId!==attemptId||c.consentVersion!=='qa-consent-v1'||!Number.isSafeInteger(c.expiresAt)||c.expiresAt<=now||c.expiresAt>expiresAt)return null;
 const students=state.students.filter(x=>x.id===studentId&&x.parentId===parentId);
 if(students.length!==1||!students[0].credentialVersion||(state.recoveryReceipts??[]).some(x=>x.proofId===recoveryApproval.proofId))return null;
 return {...recoveryApproval,credentialVersion:students[0].credentialVersion,expiresAt:c.expiresAt};
};
let mailWindow=0,mailCount=0;
const parentPolicy={
 selectRecipient:(request,email)=>admit(request,'student')&&email===fictionalRecipient,
 reserveEmail:(request,email)=>{
  if(!admit(request,'student')||email!==fictionalRecipient)return false;
  const now=clock();if(now-mailWindow>=3600000){mailWindow=now;mailCount=0;}
  if(mailCount>=5)return false;mailCount++;return true;
 },
 mailerFor:async email=>email===fictionalRecipient?{sendParentCode:async(recipient,code,ttl,challengeId)=>{
  if(recipient!==fictionalRecipient||!/^[0-9]{6}$/.test(code)||ttl!==300000)throw Error('INVALID_FICTIONAL_MAIL');
  writeFileSync(join(dir,'parent-otp-'+randomUUID()+'.json'),JSON.stringify({recipient,code,expiresAt:clock()+ttl,challengeId}),{flag:'wx',mode:0o600});
 }}:null,
 selectApprovedConsent:({identity,input})=>identity.accountId===parentCrypto.identityDigest('parent-preview-session',fictionalRecipient)&&input.attemptId===attemptId&&input.consentVersion==='qa-consent-v1'?{approved:true,attemptId,parentId,studentId,consentVersion:'qa-consent-v1'}:null,
 resolveParentContext:({actor,identity,state,now})=>{if(identity.accountId!==parentCrypto.identityDigest('parent-preview-session',fictionalRecipient))return null;const consent=state.parentConsents?.find(row=>row.sessionDigest===parentCrypto.sessionDigest(actor)&&row.attemptId===attemptId&&row.consentVersion==='qa-consent-v1'&&row.verified===true&&row.expiresAt>now);const proof=resolveRecoverySnapshot(actor,state,now);return {attemptId,consentVersion:'qa-consent-v1',consentNotice:'Fictional local QA only: a test parent may create one fictional student record and use a signed fictional payment event. Do not enter real child details or send real email. This consent applies only to the disposable local test authority.',recoveryProofId:proof?.proofId??null,consentRecorded:!!consent};},
 authorizeRecoveryView:(actor,state,now,proofId)=>{const p=resolveRecoverySnapshot(actor,state,now);return p&&p.proofId===proofId?{proofId,state:'ready',expiresAt:p.expiresAt}:null;},resolveRecoverySnapshot
};
// Shared configuration is assembled incrementally; legacy launcher remains until all required adapters exist.
// Fictional provider receipts are scoped to this process; no network transport.
const sandboxEnv={HITPAY_API_BASE_URL:'https://api.sandbox.hit-pay.com',HITPAY_BUSINESS_ID:'qa-business',HITPAY_WEBHOOK_SALT:randomBytes(32).toString('hex')};
const checkoutReceipts=new Map(),settlements=new Map();
const checkoutOrigin='https://sandbox.hit-pay.com';
const isAllowedCheckoutUrl=value=>{
 try{const u=new URL(value);return u.origin===checkoutOrigin&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/qa\/[0-9a-f-]{36}$/.test(u.pathname);}catch{return false;}
};
const checkout={
 isAllowedCheckoutUrl,
 create:async input=>{
  if(input.attemptId!==attemptId||input.environment!=='sandbox'||input.kind!=='manual-membership'||input.amountMinor!==36000||input.currency!=='MYR'||!/^[0-9a-f-]{36}$/.test(input.operationId))return null;
  if(checkoutReceipts.has(input.operationId))return null;
  const providerRef=randomUUID(),receipt={...input,providerRef,checkoutUrl:checkoutOrigin+'/qa/'+providerRef};
  // Prepare a signed fictional event for owner-local delivery after checkout acceptance.
  const raw=Buffer.from(JSON.stringify({id:providerRef,business_id:sandboxEnv.HITPAY_BUSINESS_ID,reference_number:'bes-v2-'+input.operationId}));
  const signature=createHmac('sha256',sandboxEnv.HITPAY_WEBHOOK_SALT).update(raw).digest('hex');
  const evidenceRef=signatures.digest(raw);
  const settlement={authenticated:true,businessId:sandboxEnv.HITPAY_BUSINESS_ID,environment:'sandbox',kind:'manual-membership',amountMinor:36000,currency:'MYR',state:'succeeded',refundedMinor:0,providerRef:randomUUID(),checkoutOperationId:input.operationId,checkoutProviderRef:providerRef,evidenceRef,paidAt:clock()};
  writeFileSync(join(dir,'payment-event-'+input.operationId+'.json'),JSON.stringify({raw:raw.toString('base64'),signature}),{flag:'wx',mode:0o600});
  checkoutReceipts.set(input.operationId,receipt);settlements.set(input.operationId,settlement);return {...receipt};
 },
 lookup:async input=>{
  const r=checkoutReceipts.get(input.operationId);
  return r&&Object.keys(input).every(k=>r[k]===input[k])?{...r}:null;
 }
};
const deliverFixtureEvent=async(operationId,providerRef)=>{
 const receipt=checkoutReceipts.get(operationId);
 if(!receipt||receipt.providerRef!==providerRef||!settlements.has(operationId))return null;
 const event=JSON.parse(readFileSync(join(dir,'payment-event-'+operationId+'.json'),'utf8'));
 return {raw:Buffer.from(event.raw,'base64'),signature:event.signature};
};
const lookupSettlement=async ({operationId,checkoutProviderRef,businessId,eventKeys})=>{
 const r=checkoutReceipts.get(operationId),s=settlements.get(operationId);
 if(!r||!s||r.providerRef!==checkoutProviderRef||businessId!==sandboxEnv.HITPAY_BUSINESS_ID||!eventKeys.includes(s.evidenceRef))return null;
 return {...s};
};
// Explicit fictional notification policy: optional notices require existing preference gate.
const noticePolicyVersion='qa-notice-v1',noticeKinds=['booking-reminder'];
const noticeReceipts=new Map();
const resolveNotice=(row,state,now)=>{
 if(row.studentId!==studentId||!noticeKinds.includes(row.kind)||!Number.isSafeInteger(now))return null;
 return {bindingVersion:noticePolicyVersion,studentId,kind:row.kind,recipient:fictionalRecipient};
};
const notification={
 resolvePolicy:({principal})=>principal?.role==='student'&&principal.studentId===studentId?{version:noticePolicyVersion,optionalKinds:[...noticeKinds]}:null,
 classify:({row})=>row.studentId===studentId&&noticeKinds.includes(row.kind)?{mode:'optional',policyVersion:noticePolicyVersion}:null,
 selectDue:({row,state,now})=>!!resolveNotice(row,state,now)&&Number.isSafeInteger(row.dueAt)&&row.dueAt<=now,
 provider:{
  resolve:resolveNotice,
  isDue:(row,state,now)=>!!resolveNotice(row,state,now)&&Number.isSafeInteger(row.dueAt)&&row.dueAt<=now,
  send:async({operationId,target})=>{
   if(!/^[0-9a-f-]{36}$/.test(operationId)||target?.recipient!==fictionalRecipient||target.studentId!==studentId||target.bindingVersion!==noticePolicyVersion||!noticeKinds.includes(target.kind)||noticeReceipts.has(operationId))return null;
   const receipt={operationId,providerRef:randomUUID(),status:'accepted'};
   writeFileSync(join(dir,'notice-'+operationId+'.json'),JSON.stringify({target,receipt}),{flag:'wx',mode:0o600});
   noticeReceipts.set(operationId,{target:structuredClone(target),receipt});return {...receipt};
  },
  lookup:async({operationId,target})=>{const r=noticeReceipts.get(operationId);return r&&JSON.stringify(r.target)===JSON.stringify(target)?{...r.receipt}:null;}
 }
};
// Academic policy shares the fictional catalogue and existing ledger factory.
const initializeAcademic=({studentId:id})=>id===studentId?{ledger:createLearningLedger(id,randomUUID()),catalog:catalog()}:null;
const resolvePeriod=async({paidAt})=>Number.isSafeInteger(paidAt)&&paidAt>0?{startAt:paidAt,endAtExclusive:paidAt+86400000}:null;
// Unapproved course paths and document metadata remain unavailable.
const learningOptions={resolveCoursePath:()=>null,lookupWixDocument:()=>null,draftCheckpointApproved:false};
const registrationPolicy={approveAction:({action,proof,attempt,now})=>['begin','checkout/open','checkout/recover','checkout/reconcile','complete'].includes(action)&&proof?.attemptId===attemptId&&proof.parentId===parentId&&proof.studentId===studentId&&proof.consentVersion==='qa-consent-v1'&&proof.verified===true&&proof.expiresAt>now&&(!attempt||attempt.id===attemptId&&attempt.parentId===parentId&&attempt.studentId===studentId&&attempt.consentVersion==='qa-consent-v1')};
const sharedOptions={httpOptions:{parentCrypto,parentPolicy,registrationPolicy,payment:{signatures,checkout,lookupSettlement,deliverFixtureEvent},notification,studentPolicy:{initializeAcademic,resolvePeriod,resolveAdmin:async()=>null,limits:{global:100,nickname:5,windowMs:60000,sessionMs:12*3600000}}},learningOptions,centreOptions:{timerPolicy:'student-start',allowAdjustment:()=>true}};
const prepareFictionalAccounts=async accounts=>{
 const now=clock();proof.set(attemptId,{attemptId,studentId,parentId,consentVersion:'qa-consent-v1',verified:true,expiresAt:now+300000});
 const began=await accounts.begin(attemptId,attemptId);if(!began.ok)throw Error('QA_REGISTRATION_FAILED');
 payment.set(attemptId,{environment:'sandbox',kind:'manual-membership',authenticated:true,state:'succeeded',refundedMinor:0,currency:'MYR',providerRef:randomUUID(),evidenceRef:randomUUID(),paidAt:now,attemptId,studentId,parentId,amountMinor:36000});
 if(!(await accounts.reconcile(attemptId)).ok||!(await accounts.complete(attemptId,{attemptId,fullName:'Fictional QA Student',dob:'2014-01-01',nickname:'QAStudent',pin})).ok)throw Error('QA_ENROLLMENT_FAILED');
};
let app;
try{
 if(process.env.VERCEL)throw Error('LOCAL_QA_ONLY');
 process.env.V2_LOCAL_AUTHORITY='isolated-local-test';
 process.env.VERCEL_ENV='preview';
 app=await startPrivateQaApplication({scope:'isolated-local-test',port,tls,store,env:{...sandboxEnv,VERCEL_ENV:'preview',V2_LOCAL_AUTHORITY:'isolated-local-test',STUDENT_AUTH_SECRET:randomBytes(32).toString('hex')},clock,limits:{global:100,nickname:5,windowMs:60000,sessionMs:12*3600000},providers:{mode:'fictional-only',resolveParentProof:async id=>proof.get(id),observePayment:async id=>payment.get(id)},policies:{initializeAcademic:({studentId})=>({ledger:createLearningLedger(studentId,randomUUID()),catalog:catalog()}),resolvePeriod:async({paidAt})=>({startAt:paidAt,endAtExclusive:paidAt+86400000}),timerPolicy:'student-start',allowAdjustment:()=>true},admit,resolveAdminSnapshot:admin,sharedOptions,createServerEntry:createServerEntryWithIsolatedV2,...bundle});
 // Local-only ephemeral browser admission details. Never publish or screenshot this file.
 const ticket=join(dir,'browser-admission.json');
 writeFileSync(ticket,JSON.stringify({scope:'fictional-only',origin:app.origin,header:'x-bsr-qa-admission',studentToken,adminToken,fictionalRecipient,attemptId,consentVersion:'qa-consent-v1',recoveryProofId:recoveryApproval.proofId},null,2),{flag:'wx',mode:0o600});
 console.log('Private fictional QA listening at '+app.origin+'; owner-local admission file: '+ticket);
 const stop=async()=>{try{await app.close();}finally{store.close();}};process.once('SIGINT',stop);process.once('SIGTERM',stop);
}catch(error){if(app)await app.close();store.close();throw error;}
