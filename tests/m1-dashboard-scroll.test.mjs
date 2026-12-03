import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("student dashboards own vertical scrolling within the fixed-height app shell",()=>{
 const route=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8");
 const shell=readFileSync(new URL("../src/components/layout/AppShell.tsx",import.meta.url),"utf8");
 assert.match(shell,/h-\[100dvh\] overflow-hidden/);
 const containers=[...route.matchAll(/<main aria-label="Student dashboard" tabIndex=\{0\} className="([^"]+)"/g)];
 assert.equal(containers.length,2);
 for(const [,classes] of containers){for(const expected of ["h-full","min-h-0","overflow-y-auto","overflow-x-hidden"])assert.ok(classes.split(" ").includes(expected));assert.ok(!classes.includes("min-h-[100dvh]"));}
});
