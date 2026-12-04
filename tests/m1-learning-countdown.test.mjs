import {test} from "node:test";
import assert from "node:assert/strict";
import {learningDeadline,remainingSeconds} from "../src/lib/learning-countdown.mjs";
const reply={ok:true,status:"LEARNING_RUNNING",observedAt:1700000000000,endsAt:1700003600000};
test("LA5 timer uses server deadline and deducts request latency",()=>{const d=learningDeadline(reply,100,1100);assert.equal(d,3600100);assert.equal(remainingSeconds(d,1100),3599);assert.equal(remainingSeconds(d,3600100),0);});
test("LA5 refresh does not reset countdown",()=>{const first=learningDeadline(reply,100,100);const second=learningDeadline({...reply,observedAt:reply.observedAt+60000},60100,60100);assert.equal(second,first);});
test("LA5 missing, expired or unauthorized replies cannot start a timer",()=>{for(const r of [undefined,{...reply,ok:false},{...reply,status:"LEARNING_READY"},{...reply,endsAt:reply.observedAt},{...reply,endsAt:reply.observedAt+7200001}])assert.equal(learningDeadline(r,100,100),null);assert.equal(learningDeadline(reply,100,3600100),null);});

import {labWarningStage,mergeLabClock} from "../src/lib/learning-countdown.mjs";
import {readFileSync} from "node:fs";
test("LS5 warning stages and approved extension use the verified deadline",()=>{
 const d=3600000;assert.equal(labWarningStage(d,d-300001),"none");assert.equal(labWarningStage(d,d-300000),"warning");assert.equal(labWarningStage(d,d-60000),"urgent");assert.equal(labWarningStage(d,d),"expired");
 const first=learningDeadline(reply,100,100);const extension=learningDeadline({...reply,observedAt:reply.observedAt+60000,endsAt:reply.endsAt+900000},60100,60100);assert.equal(extension-first,900000);
});
test("LS5 all protected screens share the warning; checkpoint retries never complete activities",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const gate=read("src/components/membership-course-gate.tsx"),warning=read("src/components/practical/LabExpiryWarning.tsx"),sync=read("src/lib/use-activity-sync.ts");
 assert.ok(gate.includes("<LabExpiryWarning deadline={deadline} showCountdown="));assert.ok(warning.includes('stage==="expired"||sent.current===stage'));assert.ok(sync.includes("entry.confirmed||finished.current||running.current"));assert.ok(sync.includes("await save(entry.event)"));assert.ok(sync.includes('kind:"visit"'));
});

test("LS10.3 route changes and cached grants cannot extend the original clock",()=>{
 const first=mergeLabClock(null,3600100,{fresh:true,observedAt:100000,endsAt:3700000});
 assert.equal(mergeLabClock(first,3600200,{fresh:true,observedAt:101000,endsAt:3700000}).deadline,first.deadline);
 assert.equal(mergeLabClock(first,4500100,{fresh:false,observedAt:102000,endsAt:4600000}).deadline,first.deadline);
 assert.equal(mergeLabClock(first,4500100,{fresh:true,observedAt:99000,endsAt:4600000}).deadline,first.deadline);
 assert.equal(mergeLabClock(first,3500100,{fresh:true,observedAt:103000,endsAt:3600000}).deadline,3500100);
 const extension=mergeLabClock(first,4500100,{fresh:true,observedAt:104000,endsAt:4600000});
 assert.equal(extension.deadline,4500100);
 assert.equal(remainingSeconds(first.deadline,first.deadline),0);
 assert.equal(mergeLabClock(first,NaN),first);
});
