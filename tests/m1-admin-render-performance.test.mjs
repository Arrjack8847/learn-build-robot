import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("PF10 admin panels retain lazy loading and memoize unchanged props without changing authorization or refresh keys",()=>{
 const s=read("src/routes/staff.admin.tsx");
 for(const name of ["AdminReportsPanel","AdminActivityPanel","AdminDepositReviewPanel","AdminPaymentsPanel","AdminCentreAnalyticsPanel","AdminEquipmentPanel","AdminInstructorsPanel","AdminCentreClosuresPanel","AdminCentreCapacityPanel","AdminCentreHoursPanel","AdminCurriculumPanel","AdminLearningDirectory","AdminCheckinDirectory","AdminAttendanceDirectory","AdminBookingDirectory","AdminMembershipDirectory","AdminStudentDirectory"])assert.ok(s.includes("default:memo(m."+name+")"),name);
 assert.ok(s.includes('const authorized=status==="ready"&&data?.actor.role==="admin"'));
 assert.ok(s.includes('<AdminStudentDirectory key={rev} initialDirectory={directorySeed}/>'));
 assert.ok(s.includes('<AdminBookingDirectory key={rev}/>'));
 assert.ok(s.includes('if(controller.signal.aborted)return;'));
});
test("PF10 admin navigation and shared intent handlers have stable identities across unrelated renders",()=>{
 const s=read("src/routes/staff.admin.tsx"),h=read("src/lib/use-section-prefetch.ts");
 assert.ok(s.includes('const nav=useMemo(()=><nav'));
 assert.ok(s.includes('</nav>,[tab,prefetchSection]);'));
 assert.ok(s.includes('const overviewCards='));
 assert.ok(h.includes('return useCallback((key:T)=>({'));
 assert.ok(h.includes('}),[active]);'));
 assert.ok(h.includes('controller.current?.enter(key)'));
 assert.ok(h.includes('authorized&&network==="intent"'));
});
