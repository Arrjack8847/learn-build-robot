import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("PF14.2 secondary reward panels mount only within a deferred boundary",()=>{
 const s=read("src/routes/student.dashboard.tsx");
 const rewards=s.slice(s.indexOf('{section==="rewards"&&<>'),s.indexOf('{section==="progress"&&<>'));
 for(const [label,component] of [["Robotics rankings","StudentRankingPanel"],["Learning streak","LearningStreakPanel"],["Learning challenges","LearningChallengesPanel"],["Level rewards","LevelRewardsPanel"],["Digital certificates","DigitalCertificatesPanel"]]){
  assert.match(rewards,new RegExp('<DeferredDashboardPanel[^>]*label="'+label+'"><DashboardPanelBoundary[^>]*><'+component+'\\b'));
 }
 for(const component of ["ExperiencePointsPanel","AchievementBadgesPanel"])assert.match(rewards,new RegExp('<DashboardPanelBoundary[^>]*><'+component+'\\b'));
 assert.equal((s.match(/<DeferredDashboardPanel /g)??[]).length,5);
});
test("PF14.2 deferred panel does not render children before activation and offers accessible manual fallback",()=>{
 const s=read("src/components/deferred-dashboard-panel.tsx");
 assert.ok(s.includes("useState(false)"));
 assert.ok(s.includes("entry.isIntersecting"));
 assert.ok(s.includes("if(started)return <>{children}</>"));
 assert.ok(s.includes('type="button"'));
 assert.ok(s.includes("onClick={()=>setStarted(true)}"));
 assert.ok(s.includes("active=false;observer.disconnect()"));
 assert.ok(!s.includes("setTimeout"));
});
