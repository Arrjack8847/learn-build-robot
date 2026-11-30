import test from "node:test";
import assert from "node:assert/strict";
import { prepareCommand, reconcileMinor, approvedExport, modules } from "../src/components/v2/admin/model.ts";
const row = { id: "opaque", version: 4, title: "Fiction", detail: "", status: "Pending", allowedActions: ["refund"] };
const snapshot = { mode: "fixture", version: 1, serverTime: "2026-11-30T06:00:00Z", actorLabel: "fixture", readable: ["payments"], rows: { payments: [row] } };
const make = (s = snapshot, r = row, a = "refund", confirmed = true, reason = "reviewed", minutes) => prepareCommand(s, "payments", r, a, "request-1", reason, confirmed, minutes);
test("all twelve admin modules are represented", () => assert.equal(modules.length, 12));
test("permission denied when module absent", () => assert.equal(make({...snapshot, readable: []}).code, "FORBIDDEN"));
test("permission denied for unlisted action", () => assert.equal(make(snapshot, row, "terminate").code, "FORBIDDEN"));
test("missing record denied", () => assert.equal(make(snapshot, {...row, id: "other"}).code, "FORBIDDEN"));
test("stale version conflict", () => assert.equal(make(snapshot, {...row, version: 3}).code, "CONFLICT"));
test("refund needs explicit confirmation", () => assert.equal(make(snapshot, row, "refund", false).code, "POLICY_PENDING"));
test("refund needs nonblank reason", () => assert.equal(make(snapshot, row, "refund", true, " ").code, "POLICY_PENDING"));
test("command has target version and request ID, no actor or role", () => assert.deepEqual(make().value, {action:"refund",targetId:"opaque",expectedVersion:4,requestId:"request-1",reason:"reviewed"}));
test("adjustment requires positive integer minutes", () => {
 const session = {...row, allowedActions:["extend"]}, s = {...snapshot, readable:["sessions"], rows:{sessions:[session]}};
 for(const n of [undefined,0,-1,1.5,Infinity]) assert.equal(prepareCommand(s,"sessions",session,"extend","id","reason",true,n).code,"POLICY_PENDING");
 assert.equal(prepareCommand(s,"sessions",session,"extend","id","reason",true,10).value.minutes,10);
});
test("physical assessment needs confirmation", () => {
 const attempt = {...row, allowedActions:["pass","fail"]}, s = {...snapshot, readable:["assessments"], rows:{assessments:[attempt]}};
 assert.equal(prepareCommand(s,"assessments",attempt,"pass","id","physical inspection",false).code,"POLICY_PENDING");
 assert.equal(prepareCommand(s,"assessments",attempt,"fail","id","physical inspection",true).value.action,"fail");
});
test("report totals use unique MYR integer sen", () => {
 const entries = [{id:"p1",amountMinor:36000,currency:"MYR"},{id:"p2",amountMinor:36000,currency:"MYR"}];
 assert.equal(reconcileMinor(entries,72000),true);
 assert.equal(reconcileMinor(entries,36000),false);
 assert.equal(reconcileMinor([entries[0],entries[0]],72000),false);
 assert.equal(reconcileMinor([{...entries[0],currency:"USD"}],36000),false);
 assert.equal(reconcileMinor([{...entries[0],amountMinor:0.1}],0),false);
});
test("export requires approved scope, reconciled totals, format and safe filename", () => {
 const artifact = {format:"pdf",filename:"report.pdf",scope:"approved",reconciled:true,bytes:new Blob(["fixture"],{type:"application/pdf"})};
 assert.equal(approvedExport(artifact,"pdf"),true);
 assert.equal(approvedExport({...artifact,scope:"unapproved"},"pdf"),false);
 assert.equal(approvedExport({...artifact,reconciled:false},"pdf"),false);
 assert.equal(approvedExport({...artifact,filename:"../report.pdf"},"pdf"),false);
 assert.equal(approvedExport(artifact,"xlsx"),false);
});
