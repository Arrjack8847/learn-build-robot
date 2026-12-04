import {test} from "node:test";
import assert from "node:assert/strict";
import {ALLOWED_HOURS} from "../src/lib/centre-hours.mjs";
import {validCapacityWeek,validCentreCapacityResponse} from "../src/lib/centre-capacity.mjs";
import {validClassroomResponse} from "../src/lib/admin-classroom.mjs";
const week=Array.from({length:7},()=>ALLOWED_HOURS.map(()=>15));week[0][0]=0;
const now=Date.parse("2026-12-04T10:10:00+08:00"),start=now-600000;
test("SC9 capacity configuration accepts zero and more than five; rejects invalid numbers",()=>{
 assert.equal(validCapacityWeek(week),true);
 for(const n of [-1,1.5,1001]){const w=structuredClone(week);w[0][0]=n;assert.equal(validCapacityWeek(w),false);}
 const r={ok:true,status:"CENTRE_CAPACITY",capacity:{policy:"centre-weekly-capacity-v1",timeZone:"Asia/Kuala_Lumpur",allowedHours:ALLOWED_HOURS,maxCapacity:1000,week,revision:"revision-0000000001",updatedAt:now,observedAt:now,canEdit:true}};
 assert.equal(validCentreCapacityResponse({action:"centre-capacity"},r),true);
 assert.equal(validCentreCapacityResponse({action:"centre-capacity"},{...r,capacity:{...r.capacity,maxCapacity:5}}),false);
});
test("SC9 classroom supports zero or higher configured capacity",()=>{
 const r={ok:true,status:"ADMIN_CLASSROOM",observedAt:now,slot:{startAt:start,endAt:start+3600000},session:null,items:[],capacity:{limit:15,occupied:0,available:15,reserved:0,present:0,released:0,graceEndsAt:null}};
 assert.equal(validClassroomResponse({action:"classroom-status"},r),true);
 assert.equal(validClassroomResponse({action:"classroom-status"},{...r,capacity:{...r.capacity,limit:0,available:0}}),true);
});
