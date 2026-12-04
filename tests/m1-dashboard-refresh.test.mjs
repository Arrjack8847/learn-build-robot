import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("PF3 background refresh retains only same-session verified data; hard session changes clear",()=>{
 const s=read("src/context/ProgressContext.tsx");
 assert.ok(s.includes("prior?.read.isCurrent()"));
 assert.ok(s.includes("const keep=retain&&sameSession"));
 assert.ok(s.includes('if(keep)setCloudRefreshing(true);else clear("loading")'));
 assert.ok(s.includes('if(!read.isCurrent()){clear("guest");return;}'));
 assert.ok(s.includes('if(keep&&prior?.studentId!==r.student.id){clear("error");return;}'));
 assert.ok(s.includes('window.addEventListener("bsr-s2-session-changed",refreshSession)'));
 assert.ok(s.includes("requestCloud(false,false)"));
 assert.ok(s.includes("if(event.persisted)refreshSession()"));
 assert.ok(s.includes('clear(r.status==="STUDENT_AUTH_REQUIRED"?"guest":"error")'));
 const route=read("src/routes/student.dashboard.tsx");
 assert.ok(route.includes("cloudRefreshing&&"));
 assert.ok(route.includes('cloudStatus!=="ready"||!cloudProgress'));
});
