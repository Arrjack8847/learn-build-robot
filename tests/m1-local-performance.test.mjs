import {test} from "node:test";
import assert from "node:assert/strict";
import {setLocalPerformanceEnabled,readLocalPerformance,clearLocalPerformance,summarizeLocalPerformance,measureLocalRequest} from "../src/lib/local-performance.mjs";
test("PF16 records only opt-in loopback allowlisted timings, preserves response and errors, and bounds storage",async()=>{
 const savedWindow=globalThis.window,savedStorage=globalThis.sessionStorage,values=new Map();
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 globalThis.window={location:{hostname:"127.0.0.1"}};globalThis.sessionStorage=storage;
 try{
  const response={ok:true,secret:"not recorded"};
  assert.equal(await measureLocalRequest("nickname-login",async()=>response),response);assert.equal(readLocalPerformance().length,0);
  setLocalPerformanceEnabled(true);
  await measureLocalRequest("private-value",async()=>response);assert.equal(readLocalPerformance().length,0);
  await measureLocalRequest("nickname-login",async()=>response);
  const failure=new Error("private-error");await assert.rejects(measureLocalRequest("nickname-login",async()=>{throw failure;}),e=>e===failure);
  assert.deepEqual(readLocalPerformance().map(r=>[r.action,r.outcome]),[["nickname-login","http-ok"],["nickname-login","network-error"]]);
  assert.ok(!JSON.stringify([...values]).includes("private-error"));assert.ok(!JSON.stringify([...values]).includes("not recorded"));
  for(let i=0;i<205;i++)await measureLocalRequest("nickname-streak",async()=>response);
  assert.equal(readLocalPerformance().length,200);
  let release;const pending=measureLocalRequest("nickname-login",()=>new Promise(r=>release=r));clearLocalPerformance();release(response);await pending;assert.equal(readLocalPerformance().length,0);
  globalThis.window.location.hostname="example.com";await measureLocalRequest("nickname-login",async()=>response);assert.equal(readLocalPerformance().length,0);
 }finally{if(savedWindow===undefined)delete globalThis.window;else globalThis.window=savedWindow;if(savedStorage===undefined)delete globalThis.sessionStorage;else globalThis.sessionStorage=savedStorage;}
});
test("PF16 aggregate reports calculate median, nearest-rank p95 and attempt errors",()=>{
 const rows=[10,20,30,100].map((ms,i)=>({action:"nickname-login",ms,outcome:i===3?"http-error":"http-ok"}));
 assert.deepEqual(summarizeLocalPerformance(rows),[{action:"nickname-login",count:4,medianMs:25,p95Ms:100,errors:1}]);
});
