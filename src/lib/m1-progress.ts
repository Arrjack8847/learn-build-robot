import {captureProgressWriter,type ProgressEvent} from "./student-auth-wix.mjs";
// Only the existing local development review uses M1, until live deployment is verified.
export const m1ProgressEnabled=import.meta.env.DEV&&import.meta.env["VITE_J5_PRIVATE_UI"]!=="true";
export function openProgressWriter(){
 if(typeof window==="undefined")return null;
 try{return captureProgressWriter({storage:window.sessionStorage,url:import.meta.env["VITE_BSR_WIX_STUDENT_AUTH_URL"]||undefined});}catch{return null;}
}
export type {ProgressEvent};
