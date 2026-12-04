import {readResumePosition} from "@/lib/resume-position";
import {useActivitySync} from "@/lib/use-activity-sync";
import { lazy, useEffect,useLayoutEffect, useRef, useState } from "react";
import {DashboardPanelBoundary} from "@/components/dashboard-panel-boundary";
import {useNextStepPrefetch} from "@/lib/use-next-step-prefetch";
import {nextAssemblyModule} from "@/lib/next-assembly-module.mjs";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronLeft,
  CircleHelp,
  Cog,
  Lightbulb,
  Puzzle,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trophy,
  TriangleAlert,
} from "lucide-react";

const Marksman3DPreview = lazy(() => import("@/components/practical/Marksman3DPreview").then(m => ({default:m.Marksman3DPreview})));
const AccelerationCarPdfViewer = lazy(() => import("@/components/practical/AccelerationCarPdfViewer").then(m => ({default:m.AccelerationCarPdfViewer})));
const PdfActivityViewer = lazy(() => import("@/components/practical/PdfActivityViewer").then(m => ({default:m.PdfActivityViewer})));
import { pdfActivityManuals } from "@/data/pdfActivityManuals";
import { getLevelOneLecture } from "@/data/levelOneLectures";
import { getLevelTwoLecture } from "@/data/levelTwoLectures";
import { getLevelThreeLecture } from "@/data/levelThreeLectures";
import { getLevelFourBuildingManual } from "@/data/levelFourBuilding";
import { levelFourLearningManuals } from "@/data/levelFourLearning";
import { getLevelFiveSixBuildingManual, levelFiveSixLearningLectures } from "@/data/levelFiveSixContent";
const LevelOneLearningStudio = lazy(() => import("@/components/practical/LevelOneLearningStudio").then(m => ({default:m.LevelOneLearningStudio})));
import { BuildingStudioHeader, BuildingStepDrawer, BuildingFloatingDock, BuildingStudioCompletion } from "@/components/practical/BuildingStudio";
const StepThreeAssembly = lazy(() => import("@/components/practical/StepThreeAssembly").then(m => ({default:m.StepThreeAssembly})));
const StepFourAssembly = lazy(() => import("@/components/practical/StepFourAssembly").then(m => ({default:m.StepFourAssembly})));
const StepSevenRailsAssembly = lazy(() => import("@/components/practical/StepSevenRailsAssembly").then(m => ({default:m.StepSevenRailsAssembly})));
const StepEightAssembly = lazy(() => import("@/components/practical/StepEightAssembly").then(m => ({default:m.StepEightAssembly})));
const StepNineAssemblyReview = lazy(() => import("@/components/practical/StepNineAssemblyReview").then(m => ({default:m.StepNineAssemblyReview})));
const StepTenAssembly = lazy(() => import("@/components/practical/StepTenAssembly").then(m => ({default:m.StepTenAssembly})));
const StepElevenAssembly = lazy(() => import("@/components/practical/StepElevenAssembly").then(m => ({default:m.StepElevenAssembly})));
const StepTwelveAssembly = lazy(() => import("@/components/practical/StepTwelveAssembly").then(m => ({default:m.StepTwelveAssembly})));
const StepThirteenAssembly = lazy(() => import("@/components/practical/StepThirteenAssembly").then(m => ({default:m.StepThirteenAssembly})));
const StepFourteenAssembly = lazy(() => import("@/components/practical/StepFourteenAssembly").then(m => ({default:m.StepFourteenAssembly})));
const StepFiveAssembly = lazy(() => import("@/components/practical/StepFiveAssembly").then(m => ({default:m.StepFiveAssembly})));
const StepSixAssembly = lazy(() => import("@/components/practical/StepSixAssembly").then(m => ({default:m.StepSixAssembly})));
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useProgress } from "@/context/ProgressContext";
import { getProject } from "@/data/practical";
import type { PracticalProject } from "@/types/learning";

export const Route = createFileRoute("/practical/$projectId")({
  validateSearch: (search: Record<string, unknown>): { mode: "building" | "learning"; variant?: "optimized"; slide?: number } => ({
    mode: search["mode"] === "learning" ? "learning" : "building",
    ...(search["variant"] === "optimized" ? { variant: "optimized" as const } : {}),
    ...(typeof search["slide"] === "number" && Number.isInteger(search["slide"]) && search["slide"] >= 1
      ? { slide: search["slide"] as number } : {}),
  }),
  component: PracticalProjectPage,
});

type SessionStage = "steps" | "complete";
const nextAssemblyImports:Record<string,()=>Promise<unknown>>={
 "3":()=>import("@/components/practical/StepThreeAssembly"),
 "4":()=>import("@/components/practical/StepFourAssembly"),
 "5":()=>import("@/components/practical/StepFiveAssembly"),
 "6":()=>import("@/components/practical/StepSixAssembly"),
 "7":()=>import("@/components/practical/StepSevenRailsAssembly"),
 "8":()=>import("@/components/practical/StepEightAssembly"),
 "9":()=>import("@/components/practical/StepNineAssemblyReview"),
 "10":()=>import("@/components/practical/StepTenAssembly"),
 "11":()=>import("@/components/practical/StepElevenAssembly"),
 "12":()=>import("@/components/practical/StepTwelveAssembly"),
 "13":()=>import("@/components/practical/StepThirteenAssembly"),
 "14":()=>import("@/components/practical/StepFourteenAssembly")
};

function PracticalProjectPage() {
  const { projectId = "" } = Route.useParams();
  const { mode, variant } = Route.useSearch();
  const project = getProject(projectId);
  const { hydrated } = useProgress();

  if (!project) {
    return <MissingProject />;
  }

  const lecture = project.level === 1 ? getLevelOneLecture(project.id) :
    project.level === 2 ? getLevelTwoLecture(project.id) :
    project.level === 3 ? getLevelThreeLecture(project.id) :
    project.level === 4 && levelFourLearningManuals[project.id]
      ? { projectId: project.id, url: levelFourLearningManuals[project.id]!.url, learningOnly: false } :
    project.level === 5 || project.level === 6 ? levelFiveSixLearningLectures[project.id] : undefined;
  // Legacy direct links to slide-only projects should still open their lecture.
  if (lecture && (mode === "learning" || lecture.learningOnly)) {
    return <DashboardPanelBoundary><LevelOneLearningStudio key={project.id} projectId={project.id} title={project.title} level={project.level === 5 || project.level === 6 ? project.level : project.level === 4 ? 4 : project.level === 3 ? 3 : project.level === 2 ? 2 : 1} categoryId={project.categoryId} lecture={lecture} /></DashboardPanelBoundary>;
  }

  if (!hydrated) {
    return <BuildLoading />;
  }

  if (project.level === 4 && mode === "building") {
    const buildingManual = getLevelFourBuildingManual(project.id, variant);
    if (buildingManual) {
      return <DashboardPanelBoundary><PdfActivityViewer key={project.id + "-" + (variant ?? "basic")} manual={buildingManual} /></DashboardPanelBoundary>;
    }
  }

  if ((project.level === 5 || project.level === 6) && mode === "building") {
    const buildingManual = getLevelFiveSixBuildingManual(project.id, variant);
    if (buildingManual) {
      return <DashboardPanelBoundary><PdfActivityViewer key={project.id + "-" + (variant ?? "basic")} manual={buildingManual} /></DashboardPanelBoundary>;
    }
  }

  if (project.id === "acceleration-car") {
    return <DashboardPanelBoundary><AccelerationCarPdfViewer /></DashboardPanelBoundary>;
  }

  const pdfManual = pdfActivityManuals[project.id];
  if (pdfManual) {
    return <DashboardPanelBoundary><PdfActivityViewer key={project.id} manual={pdfManual} /></DashboardPanelBoundary>;
  }

  return <BuildSession key={project.id} project={project} />;
}

function BuildSession({ project }: { project: PracticalProject }) {
  const { progress, isStepCompleted, toggleStepCompleted } = useProgress();
  const firstIncompleteIndex = project.steps.findIndex((step) => !isStepCompleted(step.id));
  const [currentIndex, setCurrentIndex] = useState(
    firstIncompleteIndex >= 0 ? firstIncompleteIndex : 0,
  );
  const [resumeReady,setResumeReady]=useState(false),[resumeError,setResumeError]=useState(false),[resumeRetry,setResumeRetry]=useState(0);
  const sync=useActivitySync(project.id,"building",resumeReady,currentIndex+1);
  useEffect(()=>{let active=true;setResumeReady(false);setResumeError(false);void readResumePosition(project.id,"building",project.steps.length,null).then(position=>{if(!active)return;if(position!==null)setCurrentIndex(position-1);setResumeReady(true);}).catch(()=>{if(active)setResumeError(true);});return()=>{active=false;};},[project.id,project.steps.length,resumeRetry]);
  const lessonScrollArea = useRef<HTMLElement>(null);
  const previousStepIndex = useRef(currentIndex);
  useLayoutEffect(() => {
    // Every new lesson starts at its heading, regardless of the preceding 3D workspace height.
    if (currentIndex !== previousStepIndex.current && lessonScrollArea.current) {
      lessonScrollArea.current.scrollTop = 0;
    }
    previousStepIndex.current = currentIndex;
  }, [currentIndex]);
  const [stage, setStage] = useState<SessionStage>("steps");
  const [stepsOpen, setStepsOpen] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [stepThreeReady, setStepThreeReady] = useState(false);
  const [stepFourReady, setStepFourReady] = useState(false);
  const [stepFiveReady, setStepFiveReady] = useState(false);
  const [stepSixReady, setStepSixReady] = useState(false);
  const [preview3D, setPreview3D] = useState(true);
  const [previewStep2Ready, setPreviewStep2Ready] = useState(false);
  const currentStep = project.steps[currentIndex];
  const nextModule=nextAssemblyModule(project.id,currentStep?.number,project.steps[currentIndex+1]?.number);
  useNextStepPrefetch(nextAssemblyImports,nextModule,resumeReady&&!resumeError&&stage==="steps"&&!sync.busy&&!sync.error);

  if(!resumeReady)return <main className="grid h-full place-items-center p-4"><section><p role="status">{resumeError?"Wix progress could not be confirmed.":"Checking saved building position…"}</p>{resumeError&&<button type="button" onClick={()=>setResumeRetry(n=>n+1)}>Retry</button>}</section></main>;
  if (!currentStep) {
    return <MissingProject />;
  }

  if (stage === "complete") {
    return (
      <BuildCelebration
        onReview={() => {
          setCurrentIndex(0);
          setStage("steps");
        }}
        project={project}
        studentName={progress.studentName || "Builder"}
      />
    );
  }

  const isLastStep = currentIndex === project.steps.length - 1;
  const currentStepId = currentStep.id;
  const isStepThree = project.id === "marksmanship" && currentStep.number === 3;
  const isStepFour = project.id === "marksmanship" && currentStep.number === 4;
  const isStepFive = project.id === "marksmanship" && currentStep.number === 5;
  const isStepSix = project.id === "marksmanship" && currentStep.number === 6;
  const isStepSeven = project.id === "marksmanship" && currentStep.number === 7;
  const isStepEight = project.id === "marksmanship" && currentStep.number === 8;
  const isStepNine = project.id === "marksmanship" && currentStep.number === 9;
  const isStepTen = project.id === "marksmanship" && currentStep.number === 10;
  const isStepEleven = project.id === "marksmanship" && currentStep.number === 11;
  const isStepTwelve = project.id === "marksmanship" && currentStep.number === 12;
  const isStepThirteen = project.id === "marksmanship" && currentStep.number === 13;
  const isStepFourteen = project.id === "marksmanship" && currentStep.number === 14;
  const isInteractiveMarksman = project.id === "marksmanship" && currentStep.number >= 1 && currentStep.number <= 14;
  const completedCount = project.steps.filter(step => isStepCompleted(step.id)).length;
  const displayedPercent = Math.round((completedCount / project.steps.length) * 100);
  const helpItem =
    project.troubleshooting.length > 0
      ? project.troubleshooting[currentIndex % project.troubleshooting.length]
      : undefined;
  const hasHelp = Boolean(helpItem || project.safetyNote);

  async function finishCurrentStep() {
    if ((isStepThree && !stepThreeReady) || (isStepFour && !stepFourReady) || (isStepFive && !stepFiveReady) || (isStepSix && !stepSixReady)) return;
    if(isLastStep&&!(await sync.complete()))return;
    toggleStepCompleted(currentStepId, true);
    if (isLastStep) {
      setStage("complete");
      return;
    }
    setCurrentIndex((index) => index + 1);
  }

  return (
    <div className="relative flex h-[100svh] flex-col overflow-hidden bg-[#f3faff] text-slate-800">


      {sync.error && <p role="alert" className="text-center text-xs text-rose-700">{sync.error}</p>}
      <BuildingStudioHeader title={project.title} projectId={project.id} step={currentIndex + 1} total={project.steps.length}
        onOpenSteps={() => setStepsOpen(true)}
        onPreviousStep={() => setCurrentIndex(index => Math.max(0, index - 1))}
        previousDisabled={currentIndex === 0} />
      <BuildingStepDrawer open={stepsOpen} onOpenChange={setStepsOpen}
        title={project.title} activeIndex={currentIndex}
        items={project.steps.map(item => ({id: item.id, label: `Step ${item.number} · ${item.title}`, completed: isStepCompleted(item.id)}))}
        onSelect={index => setCurrentIndex(index)} />


      <main ref={lessonScrollArea} className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain">

        <div className={isInteractiveMarksman ? "mx-auto w-full max-w-[1540px] px-2 pb-4 pt-2 sm:px-4" : "mx-auto w-full max-w-[1540px] px-2 pb-48 pt-2 sm:px-4"}>


          <div className="mx-auto w-full max-w-[1540px]">
            <div className="min-w-0">
              <div className={isInteractiveMarksman ? "relative w-full min-w-0" : "relative flex min-h-[min(68dvh,650px)] w-full items-center justify-center overflow-hidden rounded-[26px] border border-sky-100 bg-[#f3faff] p-3 shadow-sm"}>
              {!isInteractiveMarksman && <div aria-hidden="true" className="circuit-grid absolute inset-0 opacity-20" />}
              <DashboardPanelBoundary key={currentStep.id}>
              {project.id === "marksmanship" && currentStep.number <= 2 && preview3D && currentStep.image ? (
                <Marksman3DPreview
                  step={currentStep.number}
                  referenceImage={currentStep.image}
                  onReadyChange={setPreviewStep2Ready}
                   onCompleteStep={finishCurrentStep}
                  onBeginStep2={() => {
                    // This is an explicit learner action confirming parts prepared.
                    // Playing the animation alone never marks Step 2 completed.
                    toggleStepCompleted(currentStepId, true);
                    setPreviewStep2Ready(false);
                    setCurrentIndex(1);
                  }}
                />
              ) : project.id === "marksmanship" && currentStep.number === 3 ? (
                <StepThreeAssembly onReadyChange={setStepThreeReady} onCompleteStep={finishCurrentStep} />
              ) : project.id === "marksmanship" && currentStep.number === 4 ? (
                <StepFourAssembly onReadyChange={setStepFourReady} onBackToStep3={() => setCurrentIndex(2)} onCompleteStep={finishCurrentStep} />
              ) : isStepFive ? (
                <StepFiveAssembly onReadyChange={setStepFiveReady}
                  onBackToStep4={() => setCurrentIndex(3)}
                  onContinueToStep6={finishCurrentStep} />
              ) : isStepSix ? (
                <StepSixAssembly onReadyChange={setStepSixReady}
                  onBackToStep5={() => setCurrentIndex(4)}
                  onContinueToStep7={finishCurrentStep} />
              ) : isStepSeven ? (
                <StepSevenRailsAssembly onCompleteStep={finishCurrentStep} />
              ) : isStepEight ? (
                <StepEightAssembly onReadyChange={() => {}}
                  onBackToStep7={() => setCurrentIndex(6)}
                  onContinueToStep9={finishCurrentStep} />
              ) : isStepNine ? (
                <StepNineAssemblyReview onCompleteStep={finishCurrentStep} />
              ) : isStepTen ? (
                <StepTenAssembly onCompleteStep={finishCurrentStep} />
              ) : isStepEleven ? (
                <StepElevenAssembly onCompleteStep={finishCurrentStep} />
              ) : isStepTwelve ? (
                <StepTwelveAssembly onCompleteStep={finishCurrentStep} />
              ) : isStepThirteen ? (
                <StepThirteenAssembly onCompleteStep={finishCurrentStep} />
              ) : isStepFourteen ? (
                <StepFourteenAssembly onCompleteStep={finishCurrentStep} />
              ) : currentStep.image ? (
                <picture className="block">
                  {/^\/marksmanship\/steps\/(?:[1-9]|[12][0-9]|3[01])\.png$/.test(currentStep.image) && <source type="image/webp" srcSet={currentStep.image.replace(/\.png$/, ".lossless-v1.webp")} />}
                  <img
                  alt={`${project.title} step ${currentStep.number}: ${currentStep.title}`}
                  className="relative block max-h-[min(68dvh,720px)] w-full object-contain"
                  loading="eager"
                  src={currentStep.image}
                />
                </picture>
              ) : (
                <div
                  className="relative grid min-h-[220px] w-full place-items-center rounded-[22px] bg-sky-50 sm:min-h-[300px] md:min-h-[420px] md:rounded-[28px]"
                  role="img"
                  aria-label={project.title}
                >
                  <Bot className="size-28 text-sky-400" aria-hidden="true" />
                </div>
              )}
              </DashboardPanelBoundary>
            </div>
            </div>


          </div>
        </div>
      </main>

      {!isInteractiveMarksman && (
        <BuildingFloatingDock label={`Step ${currentStep.number} · ${currentStep.title}`}
          instruction={currentStep.description} expanded={dockExpanded} onExpandedChange={setDockExpanded}
          onPrevious={() => setCurrentIndex(index => Math.max(0, index - 1))}
          previousDisabled={currentIndex === 0}
          onNext={finishCurrentStep} nextLabel={isLastStep ? "Finish Robot" : "Done & Next"}
          details={currentStep.note ? <p className={`mt-2 rounded-xl p-2 text-xs ${currentStep.note.type === "warning" ? "bg-amber-50" : "bg-sky-50"}`}>{currentStep.note.text}</p> : undefined}
        />
      )}

    </div>
  );
}

function BuildCelebration({ project, onReview }: {
  project: PracticalProject; studentName: string; onReview: () => void;
}) {
  return (
    <BuildingStudioCompletion title={project.title} onReview={onReview}>
      <Button asChild className="min-h-12 rounded-2xl bg-[#168eea] font-bold text-white hover:bg-[#0d7fda]">
        <Link params={{ projectId: project.id }} to="/projects/$projectId">
          Back to Project <ArrowRight aria-hidden="true" className="size-4"/>
        </Link>
      </Button>
    </BuildingStudioCompletion>
  );
}

function MissingProject() {
  return (
    <div className="grid h-full place-items-center bg-background px-5 text-center">
      <div>
        <h1 className="text-2xl font-bold">We couldn’t find that robot.</h1>
        <Link className="mt-5 inline-flex items-center gap-2 font-semibold text-primary" to="/practical/levels">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Choose a robot
        </Link>
      </div>
    </div>
  );
}

function BuildLoading() {
  return (
    <div aria-live="polite" className="grid min-h-[100svh] place-items-center bg-white">
      <p className="text-sm font-semibold text-slate-500">Finding your next step…</p>
    </div>
  );
}
