import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareReportPlan} from '../src/components/v2/admin/report-plan.mjs';
const definition = {id:'fictional',version:'d1',timezone:'Asia/Kuala_Lumpur',formats:['xlsx','pdf'],columns:[{key:'kind',label:'Fixture status',type:'enum',values:['Sample']},{key:'quantity',label:'Fixture count',type:'count',signed:false},{key:'amount',label:'Fixture amount sen',type:'minorMYR',signed:true}]};
const batch = {definitionId:'fictional',definitionVersion:'d1',scopeRef:'scope1',snapshotVersion:'snap1',startAt:100,endAtExclusive:200,asOf:250,rowCount:2,rows:[{id:'private1',cells:{kind:'Sample',quantity:2,amount:36000}},{id:'private2',cells:{kind:'Sample',quantity:1,amount:-1000}}],totals:{quantity:3,amount:35000}};
const run = (d=definition,b=batch,f='xlsx') => prepareReportPlan(d,b,f);
test('explicit fictional definition prepares both formats without identifiers or financial interpretation',()=>{
  for(const format of ['xlsx','pdf']) {const r=run(definition,batch,format);assert.equal(r.ok,true);assert.deepEqual(r.value.rows,[['Sample',2,36000],['Sample',1,-1000]]);assert.deepEqual(r.value.totals,[null,3,35000]);assert.equal(r.value.format,format);assert.equal(JSON.stringify(r.value).includes('private1'),false);}
});
test('no definition, unsupported format or unapproved format fails closed',()=>{
  assert.equal(run(null).code,'POLICY_PENDING');assert.equal(run(definition,batch,'csv').code,'INVALID_INPUT');assert.equal(run({...definition,formats:['pdf']}).code,'POLICY_PENDING');
});
test('version, scope, window and completeness must match',()=>{
  for(const patch of [{definitionVersion:'d2'},{scopeRef:''},{snapshotVersion:'absent'},{startAt:200},{asOf:99},{rowCount:3}])assert.equal(run(definition,{...batch,...patch}).code,'UNAVAILABLE');
});
test('duplicate ids and unexpected row or cell fields fail closed',()=>{
  for(const rows of [[batch.rows[0],batch.rows[0]],[{...batch.rows[0],email:'secret'},batch.rows[1]],[{...batch.rows[0],cells:{...batch.rows[0].cells,email:'secret'}},batch.rows[1]]])assert.equal(run(definition,{...batch,rows}).code,'UNAVAILABLE');
});
test('formula-like headers and enum labels, duplicate columns and unsigned counts rejected',()=>{
  for(const col of [{...definition.columns[0],label:'=SUM(A1)'},{...definition.columns[0],values:['+payload']},{...definition.columns[0],key:'quantity'},{...definition.columns[1],signed:true}])assert.equal(run({...definition,columns:[col,...definition.columns.slice(1)]}).code,'POLICY_PENDING');
  assert.equal(run(definition,{...batch,rows:[{...batch.rows[0],cells:{...batch.rows[0].cells,quantity:-1}},batch.rows[1]]}).code,'UNAVAILABLE');
});
test('totals must reconcile exactly in integer sen and count',()=>{
  assert.equal(run(definition,{...batch,totals:{quantity:3,amount:34999}}).code,'CONFLICT');
  assert.equal(run(definition,{...batch,totals:{quantity:3,amount:35000.1}}).code,'CONFLICT');
  assert.equal(run(definition,{...batch,rows:[{...batch.rows[0],cells:{...batch.rows[0].cells,amount:Number.MAX_SAFE_INTEGER}}, {...batch.rows[1],cells:{...batch.rows[1].cells,amount:1}}],totals:{quantity:3,amount:Number.MAX_SAFE_INTEGER}}).code,'CONFLICT');
});
test('empty scoped report is valid only with reconciled zero totals',()=>{
  assert.equal(run(definition,{...batch,rowCount:0,rows:[],totals:{quantity:0,amount:0}}).ok,true);
  assert.equal(run(definition,{...batch,rowCount:0,rows:[],totals:{quantity:0,amount:1}}).code,'CONFLICT');
});
