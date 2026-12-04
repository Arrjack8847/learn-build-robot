import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const route=readFileSync(new URL("../src/routes/staff.admin.tsx",import.meta.url),"utf8");
test("SC8 session workspace links existing authorized routes without mounting extra panels",()=>{
 const workspace=route.split("const sessionWorkspace=")[1].split("] as const;")[0];
 for(const key of ["checkins","bookings","attendance","centre-capacity","progress","reports"])assert.ok(workspace.includes('key:"'+key+'"'));
 assert.ok(route.includes('authorized&&sessionWorkspace.some'));
 assert.ok(route.includes('aria-label="Session management workspace"'));
 assert.ok(route.includes('search={{section:item.key}}'));
 assert.equal((route.match(/<AdminCheckinDirectory key=/g)||[]).length,1);
 assert.equal((route.match(/<AdminReportsPanel key=/g)||[]).length,1);
});
