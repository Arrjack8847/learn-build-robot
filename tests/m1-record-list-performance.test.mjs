import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=name=>readFileSync(new URL("../src/components/"+name+".tsx",import.meta.url),"utf8");
test("PF10 record lists reuse row elements and preserve Wix pagination and attendance controls",()=>{
 const s=read("admin-student-directory"),a=read("admin-attendance-directory"),b=read("admin-booking-directory");
 assert.ok(s.includes("const studentRows=useMemo("));assert.ok(s.includes(",[items]);"));assert.ok(s.includes("page*10>=total"));
 assert.ok(a.includes("const attendanceRows=useMemo("));assert.ok(a.includes("[data,controlsDisabled,choose]"));assert.ok(a.includes("data.observedAt>=b.startAt&&data.observedAt<b.endAt"));assert.ok(a.includes("disabled={controlsDisabled}"));
 assert.ok(b.includes("const bookingRows=useMemo("));assert.ok(b.includes("page*10>=result.total"));assert.ok(b.includes("onChanged={onBookingChanged}"));
 for(const source of [s,a,b])assert.equal((source.match(/new Intl.DateTimeFormat/g)||[]).length,1);
});
test("PF10 payment history filtering and totals use snapshot dependencies without changing verified evidence",()=>{
 const p=read("admin-payments-panel"),m=read("membership-history-panel");
 assert.ok(p.includes("const Transaction=memo("));assert.ok(p.includes("const matches=useMemo("));assert.ok(p.includes('t.status==="applied"'));assert.ok(p.includes("[list,filter]"));
 assert.ok(m.includes("const entries=useMemo("));assert.ok(m.includes("const totalMinor=useMemo("));assert.ok(m.includes("paymentConfirmations(r.history)===null"));assert.ok(m.includes("entries.slice(page*10,page*10+10)"));
});
