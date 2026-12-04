import {captureNicknameBookingActions} from "./student-auth-wix.mjs";
import {captureNicknameBookingHistory} from "./student-auth-wix.mjs";
import {captureNicknameUpcomingBookings,captureNicknameBookingAvailability,captureNicknameMembershipHistory,captureNicknameMembershipReader,captureNicknameDashboardReader,captureNicknameProgressReader,captureNicknameProgressWriter,captureNicknameCourseSelector,captureNicknameQuiz,type ProgressEvent, type Reply} from "./student-auth-wix.mjs";
// Only the existing local development review uses M1, until live deployment is verified.
export const m1ProgressEnabled=import.meta.env.DEV&&import.meta.env["VITE_J5_PRIVATE_UI"]!=="true";
export function openProgressWriter():((event:ProgressEvent)=>Promise<Reply>)|null{
 if(typeof window==="undefined")return null;
 try{const writer=captureNicknameProgressWriter({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});return writer?async(event)=>{const r=await writer(event);if(r.ok)window.dispatchEvent(new CustomEvent("bsr-m1-progress-saved",{detail:{kind:event.kind}}));return r;}:null;}catch{return null;}
}
export function openCourseSelector(){
 if(typeof window==="undefined")return null;
 try{return captureNicknameCourseSelector({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}
}
export type {ProgressEvent};

export function openProgressReader(){
 if(typeof window==="undefined")return null;
 try{return captureNicknameProgressReader({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}
}
export function openDashboardReader(){
 if(typeof window==="undefined")return null;
 try{return captureNicknameDashboardReader({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}
}
export type {CourseProgress,ProgressSnapshot,ReportedQuiz} from "./student-auth-wix.mjs";

export function openNicknameQuiz(){if(typeof window==="undefined")return null;try{return captureNicknameQuiz({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}}

export function openMembershipReader(){if(typeof window==="undefined")return null;try{return captureNicknameMembershipReader({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}}
export type {MembershipSnapshot} from "./student-auth-wix.mjs";

export function openMembershipHistoryReader(){if(typeof window==="undefined")return null;try{return captureNicknameMembershipHistory({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}}

export function openBookingAvailabilityReader(){if(typeof window==="undefined")return null;try{return captureNicknameBookingAvailability({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}}

export function openUpcomingBookingsReader(){if(typeof window==="undefined")return null;try{return captureNicknameUpcomingBookings({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}}

export function openBookingHistoryReader(){if(typeof window==="undefined")return null;try{return captureNicknameBookingHistory({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}}

export function openBookingActions(){if(typeof window==="undefined")return null;try{return captureNicknameBookingActions({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined,reconcileUnconfirmed:true});}catch{return null;}}
