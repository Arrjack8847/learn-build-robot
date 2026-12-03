import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWixRestTransport} from './wix-rest-transport.mjs';

test('isolated Wix conditional update matches provider item identity and rejects ambiguous conflict',async()=>{
 const id='qa-v2-synthetic1',collection='V2ProviderAcceptance';let sent;
 const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-live-wix',WIX_DEV_SITE_ID:'09d613aa-3a95-42ff-9ee3-2aa0c706c447',WIX_DEV_DATA_API_KEY:'fictional-key'};
 const next={schemaVersion:1,stateVersion:'v2',stateJson:'{"audit":[]}'};
 const request=async(_url,init)=>{sent=JSON.parse(init.body);return new Response(JSON.stringify({dataItem:{id,dataCollectionId:collection,data:next}}),{status:200})};
 const transport=createWixRestTransport({env,recordId:id,request});
 assert.deepEqual(await transport.conditionalReplace({collection,recordId:id,expected:'v1',next,deadline:Date.now()+1000}),{status:'committed',version:'v2'});
 assert.equal(sent.dataItem.id,id);assert.equal(sent.condition.filter.stateVersion.$eq,'v1');
 const ambiguous=createWixRestTransport({env,recordId:id,request:async()=>new Response('{}',{status:409})});
 assert.equal((await ambiguous.conditionalReplace({collection,recordId:id,expected:'v1',next,deadline:Date.now()+1000})).status,'unconfirmed');
});

test('Phase 2 preview branch recognizes only the verified Wix conditional conflict',async()=>{
 const id='qa-v2-phase2-test',collection='V2ProviderAcceptance';
 const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-phase2-wix-providers',WIX_DEV_SITE_ID:'09d613aa-3a95-42ff-9ee3-2aa0c706c447',WIX_DEV_DATA_API_KEY:'fictional-key'};
 const next={schemaVersion:1,stateVersion:'v2',stateJson:'{}'};
 const conflict={details:{applicationError:{code:'WDE0193'}}};
 const transport=createWixRestTransport({env,recordId:id,request:async()=>new Response(JSON.stringify(conflict),{status:428})});
 assert.deepEqual(await transport.conditionalReplace({collection,recordId:id,expected:'v1',next,deadline:Date.now()+1000}),{status:'conflict'});
 const unknown=createWixRestTransport({env,recordId:id,request:async()=>new Response(JSON.stringify({details:{applicationError:{code:'OTHER'}}}),{status:428})});
 assert.equal((await unknown.conditionalReplace({collection,recordId:id,expected:'v1',next,deadline:Date.now()+1000})).status,'unconfirmed');
 assert.throws(()=>createWixRestTransport({env:{...env,VERCEL_ENV:'production'},recordId:id}),/WIX_PREVIEW_CONFIGURATION_REQUIRED/);
 assert.throws(()=>createWixRestTransport({env:{...env,VERCEL_GIT_COMMIT_REF:'integration/v2-phase1-foundation'},recordId:id}),/WIX_PREVIEW_CONFIGURATION_REQUIRED/);
});
