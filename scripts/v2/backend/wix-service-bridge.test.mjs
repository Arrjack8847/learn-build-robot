import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdmittedMutationBridge} from './wix-service-bridge.mjs';
const mutation={identity:'student',operation:'booking',expectedVersion:'v1',state:{bookings:['new']}};
const fixture=execute=>createAdmittedMutationBridge({storage:{read:async()=>({version:'v1'}),execute,reconcile:async version=>({status:'committed',version})}});
test('matching admitted version permits prepared mutation',async()=>{const bridge=fixture(async ({identity,operation,build})=>{assert.equal(identity,'student');assert.equal(operation,'booking');assert.deepEqual(build({},'v1'),mutation.state);return {status:'committed',version:'v2'}});assert.deepEqual(await bridge.commit(mutation),{status:'committed',version:'v2'})});
test('stale prepared mutation is rejected on retry',async()=>{let writes=0;const bridge=fixture(async ({build})=>{build({},'v1');build({},'v2');writes++;});assert.deepEqual(await bridge.commit(mutation),{status:'conflict'});assert.equal(writes,0)});
test('missing admitted version fails closed',async()=>{const bridge=fixture(async ({build})=>{build({});throw Error('unreachable')});assert.deepEqual(await bridge.commit(mutation),{status:'denied'})});
test('ambiguous write preserves reconciliation version without retry',async()=>{let calls=0;const bridge=fixture(async ({build})=>{calls++;build({},'v1');return {status:'unconfirmed',version:'v2'}});assert.deepEqual(await bridge.commit(mutation),{status:'unconfirmed',version:'v2'});assert.equal(calls,1);assert.deepEqual(await bridge.reconcile('v2'),{status:'committed',version:'v2'})});
