import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {membershipProtectedPath} from "../src/lib/membership-route-policy.mjs";
import {projectAccessTarget} from "../src/lib/project-access.mjs";
import {remainingSeconds} from "../src/lib/learning-countdown.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("LS2 dedicated lab route is a protected shell, malformed subroutes do not grant access",()=>{
 assert.equal(membershipProtectedPath("/student/lab-session"),true);
 assert.deepEqual(projectAccessTarget("/student/lab-session"),{scope:"shell"});
 assert.equal(membershipProtectedPath("/student/lab-session/unknown"),true);
 assert.deepEqual(projectAccessTarget("/student/lab-session/unknown"),{scope:"invalid"});
});
test("LS2 countdown uses shared verified deadline; expiry never resets it",()=>{
 assert.equal(remainingSeconds(100000,43000),57);
 assert.equal(remainingSeconds(100000,100000),0);
 const gate=read("src/components/membership-course-gate.tsx");
 const page=read("src/components/practical/LabSessionPage.tsx");
 assert.ok(gate.includes("VerifiedLabDeadline.Provider"));
 assert.ok(page.includes("useVerifiedLabDeadline()"));
 assert.ok(page.includes("remainingSeconds(deadline,performance.now())"));
 assert.ok(!page.includes("captureNicknameLearning"));
});
test("LS2 uses Wix projection, locks unknown levels, and preserves real curriculum routes",()=>{
 const page=read("src/components/practical/LabSessionPage.tsx");
 assert.ok(page.includes('locked=!active||!row||row.status==="locked"'));
 assert.ok(page.includes('to="/practical/level-1"'));
 assert.ok(page.includes('to="/practical/levels/$levelNumber"'));
 assert.ok(page.includes('r.status==="completed"'));
 assert.ok(read("src/routes/student.lab-session.tsx").includes("m1ProgressEnabled?<LabSessionPage/>"));
});

test("LS3 dashboard refreshes verified progress while active and offers final assessment only when ready",()=>{
 const page=read("src/components/practical/LabSessionPage.tsx"),hook=read("src/lib/use-level-progress.ts");
 assert.ok(page.includes("useLabOverview()"));
 assert.ok(page.includes('!locked&&row?.status==="awaiting-final"'));
 assert.ok(page.includes('`/practical/level-${n as 1|2|3|4|5|6}/final-build`'));
 assert.ok(hook.includes("validLevelProgress(r.progression)"));
 assert.ok(hook.includes("if(inFlight)"));
 assert.ok(hook.includes('document.visibilityState==="visible"&&navigator.onLine'));
 assert.ok(hook.includes("generation++"));
 assert.ok(hook.includes("setValue(null)"));
});
test("LS3 direct categories, projects, quizzes and final builds all map to server targets",()=>{
 for(let n=2;n<=6;n++){
  assert.deepEqual(projectAccessTarget("/practical/levels/"+n+"/some-category"),{scope:"target",target:{kind:"level",level:n}});
  assert.deepEqual(projectAccessTarget("/practical/level-"+n+"/final-build"),{scope:"target",target:{kind:"challenge",level:n}});
  assert.deepEqual(projectAccessTarget("/projects/level-"+n+"-example"),{scope:"target",target:{kind:"project",projectId:"level-"+n+"-example"}});
  assert.deepEqual(projectAccessTarget("/quiz/level-"+n+"-example"),{scope:"target",target:{kind:"quiz",projectId:"level-"+n+"-example"}});
 }
});

test("LS8 check-in hands off a verified snapshot without blocking the Lab landing or replaying a grant",()=>{
 const gate=read("src/components/membership-course-gate.tsx"),route=read("src/routes/student.check-in.tsx"),transport=read("src/lib/student-auth-wix.mjs");
 assert.ok(route.includes("a.join(code,true)"));
 assert.ok(route.includes('navigate({to:"/student/lab-session",replace:true})'));
 assert.ok(gate.includes("consumeLabHandoff(sessionStorage)"));
 assert.ok(gate.includes('if(labLanding)return <VerifiedLabDeadline.Provider value={null}>'));
 assert.ok(gate.includes("if(handoff){setOverview(handoff.snapshot);admit(handoff.deadline-performance.now(),{fresh:true,endsAt:handoff.snapshot.endsAt,observedAt:handoff.snapshot.observedAt});}else void check();"));
 assert.ok(transport.includes("labHandoffs.delete(storage)"));
 assert.ok(transport.includes("epoch(storage)!==h.epoch"));
 assert.ok(transport.includes("now>=h.deadline"));
 assert.ok(transport.includes("live.student!==h.student"));
 assert.ok(gate.includes("await access?.(target.target,true)"));
});

test("LS8.3 protected activities use one combined authorization request before legacy shell reads",()=>{
 const gate=read("src/components/membership-course-gate.tsx"),transport=read("src/lib/student-auth-wix.mjs");
 const branch=gate.slice(gate.indexOf('if(target.scope==="target")'),gate.indexOf("const r=await reader()"));
 assert.ok(branch.includes("await access?.(target.target,true)"));
 assert.ok(branch.includes("admit(a.endsAt-a.observedAt-(performance.now()-started),{fresh:!initial,endsAt:a.endsAt,observedAt:a.observedAt});return;"));
 assert.ok(!branch.includes("await reader()"));assert.ok(!branch.includes("learning?.status()"));
 assert.ok(transport.includes("data.endsAt<=data.observedAt"));
 assert.ok(transport.includes("data.endsAt-data.observedAt>7200000"));
});

test("LS9.1 shows all six public curriculum cards even when verification fails, without exposing private progress or links",()=>{
 const gate=read("src/components/membership-course-gate.tsx"),page=read("src/components/practical/LabSessionPage.tsx");
 const names=["Little Inventors","Creative Builders","Problem Solvers","Tech Explorers","Innovators","Future Makers"];
 assert.ok(names.every(n=>page.includes('"'+n+'"')));
 assert.ok(page.includes('{!active&&<section role="status"'));
 assert.ok(page.includes('{names.map((name,i)=>'));
 assert.ok(!page.includes('{!active?<section'));
 assert.ok(page.includes('locked=!active||!row||row.status==="locked"'));
 assert.ok(page.includes('active&&snapshot?.resume'));
 assert.ok(page.includes('deadline>performance.now()'));
 assert.ok(page.includes('pending?"--:--":"Unavailable"'));
 assert.ok(gate.includes('if(labLanding)return <VerifiedLabDeadline.Provider value={null}>'));
 assert.ok(gate.includes('value={{snapshot:null,status,refresh:'));
 assert.ok(page.includes('onClick={refresh}'));
});

test("LS9.4 Lab verification holds its in-flight slot across visibility invalidation and replays at most one queued refresh",()=>{
 const gate=read("src/components/membership-course-gate.tsx"),page=read("src/components/practical/LabSessionPage.tsx");
 assert.ok(gate.includes("if(disposed||invalidated||inFlight)return;"));
 assert.ok(gate.includes("if(inFlight){queued=true;return;}"));
 assert.ok(gate.includes("finally{inFlight=false;if(queued&&!disposed&&!invalidated&&!suspended){queued=false;void check();}}"));
 assert.ok(gate.includes("if(disposed||generation.current!==g)return;"));
 assert.ok(gate.includes("invalidated=true;queued=false;generation.current++"));
 assert.ok(gate.includes("setDeadline(null);setOverview(null)"));
 assert.ok(!gate.includes("setReload("));
 assert.ok(page.includes("Wix did not respond within 30 seconds"));
 assert.ok(page.includes("You are offline"));
});

test("LS10.1 equivalent level and category targets share authorization, distinct activities do not",()=>{
 const key=(path,mode)=>{const target=projectAccessTarget(path,mode);return target.scope==="target"?"target:"+JSON.stringify(target.target):"route:"+path+":"+String(mode??"");};
 assert.equal(key("/practical/level-1"),key("/practical/level-1/animals"));
 for(let n=2;n<=6;n++)assert.equal(key("/practical/levels/"+n),key("/practical/levels/"+n+"/some-category"));
 assert.notEqual(key("/practical/level-1"),key("/practical/levels/2"));
 assert.notEqual(key("/practical/funny-cat","learning"),key("/practical/funny-cat","building"));
 assert.notEqual(key("/practical/funny-cat","building"),key("/quiz/funny-cat"));
 assert.notEqual(key("/practical/level-1"),key("/practical/level-1/final-build"));
 assert.notEqual(key("/practical/level-1"),key("/Practical/level-1"));
 const gate=read("src/components/membership-course-gate.tsx");
 assert.ok(gate.includes('const authorizationKey=target.scope==="target"?"target:"+JSON.stringify(target.target)'));
 assert.ok(gate.includes('key={authorizationKey}'));
 assert.ok(gate.includes('useState(()=>({path:routePath,mode:routeMode}))'));
 assert.ok(gate.includes("Opening learning activity…"));
 assert.ok(!gate.includes("Checking membership"));
 assert.ok(gate.includes("await access?.(target.target,true)"));
});

test("LS10.3 shared clock owner survives authorization key changes and keeps pending routes locked",()=>{
 const gate=read("src/components/membership-course-gate.tsx");
 assert.ok(gate.includes("<ContinuousLabGate path={path} mode={mode}>"));
 assert.ok(gate.includes("clock={clock}"));
 assert.ok(gate.includes("clock.current=mergeLabClock"));
 assert.ok(gate.includes('window.addEventListener("bsr-s2-session-changed",reset,true)'));
 assert.ok(gate.includes("fresh:!initial"));
 assert.ok(gate.includes("<LabExpiryWarning deadline={clock.current.deadline} pending/>"));
 assert.ok(gate.includes('if(status==="active"&&deadline!==null)return <VerifiedLabDeadline.Provider'));
});

test("LS10.4 Lab aliases share admission and routine checkpoints do not recheck active targets",()=>{
 const gate=read("src/components/membership-course-gate.tsx");
 assert.ok(gate.includes('?"lab-overview":"route:"'));
 assert.ok(gate.includes('if(!isLab&&(event as CustomEvent<{kind?:string}>).detail?.kind==="visit")return;'));
 assert.ok(gate.includes('if(inFlight&&!disposed&&!invalidated&&!suspended){queued=true;return;}refresh();'));
 assert.ok(gate.includes("await access?.(target.target,true,true)"));
});

test("LS10.5 internal resume and assessment navigation preserves the SPA Lab owner",()=>{
 const resume=read("src/components/practical/LabResumeCard.tsx"),lab=read("src/components/practical/LabSessionPage.tsx"),categories=read("src/components/practical/ResponsiveCategories.tsx"),final=read("src/components/m1-final-assessment.tsx");
 assert.ok(resume.includes('to="/practical/$projectId" params={{projectId:target.projectId}}'));
 assert.ok(resume.includes('slide:target.position'));
 assert.ok(lab.includes('Open final assessment</Link>'));
 assert.ok(categories.includes('to={`/practical/level-'));
 assert.ok(final.includes('Return to Lab Session</Link>'));
 assert.ok(final.includes('Open assigned project</Link>'));
});
