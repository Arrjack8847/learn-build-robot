import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("PF10 student feature modules use shallow prop memoization and keep lazy mounting",()=>{
 const s=read("src/routes/student.dashboard.tsx");
 for(const name of ["NotificationCentrePanel","DigitalCertificatesPanel","LevelRewardsPanel","LearningChallengesPanel","LearningStreakPanel","StudentRankingPanel","AchievementBadgesPanel","ExperiencePointsPanel","RecommendationsPanel","PerformancePanel","LevelProgressPanel","LearningSessionPanel","BookingAvailabilityPanel","StudentMembershipCard","AccountPaymentControls","MembershipHistoryPanel","StudentLearningHistory"])assert.ok(s.includes("default:memo(m."+name+")"),name);
 assert.ok(s.includes('cloudStatus!=="ready"||!cloudProgress'));
 assert.ok(s.includes('key={"booking-"+cloudProgress.student.id}'));
 assert.ok(s.includes("openBookingActions()"));
});
test("PF10 derived dashboard data and history sorting only recalculate when dependencies change",()=>{
 const s=read("src/routes/student.dashboard.tsx"),h=read("src/components/student-learning-history.tsx");
 assert.ok(s.includes('const robotCourses=useMemo('));
 assert.ok(s.includes('const overviewTotals=useMemo('));
 assert.ok(s.includes('section==="learning"?resumeTarget(robotCourses[0],practicalProjects):null'));
 assert.ok(h.includes('useMemo(()=>learningHistory(course),[course])'));
 assert.ok(h.includes('useMemo(()=>filterHistory(all,filter),[all,filter])'));
});
