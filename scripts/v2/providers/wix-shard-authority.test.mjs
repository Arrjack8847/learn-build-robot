import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preparePhase2WixShardAuthority} from './wix-shard-authority.mjs';

const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-phase2-wix-providers',WIX_DEV_SITE_ID:'09d613aa-3a95-42ff-9ee3-2aa0c706c447',WIX_DEV_DATA_API_KEY:'fixture',V2_PHASE2_SHARD_KEY:'a'.repeat(64)};
const collection='V2Phase2AuthorityShards';
const api=()=>{
 const records=new Map();
 const request=async(url,init)=>{
  const id=decodeURIComponent(new URL(url).pathname.split('/').pop());
  if(init.method==='GET'){
   const row=records.get(id);
   return new Response(row?JSON.stringify({dataItem:{id,dataCollectionId:collection,data:row}}):'{}',{status:row?200:404});
  }
  const body=JSON.parse(init.body),item=body.dataItem;
  if(init.method==='POST'){
   if(records.has(item.id))return new Response('{}',{status:409});
   records.set(item.id,item.data);
   return new Response(JSON.stringify({dataItem:{id:item.id,dataCollectionId:collection,data:item.data}}));
  }
  if(init.method==='PUT'){
   const prior=records.get(id);
   if(prior.stateVersion!==body.condition.filter.stateVersion.$eq)return new Response(JSON.stringify({details:{applicationError:{code:'WDE0193'}}}),{status:428});
   records.set(id,item.data);
   return new Response(JSON.stringify({dataItem:{id,dataCollectionId:collection,data:item.data}}));
  }
  throw Error('UNEXPECTED_REQUEST');
 };
 return {records,request};
};

test('independent tenant records use CAS, reject cross-tenant writes, and keep state isolated',async()=>{
 const {records,request}=api();
 const options={env,allowedOperations:['academic-progress'],authorize:()=>true,resolveTrustedRequest:r=>r.context,request};
 const a=await preparePhase2WixShardAuthority({...options,tenantId:'family-A'});
 const b=await preparePhase2WixShardAuthority({...options,tenantId:'family-B'});
 assert.equal(records.size,2);
 const before=await a.read();
 const state=structuredClone(before.state);
 state.students.push({id:'student-A',normalizedNickname:'student-a'});
 const context={tenantId:'family-A',identity:'parent-A',operation:'academic-progress',requestId:'request-A',payload:{studentId:'student-A'}};
 const committed=await a.commit({context},{expectedVersion:before.version,state});
 assert.equal(committed.status,'committed');
 assert.equal((await a.read()).state.students[0].id,'student-A');
 assert.equal((await b.read()).state.students.length,0);
 assert.equal((await b.commit({context},{expectedVersion:(await b.read()).version,state})).status,'denied');
 assert.equal((await a.commit({context:{...context,operation:'checkout'}},{expectedVersion:before.version,state})).status,'denied');
 assert.equal((await a.commit({context:{...context,requestId:'request-B'}},{expectedVersion:before.version,state})).status,'conflict');
});

test('fails closed for forbidden shared operations and missing shard authority',async()=>{
 const options={env,tenantId:'family-A',request:api().request,authorize:()=>true,resolveTrustedRequest:()=>null};
 await assert.rejects(preparePhase2WixShardAuthority({...options,allowedOperations:['booking-create']}),/CROSS_SHARD_OPERATION_DENIED/);
 await assert.rejects(preparePhase2WixShardAuthority({...options,allowedOperations:['academic-progress'],env:{...env,V2_PHASE2_SHARD_KEY:undefined}}),/PHASE2_SHARD_CONFIGURATION_REQUIRED/);
});

test('consolidated scope admits only the existing isolated tenant operations',async()=>{
 const options={env:{...env,VERCEL_GIT_COMMIT_REF:'integration/v2-phase2-consolidated'},tenantId:'family-A',request:api().request,authorize:()=>true,resolveTrustedRequest:()=>null};
 const authority=await preparePhase2WixShardAuthority({...options,allowedOperations:['academic-progress']});
 assert.equal((await authority.read()).state.students.length,0);
 for(const operation of ['booking-create','payment-reconcile','complete-registration','membership-renewal','nickname-claim']){
  await assert.rejects(preparePhase2WixShardAuthority({...options,allowedOperations:[operation]}),/CROSS_SHARD_OPERATION_DENIED/);
 }
 await assert.rejects(preparePhase2WixShardAuthority({...options,env:{...options.env,V2_LOCAL_AUTHORITY:'isolated-local-test'},allowedOperations:['academic-progress']}),/PHASE2_PREVIEW_REQUIRED/);
});
