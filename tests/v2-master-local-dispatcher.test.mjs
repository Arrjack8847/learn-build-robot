import test from 'node:test';
import assert from 'node:assert/strict';
import {createV2LocalDispatcher} from '../scripts/v2/local-dispatcher.mjs';
const origin='https://isolated.example',requestId='request-1',version='version-1';
const command={requestId,expectedVersion:version,input:{slotId:'slot-1'}};
const committed={status:'committed',version,auditRef:'audit-1'};
function fixture({admit=true,receipt=committed,scope='isolated-local-test',mapAdminAction,readAcademic,adminReadModules}={}){
 const calls=[];const value={ok:true,version,value:{sample:true}};
 const auth={handle:async r=>{calls.push(['auth',r]);return new Response('auth');}};
 const centre={slots:async r=>{calls.push(['slots',r]);return value;},readGrant:async r=>{calls.push(['grant',r]);return value;},adminAssessments:async r=>{calls.push(['assessments',r]);return value;},command:async(r,op,c)=>{calls.push([op,r,c]);return value;},commandStatus:async(r,op,id)=>{calls.push(['status',r,op,id]);if(receipt instanceof Error)throw receipt;return receipt;}};
 centre.readAdminModule=async(r,module)=>{calls.push(['admin-module',r,module]);return value;};
 const learning={command:async(r,op,c)=>{calls.push([op,r,c]);return value;}};
 const dispatch=createV2LocalDispatcher({scope,origin,auth,centre,learning,approveRequest:async()=>admit,mapAdminAction,readAcademic,adminReadModules,clock:()=>123});
 const request=(path,method='GET',payload,headers={})=>new Request(origin+'/api/v2/'+path,{method,headers:{'sec-fetch-site':'same-origin',...(method==='POST'?{origin,'content-type':'application/json'}:{}),...headers},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
 return {calls,dispatch,request};
}
test('local scope and trusted admission are mandatory',async()=>{assert.throws(()=>fixture({scope:'production'}),/REVIEWED_LOCAL_BINDINGS_REQUIRED/);const f=fixture({admit:false});assert.equal((await f.dispatch(f.request('booking/slots'))).status,403);assert.equal(f.calls.length,0);});
test('cross-origin and unsupported internal commands cannot reach services',async()=>{const f=fixture();assert.equal((await f.dispatch(f.request('booking/create','POST',command,{origin:'https://foreign.example'}))).status,403);assert.equal((await f.dispatch(f.request('internal/verified-activity','POST',command))).status,404);assert.equal(f.calls.length,0);});
test('reads preserve fixture label, version and no-store',async()=>{const f=fixture();for(const path of ['booking/slots','learning/grant','admin/module/assessments']){const r=await f.dispatch(f.request(path));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(await r.json().then(({requestId,...rest})=>rest),{ok:true,value:{sample:true},version,source:'fixture',serverNow:123});}assert.equal(f.calls.length,3);});
test('centre command acknowledges only a scoped durable receipt',async()=>{const f=fixture(),req=f.request('booking/create','POST',command);const r=await f.dispatch(req);assert.deepEqual(await r.json(),{ok:true,value:committed,version,source:'fixture',requestId,serverNow:123});assert.deepEqual(f.calls,[['booking/create',req,command],['status',req,'booking/create',requestId]]);const uncertain=fixture({receipt:{status:'unconfirmed'}});assert.equal((await uncertain.dispatch(uncertain.request('booking/create','POST',command))).status,503);});
test('status lookup is read-only and rejects duplicate or unmounted operations',async()=>{const f=fixture(),req=f.request('commands/status?operation=booking/create&requestId=request-1');assert.equal((await f.dispatch(req)).status,200);assert.deepEqual(f.calls,[['status',req,'booking/create',requestId]]);for(const path of ['commands/status?operation=booking/create&requestId=request-1&requestId=request-2','commands/status?operation=internal/verified-activity&requestId=request-1'])assert.equal((await f.dispatch(f.request(path))).status,400);assert.equal(f.calls.length,1);});
test('admin assessment alias and status share the dedicated authority',async()=>{const f=fixture(),cmd={...command,input:{action:'pass',targetId:'attempt-1',reason:'Fictional inspection'}},req=f.request('admin/command','POST',cmd);assert.equal((await f.dispatch(req)).status,200);assert.deepEqual(f.calls[0],['admin/final-build/decide',req,{...command,input:{attemptId:'attempt-1',decision:'pass',reason:'Fictional inspection'}}]);assert.deepEqual(f.calls[1],['status',req,'admin/final-build/decide',requestId]);const status=f.request('commands/status?operation=admin/command&requestId=request-1');assert.equal((await f.dispatch(status)).status,200);assert.deepEqual(f.calls[2],['status',status,'admin/final-build/decide',requestId]);assert.equal((await f.dispatch(f.request('admin/command','POST',{...cmd,input:{action:'checkIn',targetId:'booking-1',reason:'Fictional'}}))).status,409);assert.equal(f.calls.length,3);});
test('academic commands and auth use existing services without another identity system',async()=>{const f=fixture(),req=f.request('quiz/begin','POST',{...command,input:{activityId:'quiz-1'}});assert.equal((await f.dispatch(req)).status,200);assert.equal(f.calls[0][0],'quiz/begin');assert.equal((await f.dispatch(f.request('auth/sign-in','POST',{nickname:'Robot',pin:'123456'}))).status,200);assert.equal(f.calls[1][0],'auth');assert.equal((await f.dispatch(f.request('quiz/checkpoint','POST',command))).status,404);assert.equal(f.calls.length,2);});
test('transport exceptions fail closed without leaking private errors',async()=>{const f=fixture({receipt:new Error('private backend detail')});const r=await f.dispatch(f.request('booking/create','POST',command));assert.equal(r.status,503);assert.equal((await r.json()).code,'UNAVAILABLE');});

test('reviewed centre module and signed action dispatch use the same generic receipt authority',async()=>{
 const mapped={operation:'admin/grant/adjust',command:{...command,input:{grantId:'grant-1',minutes:-5,reason:'Fictional adjustment'}}};
 const f=fixture({mapAdminAction:c=>{assert.equal(c.expectedVersion,version);return {ok:true,...mapped};}});
 const get=f.request('admin/module/sessions');assert.equal((await f.dispatch(get)).status,200);assert.deepEqual(f.calls[0],['admin-module',get,'sessions']);
 const req=f.request('admin/command','POST',{...command,input:{action:'shorten',targetId:'grant-1',minutes:5,reason:'Fictional adjustment'}});
 const r=await f.dispatch(req);assert.equal(r.status,200);assert.deepEqual(f.calls[1],['admin/grant/adjust',req,mapped.command]);assert.deepEqual(f.calls[2],['status',req,'admin/command',requestId]);
 const status=f.request('commands/status?operation=admin/command&requestId=request-1');assert.equal((await f.dispatch(status)).status,200);assert.deepEqual(f.calls[3],['status',status,'admin/command',requestId]);
 assert.equal((await f.dispatch(f.request('admin/module/reports'))).status,404);assert.equal(f.calls.length,4);
});
test('extended admin denies unsafe mapping and never turns an unknown receipt into success',async()=>{
 const reqBody={...command,input:{action:'checkIn',targetId:'booking-1',reason:'Fictional arrival'}};
 const mapping=()=>({ok:true,operation:'admin/attendance/confirm',command:{...command,input:{bookingId:'booking-1',reason:'Fictional arrival'}}});
 const denied=fixture({mapAdminAction:mapping,admit:false});assert.equal((await denied.dispatch(denied.request('admin/command','POST',reqBody))).status,403);assert.equal(denied.calls.length,0);
 const unknown=fixture({mapAdminAction:mapping,receipt:{status:'unconfirmed'}});assert.equal((await unknown.dispatch(unknown.request('admin/command','POST',reqBody))).status,503);assert.equal(unknown.calls[1][2],'admin/command');
 const bad=fixture({mapAdminAction:()=>({ok:true,operation:'internal/verified-activity',command})});assert.equal((await bad.dispatch(bad.request('admin/command','POST',reqBody))).status,503);assert.equal(bad.calls.length,0);
 const changed=fixture({mapAdminAction:()=>({...mapping(),command:{...command,expectedVersion:'other'}})});assert.equal((await changed.dispatch(changed.request('admin/command','POST',reqBody))).status,503);assert.equal(changed.calls.length,0);
});

test('explicit expanded admin scope routes every module through the same trusted reader',async()=>{
 const modules=['overview','students','bookings','sessions','memberships','payments','violations','assessments','content','announcements','reports','settings'];
 const f=fixture({mapAdminAction:()=>null,adminReadModules:modules});
 for(const m of modules){const req=f.request('admin/module/'+m);const r=await f.dispatch(req);assert.equal(r.status,200);assert.deepEqual(f.calls.at(-1),['admin-module',req,m]);}
 assert.equal((await f.dispatch(f.request('admin/module/unknown'))).status,404);
 const denied=fixture({admit:false,mapAdminAction:()=>null,adminReadModules:modules});assert.equal((await denied.dispatch(denied.request('admin/module/students'))).status,403);assert.equal(denied.calls.length,0);
 assert.throws(()=>fixture({adminReadModules:['students','students']}),/REVIEWED_ADMIN_BINDINGS_REQUIRED/);
});
test('four academic reads preserve exact request, snapshot version, server timestamp and fixture label',async()=>{
 const seen=[];const f=fixture({readAcademic:async(req,op)=>{seen.push([req,op]);return {ok:true,version:'ledger-v1',serverNow:100,value:{studentId:'student-a'}};}});
 for(const path of ['learning/history','learning/resume?level=2','learning/quiz-review?attemptId=q1','learning/course-access?path=%2Fprojects%2Frobot&documentId=pdf-0001']){
  const req=f.request(path),r=await f.dispatch(req);assert.equal(r.status,200);const b=await r.json();assert.equal(b.version,'ledger-v1');assert.equal(b.serverNow,100);assert.equal(b.source,'fixture');assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(seen.at(-1),[req,path.split('?')[0]]);
 }
 assert.equal((await f.dispatch(f.request('booking/slots?level=2'))).status,400);assert.equal(seen.length,4);
});
test('academic reads deny absent admission and malformed snapshot without disclosure',async()=>{
 let count=0;const readAcademic=async()=>{count++;return {ok:true,version:'absent',serverNow:124,value:{url:'private'}};};
 const f=fixture({readAcademic,admit:false});assert.equal((await f.dispatch(f.request('learning/history'))).status,403);assert.equal(count,0);
 const g=fixture({readAcademic});const response=await g.dispatch(g.request('learning/history'));assert.equal(response.status,503);assert.equal((await response.json()).value,undefined);
 const h=fixture({readAcademic:async()=>({ok:false,code:'LEVEL_LOCKED'})});assert.equal((await h.dispatch(h.request('learning/resume?level=6'))).status,403);
});
