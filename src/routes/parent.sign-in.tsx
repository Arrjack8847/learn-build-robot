import {createFileRoute} from "@tanstack/react-router";
import {ParentAccount} from "../components/v2/student/ParentAccount";
export const Route=createFileRoute("/parent/sign-in")({component:ParentAccount,head:()=>({meta:[{title:"Parent sign-in | BE STEM READY"},{name:"robots",content:"noindex, nofollow"}]})});
