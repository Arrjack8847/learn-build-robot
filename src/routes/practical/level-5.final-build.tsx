import {m1ProgressEnabled} from "@/lib/m1-progress";
import {M1FinalAssessment} from "@/components/m1-final-assessment";
import {J12345Assessment} from "@/components/j5/J12345Assessment";
import { createFileRoute } from "@tanstack/react-router";
import { FinalBuildExam } from "@/components/practical/FinalBuildExam";

export const Route = createFileRoute("/practical/level-5/final-build")({
  component: () => m1ProgressEnabled?<M1FinalAssessment level={5}/>:import.meta.env["VITE_J5_PRIVATE_UI"]==="true"?<J12345Assessment mode="challenge" level={5}/>:<FinalBuildExam level={5} />,
});
