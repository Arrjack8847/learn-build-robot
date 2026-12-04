import {createFileRoute} from "@tanstack/react-router";
import {m1ProgressEnabled} from "@/lib/m1-progress";
import {LabSessionPage} from "@/components/practical/LabSessionPage";
export const Route=createFileRoute("/student/lab-session")({
 component:()=>m1ProgressEnabled?<LabSessionPage/>:<main className="grid h-full place-items-center p-6"><section className="space-y-4 text-center"><h1 className="text-2xl font-bold">Lab Session</h1><p>Learning access is not enabled in this environment.</p><a className="font-bold text-sky-700" href="/student/dashboard">My profile</a></section></main>,
 head:()=>({meta:[{title:"Robotics Lab Session | BE STEM READY"},{name:"robots",content:"noindex, nofollow"}]}),
});
