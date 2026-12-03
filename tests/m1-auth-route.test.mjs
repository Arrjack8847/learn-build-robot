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
 assert.ok(login.includes('href={import.meta.env.DEV?"/parent/sign-in":"/auth/?register=1"}')); 
 assert.ok(route.includes('if(m1ProgressEnabled&&search.register==="1")throw redirect({to:"/parent/sign-in",replace:true})'));
 assert.match(route,/validateSearch:normalizeAuthSearch/);
 assert.match(route,/search\.register==="1"\)return <StudentRegistration\/>/);
});

test("unified local registration uses existing verified payment and consent contracts",()=>{
 const page=readFileSync(new URL("../src/routes/parent.sign-in.tsx",import.meta.url),"utf8").split("function DirectParentEmail(){")[1];
 assert.ok(page);
 assert.ok(page.includes('["Email","Verify email","Consent","Membership","Student details","Nickname & PIN"]'));
 assert.ok(page.includes("session.verify(email,code)"));
 assert.ok(page.includes("session.consent(consent,notice)"));
 assert.ok(page.includes("session.checkout(create,verify)"));
 assert.ok(page.includes('payment?.status!=="PAYMENT_VERIFIED"||student'));
 assert.ok(page.includes('!student||enrolled||payment?.status!=="PAYMENT_VERIFIED"'));
 assert.ok(page.includes('href="/auth/" className={button}>Log in to your account'));
});
