// Compatibility only: the obsolete dashboard never renders, even with legacy query strings.
import {createFileRoute,redirect} from "@tanstack/react-router";
import {m1ProgressEnabled} from "@/lib/m1-progress";
export const Route=createFileRoute("/parent/dashboard")({beforeLoad:()=>{if(m1ProgressEnabled)throw redirect({to:"/student/dashboard",replace:true});throw redirect({to:"/parent/sign-in",replace:true});},head:()=>({meta:[{title:"Student registration | BE STEM READY"},{name:"robots",content:"noindex, nofollow"}]})});
