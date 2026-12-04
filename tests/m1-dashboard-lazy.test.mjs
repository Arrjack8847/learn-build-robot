import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("PF3 student dashboard loads feature panels on demand",()=>{
 const route=read("src/routes/student.dashboard.tsx");
 for(const [name,path] of [["NotificationCentrePanel","@/components/notification-centre-panel"],["DigitalCertificatesPanel","@/components/digital-certificates-panel"],["LevelRewardsPanel","@/components/level-rewards-panel"],["LearningChallengesPanel","@/components/learning-challenges-panel"],["LearningStreakPanel","@/components/learning-streak-panel"],["StudentRankingPanel","@/components/student-ranking-panel"],["AchievementBadgesPanel","@/components/achievement-badges-panel"],["ExperiencePointsPanel","@/components/experience-points-panel"],["RecommendationsPanel","@/components/recommendations-panel"],["PerformancePanel","@/components/performance-panel"],["LevelProgressPanel","@/components/level-progress-panel"],["LearningSessionPanel","@/components/learning-session-panel"],["BookingAvailabilityPanel","@/components/booking-availability-panel"],["StudentMembershipCard","@/components/student-membership-card"],["AccountPaymentControls","@/components/account-payment-controls"],["MembershipHistoryPanel","@/components/membership-history-panel"],["StudentLearningHistory","@/components/student-learning-history"]]){
  assert.ok(route.includes('const '+name+'=lazy(()=>import("'+path+'")'),name);
  assert.ok(!route.includes('import {'+name+'} from'),name);
  assert.match(route,new RegExp('<DashboardPanelBoundary[^>]*><'+name+'\\b'),name);
 }
 const gate=route.indexOf("cloudStatus!==\"ready\"||!cloudProgress");
 assert.ok(gate>=0&&gate<route.indexOf("<DashboardPanelBoundary"));
});
test("PF3 admin dashboard loads feature panels on demand",()=>{
 const route=read("src/routes/staff.admin.tsx");
 for(const [name,path] of [["AdminReportsPanel","@/components/admin-reports-panel"],["AdminActivityPanel","@/components/admin-activity-panel"],["AdminDepositReviewPanel","@/components/admin-deposit-review-panel"],["AdminPaymentsPanel","@/components/admin-payments-panel"],["AdminCentreAnalyticsPanel","@/components/admin-centre-analytics-panel"],["AdminEquipmentPanel","@/components/admin-equipment-panel"],["AdminInstructorsPanel","@/components/admin-instructors-panel"],["AdminCentreClosuresPanel","@/components/admin-centre-closures-panel"],["AdminCentreCapacityPanel","@/components/admin-centre-capacity-panel"],["AdminCentreHoursPanel","@/components/admin-centre-hours-panel"],["AdminCurriculumPanel","@/components/admin-curriculum-panel"],["AdminLearningDirectory","@/components/admin-learning-directory"],["AdminCheckinDirectory","@/components/admin-checkin-directory"],["AdminAttendanceDirectory","@/components/admin-attendance-directory"],["AdminBookingDirectory","@/components/admin-booking-directory"],["AdminMembershipDirectory","@/components/admin-membership-directory"],["AdminStudentDirectory","@/components/admin-student-directory"]]){
  assert.ok(route.includes('const '+name+'=lazy(()=>import("'+path+'")'),name);
  assert.ok(!route.includes('import {'+name+'} from'),name);
  assert.match(route,new RegExp('<DashboardPanelBoundary[^>]*><'+name+'\\b'),name);
 }
 const gate=route.indexOf("{!authorized?<section");
 assert.ok(gate>=0&&gate<route.indexOf("<DashboardPanelBoundary"));
});
test("PF3 individual lazy panels have accessible fallback and local error containment",()=>{
 const s=read("src/components/dashboard-panel-boundary.tsx");
 assert.ok(s.includes("<PanelErrorBoundary><Suspense"));
 assert.ok(s.includes('role="status"'));assert.ok(s.includes('role="alert"'));
 assert.ok(s.includes("onClick={()=>window.location.reload()}"));
 assert.ok(!s.includes("setTimeout"));
});
