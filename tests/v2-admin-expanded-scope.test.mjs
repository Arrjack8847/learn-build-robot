import test from 'node:test';
import assert from 'node:assert/strict';
import {adminScope,adminJournalKey,expandedAdminModules,operationsReadModules,validOperationsPage} from '../src/components/v2/admin/admin-scope.mjs';
const transport=async()=>{throw Error('unexpected network')};
const old=['bookings','sessions','assessments'];
const row={id:'metric',version:'v1',title:'Count',detail:'0',status:'snapshot',allowedActions:[]};
const page=(module,rows=[row])=>({version:'v1',value:{actorLabel:'Centre operator',readable:[module],rows,cursor:null}});
test('explicit complete twelve-module QA scope and nine read-only contracts',()=>{
  assert.equal(expandedAdminModules.length,12);assert.equal(new Set(expandedAdminModules).size,12);assert.equal(operationsReadModules.length,9);
  assert.deepEqual(adminScope('isolated-fixture',transport,[...expandedAdminModules].reverse()),{source:'fixture',snapshotMode:'isolated-fixture'});
  for(const module of operationsReadModules)assert.equal(validOperationsPage(page(module),module),true);
});
test('legacy three-module scope and recovery namespace preserved',()=>{
  for(const modules of [old,['bookings']])assert.equal(adminScope('isolated-fixture',transport,modules).source,'fixture');
  assert.notEqual(adminJournalKey('verified'),adminJournalKey('isolated-fixture'));
  assert.equal(validOperationsPage({value:null},'bookings'),true);
});
test('rejects implicit, incomplete, duplicate, foreign and raw-fetch expanded scope',()=>{
  for(const modules of [undefined,[],['reports'],expandedAdminModules.slice(1),[...expandedAdminModules,'reports'],[...expandedAdminModules.slice(1),'foreign']])assert.throws(()=>adminScope('isolated-fixture',transport,modules));
  assert.throws(()=>adminScope('isolated-fixture',globalThis.fetch,expandedAdminModules));
  assert.equal(adminScope('verified',transport,expandedAdminModules).source,'verified');
});
test('new read projections reject actions, extra fields and incorrect aggregate versions',()=>{
  for(const module of operationsReadModules)for(const changed of [{...row,allowedActions:['refund']},{...row,email:'private@example.test'},{...row,version:'stale'}])assert.equal(validOperationsPage(page(module,[changed]),module),false);
});
test('new projections require exact module, shape, cursor and bounded rows',()=>{
  const body=page('students');
  for(const change of [{readable:['students','reports']},{readable:['reports']},{cursor:'next'},{extra:'private'},{rows:Array(101).fill(row)}])assert.equal(validOperationsPage({...body,value:{...body.value,...change}},'students'),false);
  assert.equal(validOperationsPage(page('students',[]),'students'),true);
});
