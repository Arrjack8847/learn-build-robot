import {test} from "node:test";
import assert from "node:assert/strict";
import {labResumeTarget} from "../src/lib/lab-resume.mjs";
import {readFileSync} from "node:fs";
const course={course:"robot",available:true,completedLessonIds:[],completedProjectIds:[],resumeActivity:{projectId:"funny-cat",mode:"learning",kind:"visit",position:7}};
const progress={levels:Array.from({length:6},(_,i)=>({level:i+1,status:i===0?"in-progress":"locked"}))};
test("LS4 resume only a verified unfinished allowed activity at its saved position",()=>{
 assert.equal(labResumeTarget(course,progress).href,"/practical/funny-cat?mode=learning&slide=7");
 assert.equal(labResumeTarget({...course,completedLessonIds:["funny-cat"]},progress),null);
 for(const projectId of ["unknown","level-2-axe-robot"])assert.equal(labResumeTarget({...course,resumeActivity:{...course.resumeActivity,projectId}},progress),null);
 const build={...course,resumeActivity:{...course.resumeActivity,mode:"building"}};
 assert.equal(labResumeTarget(build,progress),null);
 assert.equal(labResumeTarget({...build,completedLessonIds:["funny-cat"]},progress).mode,"building");
 assert.equal(labResumeTarget(course,{levels:[]}),null);
});
test("LS4 lab connects existing studios, Wix progress, and return navigation",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.ok(read("src/components/practical/LabSessionPage.tsx").includes("<LabResumeCard resume={snapshot.resume}"));
 assert.ok(read("src/components/practical/LabResumeCard.tsx").includes('to="/practical/$projectId"'));
 assert.ok(read("src/components/practical/ResponsiveCategories.tsx").includes('"/student/lab-session"'));
 assert.ok(read("src/components/m1-final-assessment.tsx").includes("Return to Lab Session"));
 assert.ok(read("src/routes/practical/$projectId.tsx").includes("useActivitySync"));
});
