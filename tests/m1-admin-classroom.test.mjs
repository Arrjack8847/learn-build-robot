import {test} from "node:test";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {validClassroomCommand,validClassroomResponse,adminClassroom} from "../src/lib/admin-classroom.mjs";
const start=Date.parse("2026-12-04T10:00:00+08:00"),end=start+3600000,s={id:"classroom-session-1",day:"2026-12-04",startAt:start,endAt:end,openedAt:start+1,closedAt:null,staffId:"staff-preview-owner",codeGeneration:1};
test("validates exact class code response and rejects digest or generation mismatch",()=>{const c={action:"classroom-issue",sessionId:s.id,expectedGeneration:0},r={ok:true,status:"CLASSROOM_CODE_ISSUED",session:s,code:"012345",expiresAt:end};assert.equal(validClassroomResponse(c,r),true);assert.equal(validClassroomResponse(c,{...r,session:{...s,codeState:{}}}),false);assert.equal(validClassroomResponse({...c,expectedGeneration:1},r),false);});
test("validates roster and rejects injected secrets",()=>{const c={action:"classroom-status"},r={ok:true,status:"ADMIN_CLASSROOM",observedAt:start+2,slot:{startAt:start,endAt:end},session:s,items:[]};assert.equal(validClassroomResponse(c,r),true);assert.equal(validClassroomResponse(c,{...r,code:"012345"}),false);assert.equal(validClassroomCommand({...c,studentId:"x"}),false);});
test("client preserves known error without trusting invalid success",async()=>{const r=await adminClassroom({action:"classroom-status"},async()=>({ok:false,json:async()=>({ok:false,status:"CLASSROOM_CHANGED"})}));assert.deepEqual(r,{ok:false,status:"CLASSROOM_CHANGED"});});

test("CI-N9 fallback mounts on demand and refreshes the roster without remounting the classroom",()=>{
 const source=readFileSync(new URL("../src/components/admin-checkin-directory.tsx",import.meta.url),"utf8");
 assert.match(source,/onToggle=\{e=>setFallbackOpen\(e.currentTarget.open\)\}/);
 assert.match(source,/fallbackOpen&&<IndividualCheckinDirectory/);
 assert.match(source,/<AdminClassroom refreshVersion=\{classroomRefresh\}/);
});
test("CI-N9 classroom polling is single-flight, adaptive and cleans up on unmount",()=>{
 const source=readFileSync(new URL("../src/components/admin-classroom.tsx",import.meta.url),"utf8");
 assert.match(source,/if\(inFlight\|\|lock.current\|\|controller.signal.aborted/);
 assert.match(source,/delay=r.slot\?15000:45000/);
 assert.match(source,/Math.min\(60000,Math.max\(15000,delay\*2\)\)/);
 assert.match(source,/controller.abort\(\);window.clearTimeout\(timer\)/);
});

test("SC1 open response carries the session code, while legacy replies remain compatible",()=>{
 const c={action:"classroom-open",startAt:start},r={ok:true,status:"CLASSROOM_OPEN",session:s,code:"012345",expiresAt:end};
 assert.equal(validClassroomResponse(c,r),true);
 assert.equal(validClassroomResponse(c,{ok:true,status:"CLASSROOM_OPEN",session:s}),true);
 assert.equal(validClassroomResponse(c,{...r,expiresAt:end+1}),false);
 assert.equal(validClassroomResponse(c,{...r,session:{...s,codeGeneration:0}}),false);
 assert.equal(validClassroomResponse(c,{...r,code:"12345"}),false);
 assert.equal(validClassroomResponse(c,{...r,session:{...s,codeState:{}}}),false);
});

test("SC4 validates live capacity with released roster entries and rejects inconsistent counts",()=>{
 const c={action:"classroom-status"},r={ok:true,status:"ADMIN_CLASSROOM",observedAt:start+1200000,slot:{startAt:start,endAt:end},session:s,items:[{bookingId:"booking-released-1",studentId:"qa-j2-"+"a".repeat(64),name:"QA student",status:"reservation-released",checkedInAt:null}],capacity:{limit:5,occupied:0,available:5,reserved:0,present:0,released:1,graceEndsAt:s.openedAt+900000}};
 assert.equal(validClassroomResponse(c,r),true);
 assert.equal(validClassroomResponse(c,{...r,capacity:{...r.capacity,released:0}}),false);
 assert.equal(validClassroomResponse(c,{...r,capacity:{...r.capacity,available:6}}),false);
 assert.equal(validClassroomResponse(c,{...r,capacity:{...r.capacity,present:1}}),false);
 assert.equal(validClassroomResponse(c,{...r,capacity:{...r.capacity,secret:"123456"}}),false);
 assert.equal(validClassroomResponse(c,{...r,items:[{...r.items[0],checkedInAt:start+1000}]}),false);
});

test("SC5 validates expired and manually closed session summaries, without exposing code",()=>{
 const c={action:"classroom-status"},lastClosure={sessionId:s.id,startAt:start,endAt:end,closedAt:end,reason:"expired",recorded:3,unconfirmed:1,released:1,noShows:0,excused:0};
 const r={ok:true,status:"ADMIN_CLASSROOM",observedAt:end,slot:null,session:null,items:[],capacity:null,lastClosure};
 assert.equal(validClassroomResponse(c,r),true);
 assert.equal(validClassroomResponse(c,{...r,lastClosure:{...lastClosure,reason:"manual"}}),false);
 assert.equal(validClassroomResponse(c,{...r,lastClosure:{...lastClosure,recorded:-1}}),false);
 assert.equal(validClassroomResponse(c,{...r,lastClosure:{...lastClosure,code:"123456"}}),false);
 assert.equal(validClassroomResponse(c,{...r,observedAt:end-1}),false);
 assert.equal(validClassroomResponse(c,{...r,lastClosure:{...lastClosure,closedAt:start+60000,reason:"manual"}}),true);
});
