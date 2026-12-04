import {test} from "node:test";import assert from "node:assert/strict";
import {validLabOverview,labResumeHref} from "../src/lib/lab-overview.mjs";
import {readFileSync} from "node:fs";
const part={completed:0,required:1},progression={policy:"all-required-and-final-build-v1",catalogRevision:"a".repeat(40),quizRevision:"b".repeat(40),currentLevel:1,courseworkLevel:1,courseCompleted:false,levels:Array.from({length:6},(_,i)=>({level:i+1,status:i?"locked":"unlocked",learning:part,building:part,quizzes:part,missingQuizBanks:0,courseworkPercent:0,courseworkComplete:false,finalVerified:false}))};
const reply={ok:true,status:"LAB_OVERVIEW",observedAt:1000,endsAt:100000,progression,resume:{projectId:"funny-cat",mode:"learning",level:1,position:7}};
test("LS6 strict combined response refuses invalid deadline, locked or unknown resume",()=>{
 assert.equal(validLabOverview(reply),true);assert.equal(labResumeHref(reply.resume),"/practical/funny-cat?mode=learning&slide=7");
 for(const r of [{...reply,endsAt:1000},{...reply,endsAt:7201001},{...reply,resume:{...reply.resume,projectId:"level-2-axe-robot",level:2}},{...reply,resume:{...reply.resume,projectId:"unknown"}},{...reply,resume:{...reply.resume,position:0}}])assert.equal(validLabOverview(r),false);
});
test("LS6 lab page reads one overview and does not preload lesson routes",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),gate=read("src/components/membership-course-gate.tsx"),page=read("src/components/practical/LabSessionPage.tsx"),resume=read("src/components/practical/LabResumeCard.tsx");
 assert.ok(gate.includes("const r=await lab?.()"));assert.ok(gate.includes("validLabOverview(r.labOverview)"));assert.ok(page.includes("useLabOverview()"));assert.ok(!page.includes("useLevelProgress("));assert.ok(!resume.includes("openProgressReader"));assert.ok(page.includes("preload={false}"));assert.ok(gate.includes("await access?.(target.target,true)"));
});
