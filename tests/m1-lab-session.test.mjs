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
 assert.ok(page.includes('locked=!row||row.status==="locked"'));
 assert.ok(page.includes('to="/practical/level-1"'));
 assert.ok(page.includes('to="/practical/levels/$levelNumber"'));
 assert.ok(page.includes('r.status==="completed"'));
 assert.ok(read("src/routes/student.lab-session.tsx").includes("m1ProgressEnabled?<LabSessionPage/>"));
});
