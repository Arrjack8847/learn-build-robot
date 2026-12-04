import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
test("PF10 progress statistics and actions are independent of refresh flags",()=>{
 const s=readFileSync(new URL("../src/context/ProgressContext.tsx",import.meta.url),"utf8");
 assert.ok(s.includes('const stats=useMemo<ProgressContextValue["stats"]>'));
 assert.ok(s.includes('[progress.completedLessonIds,completedStepIds,progress.quizAttempts,progress.practicalGrades,cloudProgress?.courses]'));
 assert.ok(s.includes('p.steps.every((s) => completedStepIds.has(s.id))'));
 assert.ok(s.includes('[toggleInList,completedLessonIds,completedStepIds]'));
 assert.ok(s.includes('const value=useMemo<ProgressContextValue>'));
});
test("PF10 cloud dashboard subscribes to cloud context without local prototype progress",()=>{
 const s=readFileSync(new URL("../src/context/ProgressContext.tsx",import.meta.url),"utf8"),d=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8");
 assert.ok(s.includes('<CloudProgressContext.Provider value={cloud}>'));
 assert.ok(s.includes('[cloudProgress,cloudStatus,cloudRefreshing,refreshCloud]'));
 assert.ok(d.includes('const {cloudProgress,cloudStatus,cloudRefreshing,refreshCloud}=useCloudProgress()'));
 assert.ok(s.includes('if(!read.isCurrent()){clear("guest");return;}'));
});
