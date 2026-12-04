import {test} from "node:test";
import assert from "node:assert/strict";
import {learningDeadline,remainingSeconds} from "../src/lib/learning-countdown.mjs";
const reply={ok:true,status:"LEARNING_RUNNING",observedAt:1700000000000,endsAt:1700003600000};
test("LA5 timer uses server deadline and deducts request latency",()=>{const d=learningDeadline(reply,100,1100);assert.equal(d,3600100);assert.equal(remainingSeconds(d,1100),3599);assert.equal(remainingSeconds(d,3600100),0);});
test("LA5 refresh does not reset countdown",()=>{const first=learningDeadline(reply,100,100);const second=learningDeadline({...reply,observedAt:reply.observedAt+60000},60100,60100);assert.equal(second,first);});
test("LA5 missing, expired or unauthorized replies cannot start a timer",()=>{for(const r of [undefined,{...reply,ok:false},{...reply,status:"LEARNING_READY"},{...reply,endsAt:reply.observedAt},{...reply,endsAt:reply.observedAt+7200001}])assert.equal(learningDeadline(r,100,100),null);assert.equal(learningDeadline(reply,100,3600100),null);});
