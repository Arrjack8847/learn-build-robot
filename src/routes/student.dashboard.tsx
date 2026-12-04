import {DeferredDashboardPanel} from "@/components/deferred-dashboard-panel";
import {DashboardPanelBoundary} from "@/components/dashboard-panel-boundary";











import {captureNicknameLearning} from "@/lib/student-auth-wix.mjs";


import {openBookingActions,openBookingHistoryReader,openUpcomingBookingsReader,openBookingAvailabilityReader} from "@/lib/m1-progress";



import {openMembershipHistoryReader} from "@/lib/m1-progress";

import {m1ProgressEnabled,openCourseSelector} from "@/lib/m1-progress";
import {useCloudProgress} from "@/context/ProgressContext";
import {studentAuth,studentAuthError} from "@/lib/student-auth";
import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy,memo,useEffect,useMemo,useState } from "react";
import {useSectionPrefetch} from "@/lib/use-section-prefetch";
import { BookOpen,Wrench,Trophy,ClipboardCheck,Lock,LockOpen,RefreshCw,LayoutDashboard,CalendarDays,ChartNoAxesCombined,CreditCard,Wallet,Bell,Settings } from "lucide-react";
import {resumeTarget} from "@/lib/resume-target.mjs";
import { getProject, practicalProjects } from "@/data/practical";
import { loadStudentDashboard,loadLevelReadiness,LmsError,type StudentDashboard,type LevelReadiness } from "@/lib/wix-lms";
import {J12345Profile} from "../components/j5/J12345Profile";
declare const __J12345_STUDENT_PREVIEW__:boolean;
const NotificationCentrePanel=lazy(()=>import("@/components/notification-centre-panel").then(m=>({default:memo(m.NotificationCentrePanel)})));
const DigitalCertificatesPanel=lazy(()=>import("@/components/digital-certificates-panel").then(m=>({default:memo(m.DigitalCertificatesPanel)})));
const LevelRewardsPanel=lazy(()=>import("@/components/level-rewards-panel").then(m=>({default:memo(m.LevelRewardsPanel)})));
const LearningChallengesPanel=lazy(()=>import("@/components/learning-challenges-panel").then(m=>({default:memo(m.LearningChallengesPanel)})));
const LearningStreakPanel=lazy(()=>import("@/components/learning-streak-panel").then(m=>({default:memo(m.LearningStreakPanel)})));
const StudentRankingPanel=lazy(()=>import("@/components/student-ranking-panel").then(m=>({default:memo(m.StudentRankingPanel)})));
const AchievementBadgesPanel=lazy(()=>import("@/components/achievement-badges-panel").then(m=>({default:memo(m.AchievementBadgesPanel)})));
const ExperiencePointsPanel=lazy(()=>import("@/components/experience-points-panel").then(m=>({default:memo(m.ExperiencePointsPanel)})));
const RecommendationsPanel=lazy(()=>import("@/components/recommendations-panel").then(m=>({default:memo(m.RecommendationsPanel)})));
const PerformancePanel=lazy(()=>import("@/components/performance-panel").then(m=>({default:memo(m.PerformancePanel)})));
const LevelProgressPanel=lazy(()=>import("@/components/level-progress-panel").then(m=>({default:memo(m.LevelProgressPanel)})));
const LearningSessionPanel=lazy(()=>import("@/components/learning-session-panel").then(m=>({default:memo(m.LearningSessionPanel)})));
const BookingAvailabilityPanel=lazy(()=>import("@/components/booking-availability-panel").then(m=>({default:memo(m.BookingAvailabilityPanel)})));
const StudentMembershipCard=lazy(()=>import("@/components/student-membership-card").then(m=>({default:memo(m.StudentMembershipCard)})));
const AccountPaymentControls=lazy(()=>import("@/components/account-payment-controls").then(m=>({default:memo(m.AccountPaymentControls)})));
const MembershipHistoryPanel=lazy(()=>import("@/components/membership-history-panel").then(m=>({default:memo(m.MembershipHistoryPanel)})));
const StudentLearningHistory=lazy(()=>import("@/components/student-learning-history").then(m=>({default:memo(m.StudentLearningHistory)})));
const dashboardSections=[
 {id:"overview",label:"Overview",Icon:LayoutDashboard},
 {id:"booking",label:"Booking",Icon:CalendarDays},
 {id:"learning",label:"Learning",Icon:BookOpen},
 {id:"progress",label:"Progress",Icon:ChartNoAxesCombined},
 {id:"rewards",label:"Rewards",Icon:Trophy},
 {id:"membership",label:"Membership",Icon:CreditCard},
 {id:"payments",label:"Payments",Icon:Wallet},
 {id:"notifications",label:"Notifications",Icon:Bell},
 {id:"settings",label:"Account settings",Icon:Settings},
] as const;
type DashboardSection=(typeof dashboardSections)[number]["id"];
// Warm only one representative panel per destination; never mount a component
// or call a data reader speculatively. The existing React.lazy imports reuse
// the same browser module cache.
const studentSectionImports:Partial<Record<DashboardSection,()=>Promise<unknown>>>={
 booking:()=>import("@/components/booking-availability-panel"),
 learning:()=>import("@/components/learning-session-panel"),
 progress:()=>import("@/components/level-progress-panel"),
 rewards:()=>import("@/components/experience-points-panel"),
 membership:()=>import("@/components/student-membership-card"),
 payments:()=>import("@/components/account-payment-controls"),
 notifications:()=>import("@/components/notification-centre-panel"),
 settings:()=>import("@/components/account-payment-controls")
};
function normalizeDashboardSearch(search:Record<string,unknown>):{section?:DashboardSection}{
 const section=dashboardSections.find(item=>item.id===search["section"])?.id;
 return section&&section!=="overview"?{section}:{};
}
export const Route=createFileRoute("/student/dashboard")({validateSearch:normalizeDashboardSearch,component:()=>m1ProgressEnabled?<M1Dashboard/>:__J12345_STUDENT_PREVIEW__?<J12345Profile/>:<Dashboard/>});
const names=["Little Inventors","Creative Builders","Problem Solvers","Tech Explorers","Innovators","Future Makers"];
const active=(status:string)=>["Unlocked","In progress","Completed"].includes(status);
const card="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm";
function label(id:string){return getProject(id)?.title ?? id;}
function Dashboard(){
  const [data,setData]=useState<StudentDashboard|null>(null);
  const [readiness,setReadiness]=useState<LevelReadiness|null>(null);
  const [selected,setSelected]=useState<number|null>(null);
  const [error,setError]=useState("");
  const [readinessError,setReadinessError]=useState(false);
  const [reload,setReload]=useState(0);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    const ctrl=new AbortController();
    setLoading(true);setError("");setData(null);setSelected(null);setReadiness(null);
    loadStudentDashboard(ctrl.signal).then(result=>{
      if(ctrl.signal.aborted)return;
      setData(result);
      const next=result.levels.filter(l=>active(l.status)&&l.status!=="Completed").sort((a,b)=>a.level-b.level)[0];
      setSelected(next?.level??result.levels.filter(l=>active(l.status)).sort((a,b)=>b.level-a.level)[0]?.level??null);
      setLoading(false);
    }).catch(e=>{
      if(ctrl.signal.aborted)return;
      setLoading(false);
      setError(e instanceof LmsError&&e.status===401?"Please sign in to view your dashboard.":e instanceof LmsError&&e.status===403?"Your student account is not currently authorized.":"Your student records could not be loaded. Please retry.");
    });
    return()=>ctrl.abort();
  },[reload]);
  useEffect(()=>{
    setReadiness(null);setReadinessError(false);
    if(selected===null)return;
    const ctrl=new AbortController();
    loadLevelReadiness(selected,ctrl.signal).then(r=>{if(!ctrl.signal.aborted)setReadiness(r);})
      .catch(()=>{if(!ctrl.signal.aborted)setReadinessError(true);});
    return()=>ctrl.abort();
  },[selected]);
  return <main aria-label="Student dashboard" tabIndex={0} className="h-full min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-[#f3faff] px-4 py-5 text-[#132654] sm:px-8">
    <div className="mx-auto min-w-0 max-w-5xl space-y-5 pb-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <a href="/" className="flex items-center gap-2 text-sm font-bold text-sky-700"><img src="/home/be-stem-ready-logo.svg" className="h-10 w-auto" alt="BE STEM READY"/></a>
        <a href="/auth/" className="rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-bold">Account</a>
      </header>
      {loading?<p role="status" className={card}>Loading your student records…</p>:error?<section className={card}>
        <h1 className="text-xl font-black">Student dashboard</h1><p role="alert" className="mt-3 text-sm">{error}</p>
        <div className="mt-4 flex gap-3"><a href="/auth/" className="rounded-xl bg-sky-600 px-4 py-3 text-sm font-bold text-white">Student account</a>
          <button type="button" onClick={()=>setReload(n=>n+1)} className="rounded-xl border px-4 py-3 text-sm font-bold">Retry</button></div>
      </section>:data&&<>
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-sky-600">Student dashboard</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Welcome, {data.profile.displayName}</h1>
          <p className="mt-1 text-xs text-slate-500">{data.profile.accountStatus} · Curriculum {data.curriculumVersion}</p></div>
          <button type="button" onClick={()=>setReload(n=>n+1)} className="flex items-center gap-2 rounded-xl border border-sky-200 px-3 py-2 text-sm font-bold"><RefreshCw className="size-4"/> Refresh</button></div>
        </section>
        <section aria-label="Your progress" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([{name:"Learning completed",value:data.totals.learningCompleted,Icon:BookOpen},{name:"Models completed",value:data.totals.buildingCompleted,Icon:Wrench},{name:"Quiz attempts",value:data.totals.quizAttempts,Icon:ClipboardCheck},{name:"Achievements",value:data.totals.achievements,Icon:Trophy}]).map(({name,value,Icon})=><div className={card} key={name}><Icon className="size-5 text-sky-600"/><p className="mt-3 text-3xl font-black">{value}</p><p className="mt-1 text-xs font-semibold text-slate-600">{name}</p></div>)}
        </section>
        <section className={card}><h2 className="text-lg font-black">Your six levels</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{[...data.levels].sort((a,b)=>a.level-b.level).map(l=><button key={l.level} type="button" disabled={!active(l.status)} onClick={()=>setSelected(l.level)} aria-pressed={selected===l.level} className={"rounded-2xl border p-3 text-left disabled:opacity-60 "+(selected===l.level?"border-sky-500 bg-sky-50":"border-slate-200")}>
            <div className="flex items-center justify-between gap-1"><span className="text-xs font-bold text-sky-700">LEVEL {l.level}</span>{active(l.status)?<LockOpen className="size-4 text-emerald-600"/>:<Lock className="size-4 text-slate-500"/>}</div>
            <p className="mt-2 text-sm font-black">{names[l.level-1]}</p><p className="mt-1 text-xs">{l.status}</p>
            <p className="mt-2 text-xs text-slate-600">{l.learningCompleted} learned · {l.buildingCompleted} built</p>
          </button>)}</div>
        </section>
        {selected!==null&&<section className={card}><h2 className="text-lg font-black">Level {selected} requirements</h2>
          {readinessError?<p role="alert" className="mt-3 text-sm">Requirements could not be loaded.</p>:!readiness?<p role="status" className="mt-3 text-sm">Loading requirements…</p>:<>
            {!readiness.unlockEnabled&&<p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Proposed completion rules. Automatic unlocking is not enabled in this preview.</p>}
            {([{name:"Learning",m:readiness.requirements.learning},{name:"Building",m:readiness.requirements.building},{name:"Quizzes passed",m:readiness.requirements.quizzes}]).map(({name,m})=><div className="mt-4" key={name}><div className="flex justify-between gap-2 text-sm font-bold"><span>{name}</span><span>{m.completed}/{m.required}</span></div><progress className="mt-2 h-2 w-full accent-sky-500" value={m.completed} max={Math.max(1,m.required)} aria-label={name}/></div>)}
            <p className="mt-4 text-sm font-bold">Final Build: {readiness.requirements.challenge.satisfied?"Passed":"Not passed"}</p>
            {!readiness.coverage.quizCoverageComplete&&<p className="mt-2 text-xs text-slate-500">Backend quiz coverage: {readiness.coverage.quizBanksAvailable}/{readiness.coverage.quizBanksRequired}.</p>}
            {!readiness.coverage.challengeCoverageVerified&&<p className="mt-2 text-xs text-slate-500">Full challenge pool verification pending.</p>}
          </>}
        </section>}
        <section className={card}><h2 className="text-lg font-black">Recent quiz results</h2>
          {!data.recentQuizzes.length?<p className="mt-3 text-sm text-slate-600">No submitted quizzes yet.</p>:<ul className="mt-3 divide-y divide-sky-100">{data.recentQuizzes.map((q,i)=><li key={q.projectId+q.submittedAt+i} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-bold">{label(q.projectId)}</p><p className="text-xs text-slate-500">Level {q.level}</p></div><span className={q.passed?"font-bold text-emerald-700":"font-bold text-slate-600"}>{q.scorePercent}% · {q.passed?"Passed":"Retry"}</span></li>)}</ul>}
        </section>
        <section className={card}><h2 className="text-lg font-black">Recent Final Builds ({data.totals.buildChallenges} total)</h2>
          {!data.recentChallenges.length?<p className="mt-3 text-sm text-slate-600">No submitted challenges yet.</p>:<ul className="mt-3 divide-y divide-sky-100">{data.recentChallenges.map((q,i)=><li key={q.projectId+q.submittedAt+i} className="flex justify-between gap-3 py-3 text-sm"><div><p className="font-bold">{label(q.projectId)}</p><p className="text-xs text-slate-500">{q.criteriaMet}/5 checks · {q.elapsedSeconds}s · {q.overtimeSeconds}s overtime</p></div><span className="font-bold">{q.passed?"Passed":"Retry"}</span></li>)}</ul>}
        </section>
        <section className={card}><h2 className="text-lg font-black">Achievements</h2>{!data.achievements.length?<p className="mt-3 text-sm text-slate-600">No achievements awarded yet.</p>:<ul className="mt-3 grid gap-2 sm:grid-cols-2">{data.achievements.map((a,i)=><li key={a.achievementId+i} className="rounded-xl bg-sky-50 p-3 text-sm"><Trophy className="mb-2 size-5 text-amber-500"/>{a.achievementId} · Level {a.level}</li>)}</ul>}{data.hasMoreAchievements&&<p className="mt-2 text-xs">Showing the first 50 achievements.</p>}</section>
      </>}
    </div>
  </main>;
}

function M1Dashboard(){
 const {cloudProgress,cloudStatus,cloudRefreshing,refreshCloud}=useCloudProgress();
 const section=Route.useSearch().section??"overview";
 const currentSection=dashboardSections.find(item=>item.id===section)!;
 const robotCourses=useMemo(()=>cloudProgress?.courses.filter(c=>c.course==="robot")??[],[cloudProgress?.courses]);
 const overviewTotals=useMemo(()=>({lessons:robotCourses.reduce((n,c)=>n+c.completedLessonIds.length,0),quizzes:robotCourses.reduce((n,c)=>n+c.quizResults.filter(q=>q.verification==="server-verified"&&q.status==="passed").length,0)}),[robotCourses]);
 const learningTarget=useMemo(()=>section==="learning"?resumeTarget(robotCourses[0],practicalProjects):null,[section,robotCourses]);
 const prefetchSection=useSectionPrefetch(studentSectionImports,cloudStatus==="ready"&&!!cloudProgress&&!cloudRefreshing,section);
 const [selecting,setSelecting]=useState(false),[selectionMessage,setSelectionMessage]=useState("");
 const [signingOut,setSigningOut]=useState(false),[signOutMessage,setSignOutMessage]=useState("");
 async function signOut(){if(signingOut)return;setSigningOut(true);setSignOutMessage("");try{const result=await studentAuth("nickname-logout");if(result.ok){window.location.replace("/auth/");return;}setSignOutMessage(studentAuthError(result.status));}finally{setSigningOut(false);}}

 async function choose(href:string="/practical/levels"){if(selecting)return;const select=openCourseSelector();if(!select){setSelectionMessage("Sign in to select a course.");return;}setSelecting(true);setSelectionMessage("");try{const session=await captureNicknameLearning({storage:sessionStorage})?.status();if(session?.status==="CHECKIN_REQUIRED"){window.location.assign("/student/check-in");return;}if(!session?.ok||session.status!=="LEARNING_RUNNING"){setSelectionMessage(session?.status==="LEARNING_READY"?"Refresh to confirm your automatic lab session.":session?.status==="LEARNING_NOT_AUTHORIZED"?"Learning access is closed or unavailable. Ask your instructor for help.":"No verified active learning session. Refresh your learning status.");return;}const r=await select("robot");if(!r.ok){setSelectionMessage(r.status==="MEMBERSHIP_EXPIRED"?"Membership expired. Ask your parent to renew.":r.status==="MEMBERSHIP_REQUIRED"?"An active membership is required. Ask your parent to register.":"Wix could not confirm course selection. Sign in and retry.");return;}window.location.assign(href);}finally{setSelecting(false);}}
 return <main aria-label="Student dashboard" tabIndex={0} className="h-full min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-[#f3faff] px-4 py-5 text-[#132654] sm:px-8"><div className="mx-auto min-w-0 max-w-7xl space-y-5 pb-4">
 <header className="flex items-center justify-between gap-3"><a href="/"><img src="/home/be-stem-ready-logo.svg" className="h-10 w-auto" alt="BE STEM READY"/></a>{cloudStatus==="guest"&&!signingOut?<a href="/auth/" className="rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-bold">Log in</a>:<button type="button" disabled={signingOut} onClick={()=>void signOut()} className="rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-bold disabled:opacity-50">{signingOut?"Signing out…":"Sign out"}</button>}</header>
 {signOutMessage&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{signOutMessage} <a href="/auth/" className="font-bold underline">Return to login</a></p>}
 <div className="grid min-w-0 gap-4 lg:grid-cols-[210px_minmax(0,1fr)]">
 <nav aria-label="Account dashboard navigation" className="grid grid-cols-2 gap-1 self-start rounded-2xl border border-sky-100 bg-white p-2 sm:grid-cols-3 lg:sticky lg:top-4 lg:grid-cols-1">
 {dashboardSections.map(({id,label,Icon})=><Link key={id} {...prefetchSection(id)} to="/student/dashboard" search={id==="overview"?{}:{section:id}} aria-current={section===id?"page":undefined} className={"flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 "+(section===id?"bg-sky-600 text-white":"text-slate-700 hover:bg-sky-50")}><Icon className="size-4 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{label}</span></Link>)}
 </nav>
 <div className="min-w-0 space-y-4" aria-label={currentSection.label}>
 <h1 className="text-xl font-black">{currentSection.label}</h1>
 {cloudRefreshing&&<p role="status" className="text-xs font-medium text-slate-600">Refreshing account information…</p>}
 {cloudStatus==="loading"?<section className={card} aria-busy="true"><p role="status" className="text-sm font-medium text-slate-600">Loading your account information…</p><div aria-hidden="true" className="mt-4 space-y-3 motion-safe:animate-pulse"><div className="h-5 w-1/2 rounded bg-sky-100"/><div className="grid grid-cols-2 gap-3"><div className="h-20 rounded-xl bg-sky-50"/><div className="h-20 rounded-xl bg-sky-50"/></div><div className="h-16 rounded-xl bg-sky-50"/></div></section>:cloudStatus!=="ready"||!cloudProgress?<section className={card}><p role="alert" className="text-sm">{cloudStatus==="guest"?"Sign in to view your account.":"Your account information could not be confirmed. Please retry."}</p><a href="/auth/" className="mt-4 inline-block font-bold text-sky-700">Student account</a>{cloudStatus!=="guest"&&<button type="button" onClick={refreshCloud} className="ml-4 font-bold text-sky-700">Retry</button>}</section>:<>
 {section==="overview"&&<>
 <section className={card}><div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-black">Welcome, {cloudProgress.student.name}</h2><button type="button" onClick={refreshCloud} disabled={cloudRefreshing} className="flex items-center gap-2 text-sm font-bold disabled:opacity-50"><RefreshCw className="size-4"/>{cloudRefreshing?"Refreshing…":"Refresh"}</button></div><p className="mt-2 text-sm text-slate-600">Your individual progress from Wix.</p><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs font-bold text-slate-600">Completed lessons</p><p className="mt-1 text-2xl font-black">{overviewTotals.lessons}</p></div><div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs font-bold text-slate-600">Quizzes passed</p><p className="mt-1 text-2xl font-black">{overviewTotals.quizzes}</p></div></div></section>
 <section className={card}><h2 className="text-lg font-black">Quick actions</h2><div className="mt-3 grid gap-2 sm:grid-cols-2"><Link to="/student/check-in" className="flex min-h-11 items-center gap-2 rounded-xl bg-sky-600 p-3 font-bold text-white hover:bg-sky-700"><CalendarDays className="size-5" aria-hidden="true"/>Join classroom</Link>{dashboardSections.filter(item=>["booking","learning","membership","notifications"].includes(item.id)).map(({id,label,Icon})=><Link key={id} {...prefetchSection(id)} to="/student/dashboard" search={{section:id}} className="flex min-h-11 items-center gap-2 rounded-xl border border-sky-200 p-3 font-bold text-sky-700 hover:bg-sky-50"><Icon className="size-5"/>{label}</Link>)}</div></section>
 </>}
 {section==="notifications"&&<DashboardPanelBoundary key={"notices-"+cloudProgress.student.id}><NotificationCentrePanel key={"notices-"+cloudProgress.student.id}/></DashboardPanelBoundary>}
 {section==="membership"&&<><DashboardPanelBoundary key={cloudProgress.student.id}><StudentMembershipCard key={cloudProgress.student.id} initialMembership={cloudProgress.dashboardMembership}/></DashboardPanelBoundary><Link to="/student/dashboard" search={{section:"payments"}} className="block rounded-xl bg-sky-600 p-3 text-center font-bold text-white">Manage payments and renewal</Link></>}
 {section==="booking"&&<>
 <DashboardPanelBoundary key={"booking-"+cloudProgress.student.id}><BookingAvailabilityPanel key={"booking-"+cloudProgress.student.id} openReader={openBookingAvailabilityReader} openUpcomingReader={openUpcomingBookingsReader} openBookingHistory={openBookingHistoryReader} {...(openBookingActions()??{})}/></DashboardPanelBoundary>
 <section className={card}><h2 className="text-lg font-black">Lab attendance</h2><p className="mt-2 text-sm text-slate-600">Booked students and walk-ins can join with the six-digit classroom code, subject to capacity. Learning opens automatically after verified check-in.</p><a href="/student/check-in" className="mt-3 block rounded-xl bg-sky-600 p-3 text-center font-bold text-white">Check in at the Lab</a><Link to="/student/dashboard" search={{section:"learning"}} className="mt-3 inline-block text-sm font-bold text-sky-700">Open learning session</Link></section>
 </>}
 {section==="learning"&&<><DashboardPanelBoundary key={cloudProgress.student.id}><LearningSessionPanel key={cloudProgress.student.id}/></DashboardPanelBoundary><DashboardPanelBoundary key={"recommendations-"+cloudProgress.student.id}><RecommendationsPanel key={"recommendations-"+cloudProgress.student.id}/></DashboardPanelBoundary></>}
 {section==="rewards"&&<><DashboardPanelBoundary key={"xp-"+cloudProgress.student.id}><ExperiencePointsPanel key={"xp-"+cloudProgress.student.id}/></DashboardPanelBoundary><DashboardPanelBoundary key={"badges-"+cloudProgress.student.id}><AchievementBadgesPanel key={"badges-"+cloudProgress.student.id}/></DashboardPanelBoundary><DeferredDashboardPanel key={"ranking-"+cloudProgress.student.id} label="Robotics rankings"><DashboardPanelBoundary key={"ranking-"+cloudProgress.student.id}><StudentRankingPanel key={"ranking-"+cloudProgress.student.id}/></DashboardPanelBoundary></DeferredDashboardPanel><DeferredDashboardPanel key={"streak-"+cloudProgress.student.id} label="Learning streak"><DashboardPanelBoundary key={"streak-"+cloudProgress.student.id}><LearningStreakPanel key={"streak-"+cloudProgress.student.id}/></DashboardPanelBoundary></DeferredDashboardPanel><DeferredDashboardPanel key={"challenges-"+cloudProgress.student.id} label="Learning challenges"><DashboardPanelBoundary key={"challenges-"+cloudProgress.student.id}><LearningChallengesPanel key={"challenges-"+cloudProgress.student.id}/></DashboardPanelBoundary></DeferredDashboardPanel><DeferredDashboardPanel key={"rewards-"+cloudProgress.student.id} label="Level rewards"><DashboardPanelBoundary key={"rewards-"+cloudProgress.student.id}><LevelRewardsPanel key={"rewards-"+cloudProgress.student.id}/></DashboardPanelBoundary></DeferredDashboardPanel><DeferredDashboardPanel key={"certificates-"+cloudProgress.student.id} label="Digital certificates"><DashboardPanelBoundary key={"certificates-"+cloudProgress.student.id}><DigitalCertificatesPanel key={"certificates-"+cloudProgress.student.id}/></DashboardPanelBoundary></DeferredDashboardPanel></>}
 {section==="progress"&&<><DashboardPanelBoundary key={"levels-"+cloudProgress.student.id}><LevelProgressPanel key={"levels-"+cloudProgress.student.id}/></DashboardPanelBoundary><DashboardPanelBoundary key={"performance-"+cloudProgress.student.id}><PerformancePanel key={"performance-"+cloudProgress.student.id}/></DashboardPanelBoundary></>}
 {section==="learning"&&<section className={card}><h2 className="text-xl font-black">Continue Robotics</h2><p className="mt-2 text-sm text-slate-600">Resume an unfinished activity or continue to the next unfinished lesson using your saved Wix records.</p>{(()=>{const target=learningTarget;return <><p className="mt-3 font-bold">{target?.projectId?label(target.projectId):"Explore Robotics levels"}{target?.mode?" · "+(target.mode==="learning"?"Learning":"Building"):""}</p><button type="button" disabled={selecting} onClick={()=>void choose(target?.href??"/practical/levels")} className="mt-3 rounded-xl bg-sky-600 px-4 py-3 font-bold text-white disabled:opacity-50">{target?.kind==="resume"?"Resume activity":target?.kind==="next"?"Continue learning":"Explore Robotics"}</button></>;})()}<button type="button" disabled={selecting} onClick={()=>void choose("/practical/levels")} className="ml-4 text-sm font-bold text-sky-700 disabled:opacity-50">All Robotics levels</button>{selectionMessage&&<p role="status" className="mt-3 text-sm">{selectionMessage}</p>}</section>}
 {section==="progress"&&robotCourses.map(c=><section key={c.course} className={card}><h2 className="text-xl font-black">Robotics</h2>{!c.available?<p className="mt-2 text-sm text-slate-600">Curriculum tracking is not connected yet.</p>:<>
 <p className="mt-3 text-3xl font-black">{c.completionPercent}%</p><progress className="mt-2 h-3 w-full accent-sky-500" value={c.completionPercent??0} max={100} aria-label="Course completion"/>
 <div className="mt-3 grid grid-cols-2 gap-3 text-sm"><p><BookOpen className="inline size-4"/> {c.completedLessonIds.length}/{c.totalLessons} lessons</p><p><Wrench className="inline size-4"/> {c.completedProjectIds.length}/{c.totalProjects} building activities</p><p><ClipboardCheck className="inline size-4"/> {c.quizResults.length} quiz attempts</p></div>
 {c.currentLessonId&&<p className="mt-4 text-sm">Last activity: <a className="font-bold text-sky-700 underline" href={"/projects/"+encodeURIComponent(c.currentLessonId)}>{label(c.currentLessonId)}</a></p>}
 {c.lastActivityAt&&<p className="mt-1 text-xs text-slate-500">Last saved: {new Date(c.lastActivityAt).toLocaleString()}</p>}
 
 <DashboardPanelBoundary key={cloudProgress.student.id}><StudentLearningHistory key={cloudProgress.student.id} course={c}/></DashboardPanelBoundary>
 </>}</section>)}
 {section==="payments"&&<><section className={card}><h2 className="text-lg font-black">Membership payments</h2><DashboardPanelBoundary key={cloudProgress.student.id}><MembershipHistoryPanel key={cloudProgress.student.id} openReader={openMembershipHistoryReader}/></DashboardPanelBoundary></section><DashboardPanelBoundary key={cloudProgress.student.id}><AccountPaymentControls key={cloudProgress.student.id}/></DashboardPanelBoundary></>}
 {section==="settings"&&<section className={card}><h2 className="text-lg font-black">Your account</h2><p className="mt-2 text-sm text-slate-600">Signed in as {cloudProgress.student.name}. Sensitive account recovery requires verification of the registered email.</p><Link to="/student/dashboard" search={{section:"notifications"}} className="mt-4 inline-block rounded-xl border border-sky-200 px-4 py-3 font-bold text-sky-700">Notification preferences</Link><button type="button" disabled={signingOut} onClick={()=>void signOut()} className="mt-3 block rounded-xl border px-4 py-3 font-bold disabled:opacity-50">Sign out</button></section>}
 {section==="settings"&&<DashboardPanelBoundary key={"recovery-"+cloudProgress.student.id}><AccountPaymentControls key={"recovery-"+cloudProgress.student.id} purpose="recovery"/></DashboardPanelBoundary>}
 </>}
 </div></div>
 </div></main>;
}
