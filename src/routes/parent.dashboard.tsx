import {createFileRoute} from "@tanstack/react-router";
import {ParentAccount} from "../components/v2/student/ParentAccount";
export const Route=createFileRoute("/parent/dashboard")({component:ParentAccount,head:()=>({meta:[{title:"Parent dashboard | BE STEM READY"},{name:"robots",content:"noindex, nofollow"}]})});
