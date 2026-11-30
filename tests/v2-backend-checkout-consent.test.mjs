import test from 'node:test';
import assert from 'node:assert/strict';
import {checkoutConsentMatches} from '../scripts/v2/backend/checkout-consent.mjs';
const principal={role:'parent',parentId:'p1',version:'v1',attemptId:'a1',studentId:'s1',consentVersion:'c1'};
const attempt={id:'a1',parentId:'p1',studentId:'s1',consentVersion:'c1'};
test('exact verified parent, student, attempt and consent binding admits only the selected checkout',()=>{
 assert.equal(checkoutConsentMatches(principal,attempt),true);
 for(const patch of [{id:'a2'},{studentId:'s2'},{parentId:'p2'},{consentVersion:'c2'}])assert.equal(checkoutConsentMatches(principal,{...attempt,...patch}),false);
});
test('parent identity without explicit consent scope, invalid versions and other roles fail closed',()=>{
 assert.equal(checkoutConsentMatches({role:'parent',parentId:'p1',version:'v1'},attempt),false);
 for(const patch of [{version:'absent'},{role:'student'},{attemptId:undefined},{consentVersion:''}])assert.equal(checkoutConsentMatches({...principal,...patch},attempt),false);
 assert.equal(checkoutConsentMatches(principal,null),false);
});
