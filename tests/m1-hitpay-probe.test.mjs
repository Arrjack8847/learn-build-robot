import {test} from "node:test";
import assert from "node:assert/strict";
import {validHitPayProbe} from "../scripts/staff/local-admin-overview.mjs";
const reply=(credential,merchant,httpStatus)=>({ok:true,status:"HITPAY_SANDBOX_PROBE",credential,merchant,httpStatus});
test("accepts bounded credential and merchant diagnostic results",()=>{
 for(const m of ["MATCH","MISMATCH","UNCONFIRMED"])assert.equal(validHitPayProbe(reply("ACCEPTED",m,200)),true);
 for(const c of ["CONFIGURATION_REQUIRED","TRANSPORT_UNAVAILABLE"])assert.equal(validHitPayProbe(reply(c,"UNCONFIRMED",null)),true);
 for(const s of [401,403])assert.equal(validHitPayProbe(reply("ACCESS_REJECTED","UNCONFIRMED",s)),true);
 assert.equal(validHitPayProbe(reply("HTTP_ERROR","UNCONFIRMED",500)),true);
 assert.equal(validHitPayProbe(reply("RESPONSE_UNCONFIRMED","UNCONFIRMED",200)),true);
});
test("rejects inconsistent results and unexpected provider or secret fields",()=>{
 for(const d of [null,reply("ACCEPTED","MATCH",401),reply("ACCESS_REJECTED","MATCH",401),reply("TRANSPORT_UNAVAILABLE","UNCONFIRMED",200),reply("HTTP_ERROR","UNCONFIRMED",200),{...reply("ACCEPTED","MATCH",200),apiKey:"redacted"},{...reply("ACCEPTED","MATCH",200),providerPayload:{}}])assert.equal(validHitPayProbe(d),false);
});
