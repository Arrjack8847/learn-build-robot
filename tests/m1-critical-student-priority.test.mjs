import {test} from "node:test";
import assert from "node:assert/strict";
import {createDirectStudentAuth,captureNicknameStreak,captureNicknameChallenges} from "../src/lib/student-auth-wix.mjs";
const settle=()=>new Promise(r=>setImmediate(r));
test("PF14.5 actual student transport prioritizes classroom join and resumes display reads after failure",async()=>{
 const priorWindow=globalThis.window,priorFetch=globalThis.fetch,student="A".repeat(43);
 const storage={getItem:()=>JSON.stringify({student,proof:""})};
 globalThis.window={sessionStorage:storage,addEventListener:()=>{}};
 const actions=[];let finish;
 try{
  globalThis.fetch=async(_url,init)=>{actions.push(JSON.parse(init.body).action);return {ok:false,status:400,json:async()=>({ok:false,status:"AUTH_UNAVAILABLE"})};};
  const auth=createDirectStudentAuth({storage,request:(_url,init)=>{actions.push(JSON.parse(init.body).action);return new Promise(r=>finish=r);}});
  const critical=auth("nickname-classroom-join",{code:"123456"},student);
  const streak=captureNicknameStreak({storage})(),challenge=captureNicknameChallenges({storage})();
  await settle();assert.deepEqual(actions,["nickname-classroom-join"]);
  finish({ok:false,status:503,json:async()=>({ok:false,status:"AUTH_UNAVAILABLE"})});
  assert.equal((await critical).ok,false);
  await Promise.all([streak,challenge]);
  assert.deepEqual(actions,["nickname-classroom-join","nickname-streak","nickname-challenges"]);
 }finally{globalThis.fetch=priorFetch;if(priorWindow===undefined)delete globalThis.window;else globalThis.window=priorWindow;}
});
