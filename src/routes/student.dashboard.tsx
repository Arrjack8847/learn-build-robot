import {createFileRoute} from "@tanstack/react-router";
import {ConnectedStudent} from "../components/v2/student/ConnectedStudent";
// Production uses the verified transport; isolated fixtures are mounted only by the separate QA bundle.
export const Route=createFileRoute("/student/dashboard")({component:ConnectedStudent,head:()=>({meta:[{title:"Student dashboard | BE STEM READY"},{name:"robots",content:"noindex, nofollow"}]})});
