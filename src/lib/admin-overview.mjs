import {measureLocalRequest} from "./local-performance.mjs";
import {boundedReadSignal} from "./display-read-retry.mjs";
import {validAdminStudentResponse} from "./admin-students.mjs";
export const adminMetricKeys=["registeredPreviewAccounts","roboticsBookingsToday","upcomingRoboticsBookings","attendanceRecordedToday","waitingListEntries","activeWaitlistOffers"];
export function validAdminOverview(x){
 if(!x||Object.keys(x).length!==5||x.ok!==true||x.status!=="ADMIN_OVERVIEW"||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||x.observedAt>=8640000000000000||!x.actor||Object.keys(x.actor).length!==3||!/^staff-[a-z0-9-]{10,64}$/.test(x.actor.staffId??"")||x.actor.role!=="admin"||typeof x.actor.displayName!=="string"||!x.actor.displayName.trim()||x.actor.displayName.length>80||!x.metrics||Object.keys(x.metrics).length!==adminMetricKeys.length)return false;
 return adminMetricKeys.every(k=>Number.isSafeInteger(x.metrics[k])&&x.metrics[k]>=0)&&x.metrics.attendanceRecordedToday<=x.metrics.roboticsBookingsToday;
}
export function validCombinedAdminOverview(x){
 if(!x||Object.keys(x).length!==6)return false;
 const {directory,...overview}=x;
 return validAdminOverview(overview)&&validAdminStudentResponse({action:"students",page:1,nickname:""},directory)&&directory.total===overview.metrics.registeredPreviewAccounts;
}
const error=status=>({ok:false,status});
export async function readLocalAdminDashboard(request=fetch,signal){
 try{
  signal=boundedReadSignal(signal);if(signal.aborted)return error("ADMIN_OVERVIEW_UNAVAILABLE");
  const r=await measureLocalRequest("admin-dashboard-read",()=>request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"admin-dashboard-read"}),signal}));
  const x=await r.json();
  if(signal.aborted)return error("ADMIN_OVERVIEW_UNAVAILABLE");
  if(r.status===400&&x?.ok===false&&x.status==="INVALID_INPUT"&&!signal?.aborted)return readLocalAdminOverview(request,signal);
  if(!r.ok)return error(["ADMIN_ACCESS_REQUIRED","ADMIN_CONNECTION_REQUIRED","OVERVIEW_CHANGED"].includes(x?.status)?x.status:"ADMIN_OVERVIEW_UNAVAILABLE");
  if(!validCombinedAdminOverview(x)||signal?.aborted)return error("ADMIN_OVERVIEW_UNAVAILABLE");
  const {directory,...overview}=x;return {ok:true,status:x.status,overview,directory};
 }catch{return error("ADMIN_OVERVIEW_UNAVAILABLE");}
}
export async function readLocalAdminOverview(request=fetch,signal){
 try{signal=boundedReadSignal(signal);if(signal.aborted)return error("ADMIN_OVERVIEW_UNAVAILABLE");const r=await measureLocalRequest("admin-overview",()=>request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:"{}",signal}));const x=await r.json();if(signal.aborted)return error("ADMIN_OVERVIEW_UNAVAILABLE");if(!r.ok)return error(["ADMIN_ACCESS_REQUIRED","ADMIN_CONNECTION_REQUIRED","OVERVIEW_CHANGED"].includes(x?.status)?x.status:"ADMIN_OVERVIEW_UNAVAILABLE");if(!validAdminOverview(x))return error("ADMIN_OVERVIEW_UNAVAILABLE");return {ok:true,status:x.status,overview:x};}catch{return error("ADMIN_OVERVIEW_UNAVAILABLE");}
}
