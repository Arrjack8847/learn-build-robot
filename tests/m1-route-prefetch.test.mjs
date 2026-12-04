import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {allowIntentPreload} from "../src/lib/intent-preload-policy.mjs";
test("PF9 route prefetch honors data saver and avoids slow or unknown connections",()=>{
 for(const c of [undefined,null,{}, {effectiveType:"slow-2g"},{effectiveType:"2g"},{effectiveType:"4g",saveData:true}])assert.equal(allowIntentPreload(c),false);
 for(const effectiveType of ["3g","4g"])assert.equal(allowIntentPreload({effectiveType,saveData:false}),true);
});
test("PF9 route intent is restricted to explicit homepage account links",()=>{
 const home=readFileSync(new URL("../src/routes/index.tsx",import.meta.url),"utf8");
 for(const route of ["/auth","/parent/sign-in","/staff/admin"])assert.ok(home.includes('to="'+route+'"'+(route==="/auth"?' search={{legacy:undefined,register:undefined,parent:undefined}}':'')+' preload={preload} preloadDelay={180}'));
 const router=readFileSync(new URL("../src/router.tsx",import.meta.url),"utf8");assert.ok(!router.includes("defaultPreload:"));
 for(const path of ["auth.index.tsx","parent.sign-in.tsx","staff.admin.tsx"]){
  const source=readFileSync(new URL("../src/routes/"+path,import.meta.url),"utf8");assert.ok(!/\bloader\s*:/.test(source));
 }
 const auth=readFileSync(new URL("../src/routes/auth.index.tsx",import.meta.url),"utf8");assert.ok(auth.includes('if(m1ProgressEnabled&&search.register==="1")throw redirect'));
});
