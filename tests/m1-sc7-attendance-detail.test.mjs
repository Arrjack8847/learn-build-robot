import {test} from "node:test";
import assert from "node:assert/strict";
import {REPORT_COLUMNS,validReportCommand,validReportResponse,reportCsv} from "../src/lib/admin-reports.mjs";
const c={action:"admin-report",report:"attendance-detail",days:7,nickname:""};
const start="2026-12-03T05:00:00.000Z",check="2026-12-03T05:03:00.000Z";
const row=["2026-12-03","booking-000000000001","qa-j2-"+"a".repeat(64),start,"attended","walk-in",check,null,180,"verified-check-in"];
const r={ok:true,status:"ADMIN_REPORT",report:c.report,days:7,nickname:"",environment:"private-qa",timeZone:"Asia/Kuala_Lumpur",observedAt:Date.parse("2026-12-04T09:00:00+08:00"),columns:REPORT_COLUMNS[c.report],rows:[row]};
test("SC7 detail validates scoped dates and genuine check-in delay",()=>{
 assert.equal(validReportCommand({...c,nickname:"QAStudent"}),true);assert.equal(validReportCommand({...c,days:90}),false);
 assert.equal(validReportResponse(c,r),true);assert.match(reportCsv(c,r),/walk-in/);
 const bad=[...row];bad[8]=181;assert.equal(validReportResponse(c,{...r,rows:[bad]}),false);
 assert.equal(validReportResponse(c,{...r,rows:[row,row]}),false);
 const release=[...row];release[4]="reservation-released";release[5]="not-recorded-as-walk-in";release.splice(6,4,null,null,null,null);assert.equal(validReportResponse(c,{...r,rows:[release]}),true);
});
