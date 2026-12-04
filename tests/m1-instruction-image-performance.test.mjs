import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync,readdirSync,statSync} from "node:fs";
const root=new URL("../",import.meta.url);
const read=p=>readFileSync(new URL(p,root),"utf8");
test("PF8 all 31 original instructions remain and optimized conversion is part of the existing asset pipeline",()=>{
 const dir=new URL("public/marksmanship/steps/",root);
 const names=readdirSync(dir).filter(x=>/^\d+\.png$/.test(x));assert.equal(names.length,31);
 assert.ok(names.every(x=>statSync(new URL(x,dir)).size>0));
 const script=read("scripts/convert-instruction-images.mjs");
 assert.ok(script.includes("lossless:true"));assert.ok(script.includes("a.data.equals(b.data)"));assert.ok(read("scripts/convert-level-artwork-to-webp.mjs").includes("await generateInstructionWebp"));
});
test("PF8 instruction displays prefer WebP and retain the original PNG fallback",()=>{
 for(const p of ["src/routes/practical/$projectId.tsx","src/components/practical/StepSevenRailsAssembly.tsx","src/components/practical/StepFiveAssembly.tsx","src/components/practical/MarksmanFramePreparation.tsx","src/components/practical/StepThreeAssembly.tsx","src/components/practical/StepFourAssembly.tsx","src/components/practical/StepSixAssembly.tsx"]){
  const source=read(p);assert.ok(source.includes('type="image/webp"'),p);assert.ok(source.includes(".lossless-v1.webp"),p);assert.ok(source.includes(".png"),p);
 }
});
