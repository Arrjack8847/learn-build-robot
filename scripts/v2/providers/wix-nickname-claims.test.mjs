import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPhase2NicknameClaims} from './wix-nickname-claims.mjs';
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'integration/v2-phase2-consolidated',WIX_DEV_SITE_ID:'09d613aa-3a95-42ff-9ee3-2aa0c706c447',WIX_DEV_DATA_API_KEY:'fixture',V2_PHASE2_SHARD_KEY:'a'.repeat(64)};
const context={operation:'complete-registration',parentId:'parent-A',studentId:'student-A',attemptId:'attempt-A',nickname:' Alice '};
function fixture(){
 const rows=new Map();
 const request=async(url,init)=>{
  const id=decodeURIComponent(new URL(url).pathname.split('/').pop());
  if(init.method==='GET')return new Response(rows.has(id)?JSON.stringify({dataItem:rows.get(id)}):'{}',{status:rows.has(id)?200:404});
  if(init.method==='POST'){
   const body=JSON.parse(init.body);
   const item={...body.dataItem,dataCollectionId:body.dataCollectionId};
   if(rows.has(item.id))return new Response('{}',{status:409});
   rows.set(item.id,item);
   return new Response(JSON.stringify({dataItem:item}));
  }
  throw Error('UNEXPECTED_REQUEST');
 };
 return {rows,request};
}
test('one normalized nickname claim across independent authority instances, with same-owner replay',async()=>{
 const {request,rows}=fixture();
 const a=createPhase2NicknameClaims({env,resolveRegistration:r=>r,request});
 const b=createPhase2NicknameClaims({env,resolveRegistration:r=>r,request});
 const other={...context,parentId:'parent-B',studentId:'student-B',attemptId:'attempt-B',nickname:'ＡＬＩＣＥ'};
 const results=await Promise.all([a.reserve(context),b.reserve(other)]);
 assert.deepEqual(results.map(x=>x.status).sort(),['conflict','reserved']);
 assert.equal(rows.size,1);
 const winner=results[0].status==='reserved'?context:other;
 assert.equal((await b.reserve(winner)).status,'reserved');
 assert.equal((await b.reserve({...winner,attemptId:'different'})).status,'conflict');
 const saved=JSON.stringify([...rows.values()]);
 assert.ok(!saved.includes('Alice')&&!saved.includes('parent-A')&&!saved.includes('parent-B'));
 assert.equal((await a.reserve({...context,operation:'sign-in'})).status,'denied');
 assert.equal((await a.reserve({...context,nickname:''})).status,'denied');
 assert.equal(rows.size,1);
});
test('fails closed on missing proof, production, and unreadable storage',async()=>{
 const {request,rows}=fixture();
 const denied=createPhase2NicknameClaims({env,resolveRegistration:()=>null,request});
 assert.equal((await denied.reserve(context)).status,'denied');
 assert.equal(rows.size,0);
 assert.throws(()=>createPhase2NicknameClaims({env:{...env,VERCEL_TARGET_ENV:'production'},resolveRegistration:r=>r,request}),/PHASE2_PREVIEW_REQUIRED/);
 const unavailable=createPhase2NicknameClaims({env,resolveRegistration:r=>r,request:async()=>new Response('{}',{status:503})});
 assert.equal((await unavailable.reserve(context)).status,'unconfirmed');
});
