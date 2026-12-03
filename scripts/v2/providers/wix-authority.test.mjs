import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preparePhase2WixAuthority} from './wix-authority.mjs';

const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-phase2-wix-providers',WIX_DEV_SITE_ID:'09d613aa-3a95-42ff-9ee3-2aa0c706c447',WIX_DEV_DATA_API_KEY:'fictional-key',V2_PHASE2_PROVIDER_RECORD:'qa-v2-phase2-authority-test'};
const empty=()=>Object.fromEntries(['attempts','students','periods','payments','outbox','rates','sessions','refunds','audit','bookings','strikes','commands','waitlist','offers','attendance','grants'].map(k=>[k,[]]));
test('prepared Wix bridge reads the isolated record and keeps caller-selected IDs out',async()=>{
 const row={schemaVersion:1,stateVersion:'initial',stateJson:JSON.stringify(empty())};
 const calls=[];
 const bridge=await preparePhase2WixAuthority({env,authorize:()=>false,resolveTrustedRequest:()=>null,request:async(url,init)=>{
  calls.push({url,method:init.method});
  return new Response(JSON.stringify({dataItem:{id:env.V2_PHASE2_PROVIDER_RECORD,dataCollectionId:'V2ProviderAcceptance',data:row}}),{status:200});
 }});
 const snapshot=await bridge.read();
 assert.equal(snapshot.version,'initial');
 assert.deepEqual(snapshot.state,empty());
 assert.equal(calls.length,1);
 assert.match(calls[0].url,/consistentRead=true$/);
 assert.equal(calls[0].method,'GET');
 assert.equal((await bridge.commit({id:'untrusted'},{})).status,'denied');
 assert.equal(calls.length,1);
});

test('Phase 2 Wix preparation refuses other branches and missing server authorities',async()=>{
 const options={env,authorize:()=>true,resolveTrustedRequest:()=>null};
 await assert.rejects(preparePhase2WixAuthority({...options,env:{...env,VERCEL_GIT_COMMIT_REF:'integration/v2-phase1-foundation'}}),/PHASE2_PREVIEW_REQUIRED/);
 await assert.rejects(preparePhase2WixAuthority({...options,env:{...env,V2_PHASE2_PROVIDER_RECORD:'unscoped'}}),/PHASE2_AUTHORITY_CONFIGURATION_REQUIRED/);
 await assert.rejects(preparePhase2WixAuthority({...options,authorize:null}),/PHASE2_AUTHORITY_CONFIGURATION_REQUIRED/);
});
