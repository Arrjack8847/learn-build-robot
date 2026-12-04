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
 const enroll=page.split("async function enrollStudent(){")[1]?.split("nicknameCheckRevision.current++")[0];
 assert.ok(enroll,"enrollment admission guard exists");
 for(const guard of ['!paymentSuccessContinued','!student','enrolled','nicknameUnavailable','payment?.status!=="PAYMENT_VERIFIED"'])assert.ok(enroll.includes(guard),guard);
 assert.ok(page.includes("session.enroll(nickname,pin,confirmPin,student.id)"));
 assert.ok(page.includes("session.registrationCheckout(studentName,birthDate,consent)"));
 assert.ok(page.includes("session.registrationStatus(true)"));
 assert.ok(page.includes("session.recoverStudent()"));
 assert.ok(page.includes('href="/auth/" className={button}>Log in to your account'));
});

test("R3 confirmed nickname sessions open the local dashboard and preserve server verification",()=>{
 const login=readFileSync(new URL("../src/components/student-nickname-login.tsx",import.meta.url),"utf8");
 assert.ok(login.includes('if(import.meta.env.DEV&&student&&!busy)window.location.replace("/student/dashboard")'));
 assert.ok(login.includes('if(r.ok&&r.student)setStudent(r.student)'));
 assert.ok(login.includes('const state=await studentAuth("nickname-status");if(!state.ok||!state.student)throw Error'));
 assert.ok(login.includes('studentAuth("nickname-login",{nickname:nickname.trim(),pin})'));
});
test("R3 dashboard logout uses existing revocation contract and reports failures",()=>{
 const dashboard=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8").split("function M1Dashboard(){")[1];
 assert.ok(dashboard.includes('const result=await studentAuth("nickname-logout");if(result.ok){window.location.replace("/auth/");return;}'));
 assert.ok(dashboard.includes('setSignOutMessage(studentAuthError(result.status))'));
 assert.ok(dashboard.includes('disabled={signingOut}'));
});

test("R4 dashboard navigation is immediately available but private section content requires confirmed cloud status",()=>{
 const route=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8");
 const dashboard=route.split("function M1Dashboard(){")[1];
 for(const id of ["overview","booking","learning","progress","rewards","membership","payments","notifications","settings"]){
  assert.ok(route.includes('id:"'+id+'"'),id);
  assert.ok(dashboard.includes('section==="'+id+'"'),id);
 }
 assert.ok(route.includes("validateSearch:normalizeDashboardSearch"));
 assert.ok(route.includes('dashboardSections.find(item=>item.id===search["section"])?.id'));
 assert.ok(dashboard.includes('Route.useSearch().section??"overview"'));
 assert.ok(dashboard.includes('search={id==="overview"?{}:{section:id}}'));
 const nav=dashboard.indexOf('aria-label="Account dashboard navigation"');
 const gate=dashboard.indexOf('cloudStatus!=="ready"||!cloudProgress');
 assert.ok(nav>=0&&gate>nav);
 assert.ok(dashboard.indexOf('aria-busy="true"')>nav);
 assert.ok(gate<dashboard.indexOf('<BookingAvailabilityPanel'));
 assert.ok(gate<dashboard.indexOf('<StudentMembershipCard'));
 assert.ok(gate<dashboard.indexOf('<AccountPaymentControls'));
 assert.ok(gate<dashboard.indexOf('Welcome, {cloudProgress.student.name}'));
 for(const panel of ["NotificationCentrePanel","StudentMembershipCard","BookingAvailabilityPanel","LearningSessionPanel","RecommendationsPanel","ExperiencePointsPanel","AchievementBadgesPanel","StudentRankingPanel","LearningStreakPanel","LearningChallengesPanel","LevelRewardsPanel","DigitalCertificatesPanel","LevelProgressPanel","PerformancePanel","StudentLearningHistory"])assert.ok(dashboard.includes("<"+panel),panel);
 assert.ok(dashboard.includes('purpose="recovery"'));
});

test("R4 Explore Levels uses canonical login href without required typed query parameters",()=>{
 const home=readFileSync(new URL("../src/routes/index.tsx",import.meta.url),"utf8");
 assert.equal((home.match(/<a href="\/auth\/">\s*Explore Levels/g)||[]).length,2);
});

test("R5 dashboard payment controls require separate verified email and account confirmation",()=>{
 const dashboard=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8");
 const controls=readFileSync(new URL("../src/components/account-payment-controls.tsx",import.meta.url),"utf8");
 assert.ok(dashboard.includes('<AccountPaymentControls key={cloudProgress.student.id}/>'));
 assert.ok(dashboard.includes('openReader={openMembershipHistoryReader}'));
 assert.ok(controls.includes("session.verify(email,code)"));
 assert.ok(controls.includes("session.consent(true,notice)"));
 assert.ok(controls.includes("session.pinRecovery()"));
 assert.ok(controls.includes('onClick={()=>setStage("ready")}'));
 assert.ok(controls.includes('stage==="ready"&&'));
 assert.ok(controls.includes('showBooking={false}'));
 assert.ok(controls.includes("void session.logout()"));
 assert.ok(!controls.includes("session.checkout("));
});

test("R6 student booking uses the existing nickname session without a second OTP",()=>{
 const dashboard=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8");
 const progress=readFileSync(new URL("../src/lib/m1-progress.ts",import.meta.url),"utf8");
 const checkin=readFileSync(new URL("../src/routes/student.check-in.tsx",import.meta.url),"utf8");
 const section=dashboard.split('{section==="booking"&&<>')[1]?.split('{section==="learning"')[0];
 assert.ok(section);
 assert.ok(section.includes('<BookingAvailabilityPanel'));
 assert.ok(section.includes('openReader={openBookingAvailabilityReader}'));
 assert.ok(section.includes('openUpcomingReader={openUpcomingBookingsReader}'));
 assert.ok(section.includes('openBookingHistory={openBookingHistoryReader}'));
 assert.ok(section.includes('{...(openBookingActions()??{})}'));
 assert.ok(!section.includes('AccountPaymentControls'));
 assert.ok(!dashboard.includes('purpose="booking"'));
 assert.ok(progress.includes('captureNicknameBookingActions({storage:window.sessionStorage'));
 assert.ok(section.includes('href="/student/check-in"'));
 assert.ok(section.includes('search={{section:"learning"}}'));
 assert.ok(checkin.includes('href="/student/dashboard?section=booking"'));
 assert.match(checkin,/\{until\?<[^\n]*href="\/student\/lab-session"/);
 assert.equal(checkin.split('if(until!==null)void navigate({to:"/student/lab-session",replace:true})').length-1,1);
 assert.equal(checkin.split('if(until!==null)window.location.replace("/student/lab-session")').length-1,1);
 assert.ok(checkin.includes("a.join(code,true)"));
 assert.ok(checkin.includes('r.status==="CHECKED_IN"'));
 assert.ok(checkin.includes('r.status==="CHECKIN_STATUS"'));
 assert.ok(checkin.includes("a.redeem(selected,code)"));
});

test("R7 protected learning routes return users to relevant account sections",()=>{
 const gate=readFileSync(new URL("../src/components/membership-course-gate.tsx",import.meta.url),"utf8");
 const levels=readFileSync(new URL("../src/routes/practical/levels.index.tsx",import.meta.url),"utf8");
 const session=readFileSync(new URL("../src/components/learning-session-panel.tsx",import.meta.url),"utf8");
 const assessment=readFileSync(new URL("../src/components/m1-final-assessment.tsx",import.meta.url),"utf8");
 const quiz=readFileSync(new URL("../src/routes/quiz.$projectId.tsx",import.meta.url),"utf8");
 for(const section of ["learning","membership","payments","booking"])assert.ok(gate.includes("/student/dashboard?section="+section),section);
 assert.ok(gate.includes('l.status!=="LEARNING_RUNNING"'));
 assert.ok(gate.includes('a.status!=="PROJECT_ACCESS_GRANTED"'));
 assert.ok(levels.includes('href="/student/dashboard?section=learning"'));
 assert.ok(levels.includes("/student/dashboard?section=progress"));
 assert.ok(session.includes('href="/student/check-in"'));
 assert.ok(session.includes('status==="LEARNING_READY"'));
 assert.ok(assessment.includes('href="/student/dashboard?section=progress"'));
 assert.ok(assessment.includes('href="/student/dashboard?section=rewards"'));
 assert.ok(quiz.includes('href="/student/dashboard?section=progress"'));
});

test("R8 recovery route accepts only explicit enabled search flag",()=>{
 for(const recover of [1,"1"])assert.equal(normalizeAuthSearch({recover}).recover,"1");
 for(const recover of [undefined,0,"0",true,false,"true","",2,"2",["1"],null,{}])assert.equal(normalizeAuthSearch({recover}).recover,undefined);
});
test("R8 recovery is accessible before login and from account settings without registration",()=>{
 const auth=readFileSync(new URL("../src/routes/auth.index.tsx",import.meta.url),"utf8");
 const login=readFileSync(new URL("../src/components/student-nickname-login.tsx",import.meta.url),"utf8");
 const dashboard=readFileSync(new URL("../src/routes/student.dashboard.tsx",import.meta.url),"utf8");
 const controls=readFileSync(new URL("../src/components/account-payment-controls.tsx",import.meta.url),"utf8");
 const recovery=readFileSync(new URL("../src/components/parent-pin-recovery-panel.tsx",import.meta.url),"utf8");
 assert.ok(auth.includes('if(m1ProgressEnabled&&search.recover==="1")return <RecoveryEntry/>'));
 assert.ok(auth.includes('<AccountPaymentControls purpose="recovery"/>'));
 assert.ok(login.includes('href="/auth/?recover=1"'));
 assert.ok(dashboard.includes('purpose="recovery"'));
 assert.ok(controls.includes('recovery?<ParentPinRecoveryPanel session={session}/>'));
 assert.ok(controls.includes("session.verify(email,code)"));
 assert.ok(controls.includes("session.consent(true,notice)"));
 assert.ok(recovery.includes('data.status!=="approved"'));
 assert.ok(recovery.includes('session.pinRecovery({requestId:data.requestId,pin,confirmPin:confirm})'));
 assert.ok(recovery.includes('r.status==="PIN_RESET"'));
 assert.ok(recovery.includes('await studentAuth("nickname-logout");window.location.replace("/auth/")'));
});

test("R9 admin sections use validated URL navigation and require confirmed staff access",()=>{
 const route=readFileSync(new URL("../src/routes/staff.admin.tsx",import.meta.url),"utf8");
 const admin=route.split("function M1AdminOverview(){")[1];
 for(const id of ["overview","students","memberships","bookings","attendance","checkins","progress","curriculum","centre-hours","centre-capacity","centre-closures","instructors","equipment","centre-analytics","transactions","deposit-review","activity","reports"])assert.ok(route.includes('key:"'+id+'"'),id);
 assert.ok(route.includes("validateSearch:normalizeAdminSearch"));
 assert.ok(route.includes('adminSections.find(item=>item.key===search["section"])?.key'));
 assert.ok(admin.includes('Route.useSearch().section??"overview"'));
 assert.ok(admin.includes('const authorized=status==="ready"&&data?.actor.role==="admin"'));
 assert.ok(admin.includes('directStudents?readLocalAdminDashboard:readLocalAdminOverview'));
 assert.ok(admin.includes('read(fetch,controller.signal)'));
 assert.ok(admin.includes('if(controller.signal.aborted)return;if(r.ok&&r.overview)'));
 assert.ok(admin.includes('setDirectorySeed(null);setStatus("loading")'));
 assert.ok(admin.includes('{authorized&&nav}'));
 assert.ok(admin.includes('menu&&authorized&&'));
 assert.ok(admin.indexOf('{!authorized?<section')<admin.indexOf('<AdminStudentDirectory'));
 assert.ok(admin.includes('search={s.key==="overview"?{}:{section:s.key}}'));
 for(const component of ["AdminStudentDirectory","AdminMembershipDirectory","AdminBookingDirectory","AdminAttendanceDirectory","AdminCheckinDirectory","AdminLearningDirectory","AdminCurriculumPanel","AdminCentreHoursPanel","AdminCentreCapacityPanel","AdminCentreClosuresPanel","AdminInstructorsPanel","AdminEquipmentPanel","AdminCentreAnalyticsPanel","AdminPaymentsPanel","AdminDepositReviewPanel","AdminActivityPanel","AdminReportsPanel"])assert.ok(admin.includes("<"+component),component);
});

test("R10 integrated route inventory and compatibility entry points",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const tree=read("src/routeTree.gen.ts");
 for(const path of ["/","/auth/","/parent/sign-in","/parent/dashboard","/student/dashboard","/student/check-in","/student/lab-session","/staff/admin","/practical/levels/","/practical/$projectId","/projects/$projectId","/quiz/$projectId",...Array.from({length:6},(_,i)=>"/practical/level-"+(i+1)+"/final-build")])assert.ok(tree.includes("fullPath: '"+path+"'"),path);
 const compatibility=read("src/routes/parent.dashboard.tsx");
 assert.ok(compatibility.includes('if(m1ProgressEnabled)throw redirect({to:"/student/dashboard",replace:true})'));
 assert.ok(compatibility.includes('throw redirect({to:"/parent/sign-in",replace:true})'));
 const login=read("src/components/student-nickname-login.tsx");
 assert.ok(login.includes("h-full min-h-0 flex-col items-center overflow-y-auto"));
 const root=read("src/routes/__root.tsx");
 assert.ok(root.includes("<MembershipCourseGate><Outlet /></MembershipCourseGate>"));
 const gate=read("src/components/membership-course-gate.tsx");
 for(const check of ['m.status!=="active"','l.status!=="LEARNING_RUNNING"','a.status!=="PROJECT_ACCESS_GRANTED"'])assert.ok(gate.includes(check),check);
 const admin=read("src/routes/staff.admin.tsx").split("function M1AdminOverview(){")[1];
 assert.ok(admin.includes('const authorized=status==="ready"&&data?.actor.role==="admin"'));
 assert.ok(admin.indexOf('{!authorized?<section')<admin.indexOf('<AdminStudentDirectory'));
});

 test("registration does not request membership management before enrollment",()=>{
 const page=readFileSync(new URL("../src/routes/parent.sign-in.tsx",import.meta.url),"utf8").split("function DirectParentEmail(){")[1];
 assert.ok(page);
 for(const panel of ["ParentPinRecoveryPanel","ParentMembershipRenewal","ParentDepositPanel"])assert.ok(!page.includes("<"+panel),panel);
 assert.ok(page.includes('href="/auth/?recover=1"'));
 assert.ok(page.includes('href="/student/dashboard?section=payments"'));
 assert.ok(page.includes("session.checkout(create,verify)"));
 assert.ok(page.includes("session.enroll(nickname,pin,confirmPin,student.id)"));
 const controls=readFileSync(new URL("../src/components/account-payment-controls.tsx",import.meta.url),"utf8");
 assert.ok(controls.includes('identity.status==="MEMBERSHIP_NOT_ENROLLED"'));
 });
