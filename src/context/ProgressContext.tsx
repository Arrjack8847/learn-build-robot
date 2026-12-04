import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {m1ProgressEnabled,openProgressReader,openDashboardReader,type ProgressSnapshot} from "@/lib/m1-progress";
import {createProgressRefreshGate} from "@/lib/progress-refresh-gate.mjs";
import { DEMO_STUDENT_NAME } from "@/config/app";
import { allLessons, theoryModules } from "@/data/theory";
import { practicalProjects } from "@/data/practical";
import type { PracticalGrade, QuizAttempt, StudentProgress } from "@/types/learning";

const PRIVATE_J5 = import.meta.env["VITE_J5_PRIVATE_UI"] === "true";
const STORAGE_KEY = "robolearn.progress.v1";
const validLessonIds = new Set(allLessons.map((lesson) => lesson.id));
const validModuleIds = new Set(theoryModules.map((module) => module.id));
const validProjectIds = new Set(practicalProjects.map((project) => project.id));
const validStepIds = new Set(
  practicalProjects.flatMap((project) => project.steps.map((step) => step.id)),
);

const emptyProgress: StudentProgress = {
  studentName: DEMO_STUDENT_NAME,
  completedLessonIds: [],
  lastTheoryPageByModule: {},
  completedStepIds: [],
  legacyStepCompletionIds: [],
  quizAttempts: [],
  practicalGrades: [],
};

interface ProgressContextValue {
  cloudProgress: ProgressSnapshot|null;
  cloudStatus:"loading"|"guest"|"ready"|"error";
  cloudRefreshing:boolean;
  refreshCloud:()=>void;
  progress: StudentProgress;
  hydrated: boolean;
  setStudentName: (name: string) => void;
  isLessonCompleted: (lessonId: string) => boolean;
  toggleLessonCompleted: (lessonId: string, value?: boolean) => void;
  setLastTheoryPage: (moduleId: string, pageIndex: number) => void;
  isStepCompleted: (stepId: string) => boolean;
  toggleStepCompleted: (stepId: string, value?: boolean) => void;
  addQuizAttempt: (attempt: QuizAttempt) => void;
  addPracticalGrade: (grade: PracticalGrade) => void;
  resetProgress: () => void;
  stats: {
    totalLessons: number;
    completedLessons: number;
    theoryPercent: number;
    totalProjects: number;
    completedProjects: number;
    practicalPercent: number;
    overallPercent: number;
    averageQuizScore: number | null;
    averagePracticalGrade: number | null;
  };
}

const ProgressContext = createContext<ProgressContextValue | null>(null);
type CloudProgressValue=Pick<ProgressContextValue,"cloudProgress"|"cloudStatus"|"cloudRefreshing"|"refreshCloud">;
const CloudProgressContext=createContext<CloudProgressValue|null>(null);
const totalUnitsInCatalog=allLessons.length+practicalProjects.reduce((n,p)=>n+p.steps.length,0);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function readTheoryPages(value: unknown) {
  const pages: Record<string, number> = {};
  if (!isRecord(value)) return pages;

  for (const [moduleId, pageIndex] of Object.entries(value)) {
    if (
      validModuleIds.has(moduleId) &&
      typeof pageIndex === "number" &&
      Number.isInteger(pageIndex) &&
      pageIndex >= 0 &&
      pageIndex < 100
    ) {
      pages[moduleId] = pageIndex;
    }
  }
  return pages;
}

function isQuizAttempt(value: unknown): value is QuizAttempt {
  if (!isRecord(value)) return false;
  const candidate = value as Partial<QuizAttempt>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.lessonId === "string" &&
    validLessonIds.has(candidate.lessonId) &&
    typeof candidate.lessonTitle === "string" &&
    typeof candidate.score === "number" &&
    typeof candidate.total === "number" &&
    typeof candidate.percentage === "number" &&
    typeof candidate.takenAt === "string" &&
    Array.isArray(candidate.results) &&
    candidate.results.every(
      (result) =>
        isRecord(result) &&
        typeof result["questionId"] === "string" &&
        typeof result["answer"] === "string" &&
        typeof result["correct"] === "boolean",
    ) &&
    isStringArray(candidate.strengths) &&
    isStringArray(candidate.review)
  );
}

function isPracticalGrade(value: unknown): value is PracticalGrade {
  if (!isRecord(value)) return false;
  const candidate = value as Partial<PracticalGrade>;
  if (!isRecord(candidate.breakdown)) return false;
  const breakdown = candidate.breakdown as Partial<PracticalGrade["breakdown"]>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.projectId === "string" &&
    validProjectIds.has(candidate.projectId) &&
    typeof candidate.projectTitle === "string" &&
    typeof candidate.total === "number" &&
    typeof breakdown.assembly === "number" &&
    typeof breakdown.components === "number" &&
    typeof breakdown.functionality === "number" &&
    typeof breakdown.explanation === "number" &&
    isStringArray(candidate.strengths) &&
    isStringArray(candidate.issues) &&
    isStringArray(candidate.improvements) &&
    isStringArray(candidate.recommendedModuleIds) &&
    typeof candidate.gradedAt === "string"
  );
}

function readStored(): StudentProgress {
  if (typeof window === "undefined") return emptyProgress;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProgress;
    const parsed = JSON.parse(raw) as Partial<StudentProgress> | null;
    if (!parsed || typeof parsed !== "object") return emptyProgress;

    return {
      studentName: typeof parsed.studentName === "string" ? parsed.studentName : emptyProgress.studentName,
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds.filter(
            (id): id is string => typeof id === "string" && validLessonIds.has(id),
          )
        : [],
      lastTheoryPageByModule: readTheoryPages(parsed.lastTheoryPageByModule),
      completedStepIds: Array.isArray(parsed.completedStepIds)
        ? parsed.completedStepIds.filter(
            (id): id is string => typeof id === "string" && validStepIds.has(id),
          )
        : [],
      // Historical s7/s8 were manual operations or a custom frame sharing s7's ID.
      // Neither can safely be mapped to the inserted rail or frame lesson.
      // Keep them as historic evidence, never mark the new physical tasks completed.
      legacyStepCompletionIds: [...new Set([
        ...(Array.isArray(parsed.legacyStepCompletionIds) ? parsed.legacyStepCompletionIds : []),
        ...(Array.isArray(parsed.completedStepIds) ? parsed.completedStepIds : []),
      ].filter((id): id is string => id === "marksmanship-s7" || id === "marksmanship-s8"))],
      quizAttempts: Array.isArray(parsed.quizAttempts)
        ? parsed.quizAttempts.filter(isQuizAttempt).slice(0, 20)
        : [],
      practicalGrades: Array.isArray(parsed.practicalGrades)
        ? parsed.practicalGrades.filter(isPracticalGrade).slice(0, 20)
        : [],
    };
  } catch {
    return emptyProgress;
  }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<StudentProgress>(emptyProgress);
  const [hydrated, setHydrated] = useState(false);
  const [cloudProgress,setCloudProgress]=useState<ProgressSnapshot|null>(null);
  const [cloudStatus,setCloudStatus]=useState<"loading"|"guest"|"ready"|"error">("loading");
  const [cloudRefreshing,setCloudRefreshing]=useState(false);
  const gate=useRef(createProgressRefreshGate());
  const activeRead=useRef<ReturnType<typeof openProgressReader>>(null);
  const verified=useRef<{read:NonNullable<ReturnType<typeof openProgressReader>>;studentId:string}|null>(null);
  const requestCloud=useCallback((passive:boolean,retain:boolean)=>{
    if(!m1ProgressEnabled)return;
    // Only combine when membership is part of the initial view; avoid adding
    // payment-ledger latency to unrelated dashboard and learning pages.
    const membershipView=typeof window!=="undefined"&&window.location.pathname.replace(/\/$/,"")==="/student/dashboard"&&new URLSearchParams(window.location.search).get("section")==="membership";
    const guard=gate.current,read=membershipView?openDashboardReader():openProgressReader(),prior=verified.current;
    const sameSession=Boolean(read&&prior?.read.isCurrent());
    const requestId=guard.begin(passive&&Boolean(read&&activeRead.current?.isCurrent()));
    if(requestId===null)return;
    activeRead.current=read;
    const clear=(status:"loading"|"guest"|"error")=>{
      verified.current=null;setCloudProgress(null);setCloudStatus(status);setProgress(emptyProgress);setCloudRefreshing(false);
    };
    if(!read){guard.finish(requestId);clear("guest");return;}
    const keep=retain&&sameSession;
    if(keep)setCloudRefreshing(true);else clear("loading");
    void Promise.resolve().then(read).then(r=>{
      if(!guard.isCurrent(requestId))return;
      if(!read.isCurrent()){clear("guest");return;}
      if(!r.ok||!r.student||!r.courses){clear(r.status==="STUDENT_AUTH_REQUIRED"?"guest":"error");return;}
      if(keep&&prior?.studentId!==r.student.id){clear("error");return;}
      verified.current={read,studentId:r.student.id};
      setCloudProgress({student:r.student,courses:r.courses,...(r.membershipStatus==="ready"&&r.membership?{dashboardMembership:{snapshot:r.membership,receivedAt:Date.now()}}:{})});setCloudStatus("ready");
      setProgress({...emptyProgress,studentName:r.student.name});setCloudRefreshing(false);
    }).catch(()=>{if(guard.isCurrent(requestId))clear("error");}).finally(()=>guard.finish(requestId));
  },[]);
  // All writes and manual refreshes supersede older reads. Session changes and
  // restored pages additionally clear private records before the new request.
  const refreshCloud=useCallback(()=>requestCloud(false,true),[requestCloud]);
  const refreshPassive=useCallback(()=>requestCloud(true,true),[requestCloud]);
  const refreshSession=useCallback(()=>requestCloud(false,false),[requestCloud]);

  useEffect(() => {
    // Legacy shared-browser data is never loaded into a private student session.
    setProgress(PRIVATE_J5 || m1ProgressEnabled ? emptyProgress : readStored());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || PRIVATE_J5 || m1ProgressEnabled) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      /* storage unavailable — demo progress simply will not persist */
    }
  }, [progress, hydrated]);

  useEffect(()=>{
    if(!m1ProgressEnabled)return;
    refreshSession();
    window.addEventListener("bsr-s2-session-changed",refreshSession);
    window.addEventListener("bsr-m1-progress-saved",refreshCloud);
    window.addEventListener("focus",refreshPassive);
    window.addEventListener("online",refreshPassive);
    const visible=()=>{if(document.visibilityState==="visible")refreshPassive();};document.addEventListener("visibilitychange",visible);
    const resume=(event:PageTransitionEvent)=>{if(event.persisted)refreshSession();};window.addEventListener("pageshow",resume);
    return()=>{gate.current.invalidate();activeRead.current=null;verified.current=null;window.removeEventListener("bsr-s2-session-changed",refreshSession);window.removeEventListener("bsr-m1-progress-saved",refreshCloud);window.removeEventListener("focus",refreshPassive);window.removeEventListener("online",refreshPassive);document.removeEventListener("visibilitychange",visible);window.removeEventListener("pageshow",resume);};
  },[refreshCloud,refreshPassive,refreshSession]);

  // Private pages may retain temporary component state, but this legacy store
  // may not be used to grant or present student completion.
  const toggleInList = useCallback(
    (key: "completedLessonIds" | "completedStepIds", id: string, value?: boolean) => {
      if (PRIVATE_J5) return;
      setProgress((prev) => {
        const has = prev[key].includes(id);
        const next = value ?? !has;
        if (next === has) return prev;
        return {
          ...prev,
          [key]: next ? [...prev[key], id] : prev[key].filter((x) => x !== id),
        };
      });
    },
    [],
  );

  const completedStepIds=useMemo(()=>new Set(progress.completedStepIds),[progress.completedStepIds]);
  const completedLessonIds=useMemo(()=>new Set(progress.completedLessonIds),[progress.completedLessonIds]);
  const stats=useMemo<ProgressContextValue["stats"]>(()=>{
    const totalLessons = allLessons.length;
    const completedLessons = progress.completedLessonIds.length;
    const theoryPercent = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;

    const totalProjects = practicalProjects.length;
    const completedProjects = practicalProjects.filter((p) =>
      p.steps.every((s) => completedStepIds.has(s.id)),
    ).length;
    const practicalPercent = totalProjects
      ? Math.round((completedProjects / totalProjects) * 100)
      : 0;

    const totalUnits = totalUnitsInCatalog;
    const doneUnits =
      completedLessons +
      practicalProjects.reduce(
        (n, p) => n + p.steps.filter((s) => completedStepIds.has(s.id)).length,
        0,
      );

    const averageQuizScore = progress.quizAttempts.length
      ? Math.round(
          progress.quizAttempts.reduce((n, a) => n + a.percentage, 0) / progress.quizAttempts.length,
        )
      : null;
    const averagePracticalGrade = progress.practicalGrades.length
      ? Math.round(
          progress.practicalGrades.reduce((n, g) => n + g.total, 0) / progress.practicalGrades.length,
        )
      : null;

    const robot=cloudProgress?.courses.find(c=>c.course==="robot");
    return {
        totalLessons: m1ProgressEnabled?(robot?.totalLessons??0):totalLessons,
        completedLessons:m1ProgressEnabled?(robot?.completedLessonIds.length??0):completedLessons,
        theoryPercent:m1ProgressEnabled?(robot?.totalLessons?Math.round(100*robot.completedLessonIds.length/robot.totalLessons):0):theoryPercent,
        totalProjects:m1ProgressEnabled?(robot?.totalProjects??0):totalProjects,
        completedProjects:m1ProgressEnabled?(robot?.completedProjectIds.length??0):completedProjects,
        practicalPercent:m1ProgressEnabled?(robot?.totalProjects?Math.round(100*robot.completedProjectIds.length/robot.totalProjects):0):practicalPercent,
        overallPercent: m1ProgressEnabled?(robot?.completionPercent??0):totalUnits ? Math.round((doneUnits / totalUnits) * 100) : 0,
        averageQuizScore:m1ProgressEnabled?(robot?.quizResults.length?Math.round(robot.quizResults.reduce((n,q)=>n+q.scorePercent,0)/robot.quizResults.length):null):averageQuizScore,
        averagePracticalGrade,
    };
  },[progress.completedLessonIds,completedStepIds,progress.quizAttempts,progress.practicalGrades,cloudProgress?.courses]);
  const actions=useMemo(()=>({
      setStudentName: (name) =>
        !PRIVATE_J5 && setProgress((prev) => ({ ...prev, studentName: name.trim().slice(0, 32) })),
      isLessonCompleted: (id) => completedLessonIds.has(id),
      toggleLessonCompleted: (id, v) => toggleInList("completedLessonIds", id, v),
      setLastTheoryPage: (moduleId, pageIndex) => {
        if (PRIVATE_J5 || !validModuleIds.has(moduleId) || !Number.isInteger(pageIndex) || pageIndex < 0) return;
        setProgress((prev) => ({
          ...prev,
          lastTheoryPageByModule: {
            ...prev.lastTheoryPageByModule,
            [moduleId]: Math.min(pageIndex, 99),
          },
        }));
      },
      isStepCompleted: (id) => completedStepIds.has(id),
      toggleStepCompleted: (id, v) => toggleInList("completedStepIds", id, v),
      addQuizAttempt: (attempt) =>
        !PRIVATE_J5 && setProgress((prev) => ({ ...prev, quizAttempts: [attempt, ...prev.quizAttempts].slice(0, 20) })),
      addPracticalGrade: (grade) =>
        !PRIVATE_J5 && setProgress((prev) => ({
          ...prev,
          practicalGrades: [grade, ...prev.practicalGrades].slice(0, 20),
        })),
      resetProgress: () => setProgress(emptyProgress),
  } satisfies Omit<ProgressContextValue,"progress"|"hydrated"|"stats"|keyof CloudProgressValue>),[toggleInList,completedLessonIds,completedStepIds]);
  const cloud=useMemo<CloudProgressValue>(()=>({cloudProgress,cloudStatus,cloudRefreshing,refreshCloud}),[cloudProgress,cloudStatus,cloudRefreshing,refreshCloud]);
  const value=useMemo<ProgressContextValue>(()=>({progress,hydrated,...cloud,...actions,stats}),[progress,hydrated,cloud,actions,stats]);

  return <CloudProgressContext.Provider value={cloud}><ProgressContext.Provider value={value}>{children}</ProgressContext.Provider></CloudProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside ProgressProvider");
  return ctx;
}

/** Cloud-only consumers do not subscribe to local prototype progress changes. */
export function useCloudProgress(){
 const ctx=useContext(CloudProgressContext);
 if(!ctx)throw new Error("useCloudProgress must be used inside ProgressProvider");
 return ctx;
}

/** Derived helpers shared across screens. */
export function useModuleProgress() {
  const { progress } = useProgress();
  return useCallback(
    (moduleId: string) => {
      const mod = theoryModules.find((m) => m.id === moduleId);
      if (!mod) return { completed: 0, total: 0, percent: 0, status: "Not Started" as const };
      const completed = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
      const total = mod.lessons.length;
      const percent = total ? Math.round((completed / total) * 100) : 0;
      const status = completed === 0 ? "Not Started" : completed === total ? "Completed" : "In Progress";
      return { completed, total, percent, status } as const;
    },
    [progress.completedLessonIds],
  );
}

export function useProjectProgress() {
  const { progress,cloudProgress } = useProgress();
  return useCallback(
    (projectId: string) => {
      const project = practicalProjects.find((p) => p.id === projectId);
      if (!project) return { completed: 0, total: 0, percent: 0, status: "Not Started" as const };
      if(m1ProgressEnabled){const done=cloudProgress?.courses.find(c=>c.course==="robot")?.completedProjectIds.includes(projectId)??false;return {completed:done?project.steps.length:0,total:project.steps.length,percent:done?100:0,status:done?"Completed" as const:"Not Started" as const};}
      const completed = project.steps.filter((s) => progress.completedStepIds.includes(s.id)).length;
      const total = project.steps.length;
      const percent = total ? Math.round((completed / total) * 100) : 0;
      const status = completed === 0 ? "Not Started" : completed === total ? "Completed" : "In Progress";
      return { completed, total, percent, status } as const;
    },
    [progress.completedStepIds,cloudProgress],
  );
}
