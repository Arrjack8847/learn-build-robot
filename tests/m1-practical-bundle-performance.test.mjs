import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../src/routes/practical/$projectId.tsx",import.meta.url),"utf8");
test("PF8 practical route defers PDF, 3D and individual assembly modules",()=>{
 for(const name of ["Marksman3DPreview","AccelerationCarPdfViewer","PdfActivityViewer","LevelOneLearningStudio","StepThreeAssembly","StepFourAssembly","StepFiveAssembly","StepSixAssembly","StepSevenRailsAssembly","StepEightAssembly","StepNineAssemblyReview","StepTenAssembly","StepElevenAssembly","StepTwelveAssembly","StepThirteenAssembly","StepFourteenAssembly"]){assert.ok(source.includes('const '+name+' = lazy(() => import("@/components/practical/'+name+'")'),name);assert.ok(!source.includes('import { '+name+' }'),name);}
});
test("PF8 deferred viewers have local suspense/error isolation without changing activity completion",()=>{
 for(const name of ["PdfActivityViewer","AccelerationCarPdfViewer","LevelOneLearningStudio"])assert.ok(source.includes("<DashboardPanelBoundary><"+name));
 assert.ok(source.includes("<DashboardPanelBoundary key={currentStep.id}>"));
 assert.ok(source.includes("if(isLastStep&&!(await sync.complete()))return;"));
 assert.ok(source.includes("onCompleteStep={finishCurrentStep}"));
});
