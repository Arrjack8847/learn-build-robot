import {test} from "node:test";import assert from "node:assert/strict";import {captureProgressReader,captureNicknameProgressReader} from "../src/lib/student-auth-wix.mjs";
const key="bsr.m1.student-session.v1",a="A".repeat(43),b="B".repeat(43);const storage=()=>{const m=new Map([[key,JSON.stringify({student:a,proof:""})]]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const empty=(course,available)=>({course,available,totalLessons:available?10:0,totalProjects:available?10:0,completedLessonIds:[],completedProjectIds:[],currentLessonId:"",quizResults:[],completionPercent:available?0:null,lastActivityAt:null});
const payload={ok:true,status:"PROGRESS_LOADED",student:{id:"qa-j2-"+"a".repeat(64),name:"A"},courses:[empty("robot",true),empty("drone",false)]};
test("authenticated progress read uses no student ID and validates the snapshot",async()=>{const s=storage();const reader=captureProgressReader({storage:s,request:async(url,o)=>{assert.equal(o.headers.Authorization,"Bearer "+a);assert.deepEqual(JSON.parse(o.body),{action:"progress-read"});return new Response(JSON.stringify(payload));}});assert.deepEqual(await reader(),payload);});
test("old read responses rejected after account switch",async()=>{const s=storage();const reader=captureProgressReader({storage:s,request:async()=>{s.setItem(key,JSON.stringify({student:b,proof:""}));return new Response(JSON.stringify(payload));}});assert.equal((await reader()).ok,false);assert.equal((await reader()).ok,false);});
test("invalid completion and missing session are rejected",async()=>{const s=storage(),p=structuredClone(payload);p.courses[0].completionPercent=99;const reader=captureProgressReader({storage:s,request:async()=>new Response(JSON.stringify(p))});assert.equal((await reader()).ok,false);s.removeItem(key);assert.equal(captureProgressReader({storage:s}),null);});

test("S4 nickname dashboard never falls back to legacy identity and sends no student ID",async()=>{const s=storage(),nk="bsr.s2.student-session.v1";assert.equal(captureNicknameProgressReader({storage:s}),null);s.setItem(nk,JSON.stringify({student:b,proof:""}));const reader=captureNicknameProgressReader({storage:s,request:async(u,o)=>{assert.equal(o.headers.Authorization,"Bearer "+b);assert.deepEqual(JSON.parse(o.body),{action:"nickname-progress-read"});return new Response(JSON.stringify(payload));}});assert.deepEqual(await reader(),payload);s.removeItem(nk);assert.equal((await reader()).ok,false);assert.equal(captureNicknameProgressReader({storage:s}),null);});
test("S4 rejects dashboard response arriving after session switch",async()=>{const s=storage(),nk="bsr.s2.student-session.v1";s.setItem(nk,JSON.stringify({student:a,proof:""}));const reader=captureNicknameProgressReader({storage:s,request:async()=>{s.setItem(nk,JSON.stringify({student:b,proof:""}));return new Response(JSON.stringify(payload));}});assert.equal((await reader()).ok,false);});

test("PF3 captured nickname reader checks local session without exposing its token",async()=>{
 const s=storage(),nk="bsr.s2.student-session.v1";s.setItem(nk,JSON.stringify({student:a,proof:""}));
 let calls=0;const reader=captureNicknameProgressReader({storage:s,request:async()=>{calls++;return new Response(JSON.stringify(payload));}});
 assert.equal(reader.isCurrent(),true);assert.equal((await reader()).ok,true);
 s.setItem(nk,JSON.stringify({student:b,proof:""}));assert.equal(reader.isCurrent(),false);
 assert.equal((await reader()).status,"STUDENT_AUTH_REQUIRED");assert.equal(calls,1);
 const second=captureNicknameProgressReader({storage:s,request:async()=>new Response(JSON.stringify(payload))});
 assert.equal(second.isCurrent(),true);s.removeItem(nk);assert.equal(second.isCurrent(),false);
});
