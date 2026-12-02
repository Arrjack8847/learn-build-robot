import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdminApiAdapter} from '../src/components/v2/admin/canonical-admin.mjs';
import {expandedAdminModules} from '../src/components/v2/admin/admin-scope.mjs';
const now=1800000000000;
const read=adapter=>adapter.read(new AbortController().signal);
const booking={id:'booking',version:'v1',title:'Booking',detail:'Fictional',status:'booked',allowedActions:['checkIn']};
const command={action:'checkIn',targetId:'booking',expectedVersion:'v1',requestId:'cmd',reason:'QA only'};
function harness(change=(body)=>body, mode='isolated-fixture'){
 const calls=[];
 const adapter=createAdminApiAdapter(async(path,init)=>{
  calls.push({path,init});
  const module=path.split('/').at(-1);
  const source=mode==='verified'?'verified':'fixture';
  const body=init.method==='POST'?{ok:true,requestId:'cmd',serverNow:now,source,version:'v2',value:{status:'committed',version:'v2',auditRef:'audit'}}:
   {ok:true,requestId:'read',serverNow:now,source,version:'v1',value:{actorLabel:'Centre operator',readable:[module],rows:[module==='bookings'?booking:{id:module,version:'v1',title:module,detail:'0',status:'snapshot',allowedActions:[]}],cursor:null}};
  const result=change(body,module);
  return new Response(JSON.stringify(result),{status:result.ok?200:403});
 },undefined,expandedAdminModules,mode);
 return {adapter,calls};
}
test('all twelve canonical reads mount through one injected adapter in both modes',async()=>{
 for(const mode of ['isolated-fixture','verified']){
  const {adapter,calls}=harness(undefined,mode),result=await read(adapter);
  assert.equal(result.ok,true);assert.deepEqual(result.value.readable,expandedAdminModules);
  assert.deepEqual(calls.map(c=>c.path),expandedAdminModules.map(m=>'/api/v2/admin/module/'+m));
  assert.ok(calls.every(c=>c.init.method==='GET'&&c.init.cache==='no-store'&&c.init.credentials==='same-origin'));
  assert.equal(result.value.mode,mode==='verified'?'authorized':'isolated-fixture');
 }
});
test('individual module denial does not grant rows or writes',async()=>{
 const {adapter,calls}=harness((body,module)=>module==='students'?{ok:false,code:'FORBIDDEN',requestId:'deny',serverNow:now}:body);
 const result=await read(adapter);assert.equal(result.ok,true);assert.equal(result.value.readable.length,11);assert.equal(result.value.rows.students,undefined);
 assert.equal((await adapter.execute({...command,action:'refund'})).code,'POLICY_PENDING');assert.equal(calls.length,12);
});
test('invalid new projection clears previously usable snapshot and prevents mutation',async()=>{
 let invalid=false;
 const {adapter,calls}=harness((body,module)=>invalid&&module==='payments'?{...body,value:{...body.value,rows:[{...body.value.rows[0],allowedActions:['refund']}]}}:body);
 assert.equal((await read(adapter)).ok,true);invalid=true;assert.equal((await read(adapter)).code,'UNAVAILABLE');
 assert.equal((await adapter.execute(command)).code,'FORBIDDEN');assert.equal(calls.filter(c=>c.init.method==='POST').length,0);
});
test('legacy audited command remains usable while new writes and reports remain held',async()=>{
 const {adapter,calls}=harness();
 assert.equal((await read(adapter)).ok,true);
 assert.deepEqual(await adapter.execute(command),{ok:true,value:{requestId:'cmd',auditRef:'audit'}});
 assert.equal(adapter.reconciliationState(),'clear');
 assert.equal((await adapter.exportReport('xlsx')).code,'POLICY_PENDING');
 assert.equal((await adapter.exportReport('pdf')).code,'POLICY_PENDING');
 assert.equal(calls.filter(c=>c.init.method==='POST').length,1);
});
