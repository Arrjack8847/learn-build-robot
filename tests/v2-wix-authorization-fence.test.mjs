import test from 'node:test';
import assert from 'node:assert/strict';
import {isFreshWixAuthorization} from '../scripts/j12345/v2-wix-authorization-fence.mjs';
const valid={ok:true,version:'fence-v1',serverNow:100,value:{serverNow:100,validUntil:200}};
test('fresh exact fenced authorization accepts only the active deadline window',()=>{
 assert.equal(isFreshWixAuthorization(valid,100),true);
 assert.equal(isFreshWixAuthorization(valid,199),true);
 for(const now of [-1,99,200,201,NaN,100.5])assert.equal(isFreshWixAuthorization(valid,now),false);
});
test('missing malformed or inconsistent authority metadata cannot disclose a Wix link',()=>{
 for(const r of [{...valid,ok:false},{...valid,version:undefined},{...valid,version:'absent'},{...valid,version:'fence-v1\n'},{...valid,serverNow:101},{...valid,serverNow:-1,value:{serverNow:-1,validUntil:200}},{...valid,value:{serverNow:100,validUntil:100}},{...valid,value:{validUntil:200}},null])assert.equal(isFreshWixAuthorization(r,100),false);
});
test('an aborted request cannot disclose a previously authorized reference',()=>{
 const c=new AbortController();assert.equal(isFreshWixAuthorization(valid,100,c.signal),true);c.abort();assert.equal(isFreshWixAuthorization(valid,100,c.signal),false);
});
