import {test} from "node:test";import assert from "node:assert/strict";import {validAdminCheckinCommand,validAdminCheckinResponse,checkinIssueState,nextCheckinRefreshMs} from "../src/lib/admin-checkins.mjs";
test("A6 requires exact issue and revoke input and validates ephemeral code output",()=>{const c={action:"issue-checkin",bookingId:"booking-123456789",revision:"revision-123456789"};assert.equal(validAdminCheckinCommand(c),true);assert.equal(validAdminCheckinCommand({...c,code:"12345678"}),false);assert.equal(validAdminCheckinResponse(c,{ok:true,status:"ISSUED",code:"012345",expiresAt:1800000000000}),true);assert.equal(validAdminCheckinResponse(c,{ok:true,status:"ISSUED",code:"012345",expiresAt:1800000000000,digest:"private"}),false);});

test("LA1 rejects legacy eight-digit issuance response",()=>{const c={action:"issue-checkin",bookingId:"booking-123456789",revision:"revision-123456789"};assert.equal(validAdminCheckinResponse(c,{ok:true,status:"ISSUED",code:"01234567",expiresAt:1800000000000}),false);});

test("BI7 issuance is gated by the verified server time and staff permissions",()=>{
 const row={status:"booked",startAt:100000,endAt:3700000,expiresAt:null};
 const snapshot={canIssue:true,observedAt:95000,items:[row]};
 assert.equal(checkinIssueState(row,snapshot).enabled,false);
 assert.equal(nextCheckinRefreshMs(snapshot),5000);
 assert.equal(checkinIssueState(row,{...snapshot,observedAt:100000}).enabled,true);
 assert.equal(checkinIssueState(row,{...snapshot,observedAt:3700000}).enabled,false);
 assert.equal(checkinIssueState(row,{...snapshot,canIssue:false,observedAt:100000}).enabled,false);
 assert.equal(checkinIssueState({...row,status:"held-unpaid"},{...snapshot,observedAt:100000}).enabled,false);
 assert.equal(nextCheckinRefreshMs({...snapshot,items:[]}),30000);
});
