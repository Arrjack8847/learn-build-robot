import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryPayload} from '../src/components/v2/student/account-ui.mjs';
const view={proofId:'proof1',state:'ready',serverNow:1000,expiresAt:2000,source:'fixture'};
test('recovery fixture only usable through explicit isolated scope, never promoted',()=>{assert.equal(recoveryPayload(view,'proof1','012345','012345'),null);assert.deepEqual(recoveryPayload(view,'proof1','012345','012345',0,'isolated-fixture'),{proofId:'proof1',pin:'012345'});assert.equal(recoveryPayload({...view,source:'verified'},'proof1','012345','012345',0,'isolated-fixture'),null);assert.equal(recoveryPayload(view,'proof1','012345','012345',0,'other'),null);});
test('isolated proof still enforces scope, expiry, and PIN confirmation',()=>{for(const [id,pin,confirm,elapsed] of [['foreign','123456','123456',0],['proof1','123456','123450',0],['proof1','123456','123456',1000]])assert.equal(recoveryPayload(view,id,pin,confirm,elapsed,'isolated-fixture'),null);});
