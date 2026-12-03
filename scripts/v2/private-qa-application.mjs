// Same existing SQLite authority and service composition, local-only. No fallback identity or provider.
import {composeIsolatedV2Http} from './backend/service-composition.mjs';
import {createLocalAuthRuntime} from './backend/auth-runtime.mjs';
import {createLocalCentreRuntime} from './backend/centre-runtime.mjs';
import {mapAdminAction} from './backend/admin-centre.mjs';
import {membershipStatus} from './backend/booking-fixture.mjs';
import {createLearningService} from '../j12345/v2-learning-ledger.mjs';
import {learningBoundary,isCommand,principalScope} from '../../src/lib/v2/contracts.mjs';
import {grantView} from '../../src/lib/v2/read-contracts.mjs';
import {createStudentDashboardReader} from './student-dashboard.mjs';
import {createV2LocalDispatcher} from './local-dispatcher.mjs';
import {createPrivateQaMount} from './private-qa-mount.mjs';
import {startPrivateQaServer} from './private-qa-server.mjs';
export async function startPrivateQaApplication({scope,port,tls,store,env,clock=Date.now,limits,providers,policies,admit,resolveAdminSnapshot,renderStudent,renderAdmin,readAsset,prepareFictionalAccounts,sharedOptions,createServerEntry}){
 if(scope!=='isolated-local-test'||!Number.isInteger(port)||port<1024||port>65535||typeof admit!=='function'||typeof resolveAdminSnapshot!=='function'||providers?.mode!=='fictional-only'||typeof providers?.resolveParentProof!=='function'||typeof providers?.observePayment!=='function'||typeof policies?.initializeAcademic!=='function'||typeof policies?.resolvePeriod!=='function'||typeof renderStudent!=='function'||typeof renderAdmin!=='function')throw Error('REVIEWED_QA_APPLICATION_REQUIRED');
 const origin='https://127.0.0.1:'+port;
 if(sharedOptions!==undefined){
  if(providers.mode!=='fictional-only'||prepareFictionalAccounts!==undefined)throw Error('SHARED_QA_CONFIGURATION_REQUIRED');
  const approveRequest=(request,op)=>admit(request,op.startsWith('admin/')||(op==='commands/status'&&new URL(request.url).searchParams.getAll('operation').some(x=>x.startsWith('admin/')))?'admin':'student');
  const runtime=await composeIsolatedV2Http({...sharedOptions,scope,env,store,origin,clock,approveRequest,mapAdminAction,centreOptions:{...sharedOptions.centreOptions,projectGrant:grantView,resolveCentreAdminSnapshot:resolveAdminSnapshot,resolveAdminSnapshot}});
  const handle=createPrivateQaMount({scope,origin,dispatch:runtime.dispatch,admit,renderStudent:request=>renderStudent({request,origin}),renderAdmin:request=>renderAdmin({request,origin}),readAsset});
  // Optional server-owned entry receives the already admission-checked mount, never the raw dispatcher.
  const entry=createServerEntry===undefined?null:createServerEntry({dispatch:handle},origin);
  if(entry!==null&&typeof entry?.fetch!=='function')throw Error('INVALID_ISOLATED_SERVER_ENTRY');
  const listener=await startPrivateQaServer({scope,port,tls,handle:entry?request=>entry.fetch(request,env,undefined):handle});
  return {origin:listener.origin,close:listener.close};
 }
 const auth=await createLocalAuthRuntime({origin,env,store,clock,limits,resolveParentProof:providers.resolveParentProof,observePayment:providers.observePayment,resolvePeriod:policies.resolvePeriod,initializeAcademic:policies.initializeAcademic,resolveAdmin:async()=>null});
 // Both admin paths share the exact same trusted synchronous identity resolver.
 if(prepareFictionalAccounts!==undefined){if(typeof prepareFictionalAccounts!=='function')throw Error('INVALID_QA_BOOTSTRAP');await prepareFictionalAccounts(auth.accounts);}
 const centre=createLocalCentreRuntime({scope,store,auth,clock,projectGrant:grantView,resolveCentreAdminSnapshot:resolveAdminSnapshot,resolveAdminSnapshot,timerPolicy:policies.timerPolicy,allowAdjustment:policies.allowAdjustment,selectWaiter:policies.selectWaiter,resolveVerifiedActivityEvidence:providers.resolveVerifiedActivityEvidence});
 const learning=createLearningService({authority:centre.authority,boundary:learningBoundary,isCommand,principalScope});
 const dashboard=createStudentDashboardReader({scope,store,auth,learning,readGrant:centre.readGrant,membershipStatus,clock});
 const approveRequest=async(request,op)=>admit(request,op.startsWith('admin/')||(op==='commands/status'&&new URL(request.url).searchParams.getAll('operation').some(x=>x.startsWith('admin/')))?'admin':'student');
 const dispatch=createV2LocalDispatcher({scope,origin,auth,centre,learning,approveRequest,mapAdminAction,readDashboard:dashboard,clock});
 const handle=createPrivateQaMount({scope,origin,dispatch,admit,renderStudent:request=>renderStudent({request,origin}),renderAdmin:request=>renderAdmin({request,origin}),readAsset});
 const listener=await startPrivateQaServer({scope,port,tls,handle});
 return {origin:listener.origin,close:listener.close};
}
