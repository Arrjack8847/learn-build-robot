import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalizeAuthSearch} from "../src/lib/student-auth-route.mjs";
test("auth route accepts numeric and string registration flags",()=>{
 for(const register of [1,"1"])assert.equal(normalizeAuthSearch({register}).register,"1");
 for(const register of [undefined,0,"0",true,false,"true","",2,"2",["1"],null,{}])assert.equal(normalizeAuthSearch({register}).register,undefined);
});
test("parent and legacy navigation also tolerate router numeric parsing",()=>{
 for(const value of [1,"1"])assert.deepEqual(normalizeAuthSearch({legacy:value,parent:value}),{legacy:"1",register:undefined,parent:"1"});
 assert.deepEqual(normalizeAuthSearch({}),{legacy:undefined,register:undefined,parent:undefined});
});
test("registration link and route use the tested normalizer",()=>{
 const route=readFileSync(new URL("../src/routes/auth.index.tsx",import.meta.url),"utf8");
 const login=readFileSync(new URL("../src/components/student-nickname-login.tsx",import.meta.url),"utf8");
 assert.match(login,/href="\/auth\/\?register=1"/);
 assert.match(route,/validateSearch:normalizeAuthSearch/);
 assert.match(route,/search\.register==="1"\)return <StudentRegistration\/>/);
});
