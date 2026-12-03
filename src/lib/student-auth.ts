import {createDirectStudentAuth,STUDENT_AUTH_URL} from "./student-auth-wix.mjs";
export type StudentChoice={id:string;name:string};
type Reply={ok:boolean;status:string;students?:StudentChoice[];student?:StudentChoice};
const directActions=new Set(["nickname-login","nickname-status","nickname-logout","register","request","verify","list","sign-in","status","logout"]);
export async function studentAuth(action:string,body?:object):Promise<Reply>{
 try{
  if(directActions.has(action)){
   const auth=createDirectStudentAuth({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||STUDENT_AUTH_URL});
   const pending=auth(action,body);
   if(action==="nickname-logout")window.dispatchEvent(new Event("bsr-s2-session-changed"));
   const r=await pending;
   if(action==="nickname-logout"||(r.ok&&(action==="nickname-login"||(action==="nickname-status"&&r.status==="NOT_VERIFIED"))))window.dispatchEvent(new Event("bsr-s2-session-changed"));
   if(r.ok&&(["verify","sign-in","logout"].includes(action)||(action==="status"&&r.status==="NOT_VERIFIED")))window.dispatchEvent(new Event("bsr-m1-session-changed"));
   return r;
  }
  // Parent-authorized enrollment remains on the unchanged legacy preview boundary.
  if(!["enroll","enrollment-status"].includes(action))return {ok:false,status:"AUTH_UNAVAILABLE"};
  const response=await fetch("/api/dev/student-auth/"+action,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"X-STEM-Student-Auth":"1",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await response.json();if(typeof data?.ok!=="boolean"||typeof data.status!=="string")throw Error();return data;
 }catch{return {ok:false,status:"AUTH_UNAVAILABLE"};}
}
export function studentAuthError(status:string){return ({LOGOUT_UNCONFIRMED:"Signed out on this browser. Wix could not confirm server revocation. A copied session may remain valid until expiry.",LOGIN_LIMIT:"Too many login attempts. Try again in 15 minutes.",NICKNAME_TAKEN:"This nickname is already registered. Choose another.",WEAK_PIN:"Choose a PIN that is not a repeated digit or a common sequence.",REGISTRATION_LIMIT:"The testing registration limit has been reached. Try again later.",REGISTRATION_UNCONFIRMED:"Wix could not confirm registration. Ask staff to check the record before retrying.",CONFIGURATION_REQUIRED:"Student sign-in is not enabled in this private test yet.",AUTH_UNAVAILABLE:"The service is temporarily unavailable.",PREVIEW_EMAIL_BUDGET:"The shared private testing email limit has been reached. Try again later.",COOLDOWN:"Wait 60 seconds before requesting another code.",LOCKED:"Too many attempts. Try again later.",INVALID_OR_EXPIRED:"The code is incorrect or expired. Check your email or request another code.",DELIVERY_UNCONFIRMED:"Email delivery could not be confirmed. Try again after 60 seconds.",HOURLY_LIMIT:"Too many verification code requests. Try again later.",ALREADY_ENROLLED:"This student's PIN has already been set.",INVALID_INPUT:"Choose a six-digit PIN that is not a common sequence.",SIGN_IN_REFUSED:"Unable to verify. Check your details or sign in again."} as Record<string,string>)[status]??"Request could not be confirmed. Please retry.";}
