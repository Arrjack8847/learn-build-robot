import {validMembershipHistory} from "./student-auth-wix.mjs";
import {validAdminStudentCommand,validAdminStudentResponse} from "./admin-students.mjs";
export function validAdminMembershipCommand(x){
 if(x?.action==="memberships")return validAdminStudentCommand({...x,action:"students"});
 if(x?.action==="membership-detail")return validAdminStudentCommand({...x,action:"student-profile"});
 return false;
}
function snapshot(m){
 if(m===null)return true;
 const time=n=>Number.isSafeInteger(n)&&n>0&&n<8640000000000000;
 if(!m||Object.keys(m).length!==7||m.course!=="robot"||m.environment!=="sandbox"||!time(m.observedAt)||!Number.isSafeInteger(m.remainingDays)||m.remainingDays<0)return false;
 if(m.status==="not_enrolled")return m.activatedAt===null&&m.expiresAt===null&&m.remainingDays===0;
 return time(m.activatedAt)&&time(m.expiresAt)&&m.activatedAt<=m.observedAt&&m.expiresAt>m.activatedAt&&m.status===(m.observedAt<m.expiresAt?"active":"expired")&&m.remainingDays===Math.max(0,Math.ceil((m.expiresAt-m.observedAt)/86400000));
}
export function validAdminMembershipResponse(cmd,x){
 if(!validAdminMembershipCommand(cmd)||x?.ok!==true)return false;
 if(cmd.action==="memberships"){
  if(Object.keys(x).length!==5||x.status!=="ADMIN_MEMBERSHIPS"||!Array.isArray(x.items)||!x.items.every(s=>s&&Object.keys(s).length===4&&snapshot(s.membership)))return false;
  return validAdminStudentResponse({...cmd,action:"students"},{...x,status:"ADMIN_STUDENTS",items:x.items.map(({membership,...s})=>s)});
 }
 const s=x.student;
 return Object.keys(x).length===4&&x.status==="ADMIN_MEMBERSHIP_DETAIL"&&s?.accountId===cmd.accountId&&validAdminStudentResponse({action:"students",page:1,nickname:""},{ok:true,status:"ADMIN_STUDENTS",page:1,total:1,items:[s]})&&validMembershipHistory(x.history);
}
export async function readAdminMemberships(cmd,request=fetch,signal){
 if(!validAdminMembershipCommand(cmd))return {ok:false,status:"INVALID_INPUT"};
 try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(cmd),signal});const x=await r.json();return r.ok&&validAdminMembershipResponse(cmd,x)?x:{ok:false,status:["ADMIN_ACCESS_REQUIRED","ADMIN_CONNECTION_REQUIRED","DIRECTORY_CHANGED","STUDENT_NOT_FOUND"].includes(x?.status)?x.status:"MEMBERSHIP_UNAVAILABLE"};}catch{return {ok:false,status:"MEMBERSHIP_UNAVAILABLE"};}
}
