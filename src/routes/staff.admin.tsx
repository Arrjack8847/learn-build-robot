import {createFileRoute} from "@tanstack/react-router";
import {AdminConnectedWorkspace} from "../components/v2/admin/AdminWorkspace";
import {v2Fetch} from "../components/v2/runtime-transport.mjs";
const mountedModules=["bookings","sessions","assessments"] as const;
export const Route=createFileRoute("/staff/admin")({component:StaffAdminRoute,head:()=>({meta:[{title:"Staff administration | BE STEM READY"},{name:"robots",content:"noindex, nofollow"}]})});
function StaffAdminRoute(){return <AdminConnectedWorkspace request={v2Fetch} mountedModules={mountedModules} mode="verified"/>;}
