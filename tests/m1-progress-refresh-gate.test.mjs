import {test} from "node:test";
import assert from "node:assert/strict";
import {createProgressRefreshGate} from "../src/lib/progress-refresh-gate.mjs";
test("PF2 overlapping browser events share an outstanding refresh",()=>{
 const g=createProgressRefreshGate(),first=g.begin();
 assert.equal(g.begin(true),null);assert.equal(g.begin(true),null);
 assert.equal(g.isCurrent(first),true);g.finish(first);
 assert.notEqual(g.begin(true),null);
});
test("PF2 explicit refresh and session/write events supersede older reads",()=>{
 const g=createProgressRefreshGate(),old=g.begin(true),fresh=g.begin(false);
 assert.notEqual(old,fresh);assert.equal(g.isCurrent(old),false);
 g.finish(old);assert.equal(g.isCurrent(fresh),true);
 assert.equal(g.begin(true),null);g.finish(fresh);
 assert.notEqual(g.begin(true),null);
});
test("PF2 invalidation blocks late results and releases the gate",()=>{
 const g=createProgressRefreshGate(),old=g.begin();
 g.invalidate();const fresh=g.begin(true);
 assert.equal(g.isCurrent(old),false);g.finish(old);
 assert.equal(g.isCurrent(fresh),true);
});
test("PF2 separate provider instances never share refresh state",()=>{
 const a=createProgressRefreshGate(),b=createProgressRefreshGate();
 a.begin();assert.notEqual(b.begin(true),null);
});
