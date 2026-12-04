import {test} from "node:test";
import assert from "node:assert/strict";
import {validClassroomCommand,validClassroomResponse} from "../src/lib/admin-classroom.mjs";
const startAt=Date.parse("2026-12-04T13:00:00+08:00"),revision="revision-0000000001";
test("SC9B accepts scoped capacity commands and rejects mismatched or invalid replies",()=>{
 const c={action:"classroom-capacity",startAt,limit:0,expectedRevision:null,expectedLimit:5},r={ok:true,status:"CLASSROOM_CAPACITY_SAVED",startAt,limit:0,revision};
 assert.equal(validClassroomCommand(c),true);assert.equal(validClassroomResponse(c,r),true);
 assert.equal(validClassroomCommand({...c,limit:-1}),false);assert.equal(validClassroomCommand({...c,limit:1001}),false);assert.equal(validClassroomResponse(c,{...r,limit:1}),false);
});
test("SC9B recognizes authorized overcapacity with zero remaining and refuses impossible counts",()=>{
 const r={ok:true,status:"ADMIN_CLASSROOM",observedAt:startAt+1000,slot:{startAt,endAt:startAt+3600000},session:null,items:[],capacityRevision:revision,capacity:{limit:1,occupied:3,available:0,reserved:0,present:0,released:0,graceEndsAt:null}};
 const c={action:"classroom-status"};assert.equal(validClassroomResponse(c,r),true);
 assert.equal(validClassroomResponse(c,{...r,capacityRevision:null}),false);
 assert.equal(validClassroomResponse(c,{...r,capacity:{...r.capacity,available:1}}),false);
});
