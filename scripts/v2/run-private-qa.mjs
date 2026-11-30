// Owner-local synthetic application launcher. Never execute through an unapproved Terminal queue.
import {randomBytes,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {chmodSync,lstatSync,mkdtempSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openDevAuthority} from './backend/dev-authority.mjs';
import {createLearningLedger} from '../j12345/v2-learning-ledger.mjs';
import {loadPrivateQaBundle} from './private-qa-bundle.mjs';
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
const prepareFictionalAccounts=async accounts=>{
 const now=clock();proof.set(attemptId,{attemptId,studentId,parentId,consentVersion:'qa-consent-v1',verified:true,expiresAt:now+300000});
 const began=await accounts.begin(attemptId,attemptId);if(!began.ok)throw Error('QA_REGISTRATION_FAILED');
 payment.set(attemptId,{environment:'sandbox',kind:'manual-membership',authenticated:true,state:'succeeded',refundedMinor:0,currency:'MYR',providerRef:randomUUID(),evidenceRef:randomUUID(),paidAt:now,attemptId,studentId,parentId,amountMinor:36000});
 if(!(await accounts.reconcile(attemptId)).ok||!(await accounts.complete(attemptId,{attemptId,fullName:'Fictional QA Student',dob:'2014-01-01',nickname:'QAStudent',pin})).ok)throw Error('QA_ENROLLMENT_FAILED');
};
let app;
try{
 app=await startPrivateQaApplication({scope:'isolated-local-test',port,tls,store,env:{VERCEL_ENV:'preview',V2_LOCAL_AUTHORITY:'isolated-local-test',STUDENT_AUTH_SECRET:randomBytes(32).toString('hex')},clock,limits:{global:100,nickname:5,windowMs:60000,sessionMs:12*3600000},providers:{mode:'fictional-only',resolveParentProof:async id=>proof.get(id),observePayment:async id=>payment.get(id)},policies:{initializeAcademic:({studentId})=>({ledger:createLearningLedger(studentId,randomUUID()),catalog:catalog()}),resolvePeriod:async({paidAt})=>({startAt:paidAt,endAtExclusive:paidAt+86400000}),timerPolicy:'student-start',allowAdjustment:()=>true},admit,resolveAdminSnapshot:admin,prepareFictionalAccounts,...bundle});
 // Local-only ephemeral browser admission details. Never publish or screenshot this file.
 const ticket=join(dir,'browser-admission.json');
 writeFileSync(ticket,JSON.stringify({scope:'fictional-only',origin:app.origin,header:'x-bsr-qa-admission',studentToken,adminToken,nickname:'QAStudent',pin},null,2),{flag:'wx',mode:0o600});
 console.log('Private fictional QA listening at '+app.origin+'; owner-local admission file: '+ticket);
 const stop=async()=>{try{await app.close();}finally{store.close();}};process.once('SIGINT',stop);process.once('SIGTERM',stop);
}catch(error){if(app)await app.close();store.close();throw error;}
