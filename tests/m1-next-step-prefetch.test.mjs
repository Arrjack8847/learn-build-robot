import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {nextAssemblyModule} from "../src/lib/next-assembly-module.mjs";
test("PF9 next assembly module only targets the immediately adjacent interactive step",()=>{
 for(let n=2;n<14;n++)assert.equal(nextAssemblyModule("marksmanship",n,n+1),String(n+1));
 for(const args of [["marksmanship",1,2],["marksmanship",14,15],["marksmanship",3,5],["marksmanship",4,3],["marksmanship",4,undefined],["other",3,4],["marksmanship",2.5,3.5]])assert.equal(nextAssemblyModule(...args),null);
});
test("PF9 next step warming stays behind resume confirmation and does not fetch manuals or complete activity",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const route=read("src/routes/practical/$projectId.tsx"),hook=read("src/lib/use-next-step-prefetch.ts");
 assert.ok(route.includes('useNextStepPrefetch(nextAssemblyImports,nextModule,resumeReady&&!resumeError&&stage==="steps"&&!sync.busy&&!sync.error)'));
 const map=route.split("const nextAssemblyImports:")[1].split("};")[0];assert.equal((map.match(/=>import\(/g)||[]).length,12);assert.ok(!/Pdf|fetch\(|complete\(/.test(map));
 assert.ok(hook.includes("delay:1500"));assert.ok(hook.includes('document.visibilityState==="visible"'));assert.ok(hook.includes("navigator.onLine"));assert.ok(hook.includes('network==="intent"'));assert.ok(hook.includes("c.dispose()"));assert.ok(!/\bfetch\s*\(/.test(hook));
});
