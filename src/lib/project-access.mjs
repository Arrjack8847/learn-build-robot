import {classifyCoursePath} from "./j5-course-path.mjs";
// All protected routes map to the same Wix command as the academic write paths.
export function projectAccessTarget(path,mode){
 if(path==="/student/lab-session"||path==="/student/lab-session/")return {scope:"shell"};
 const p=classifyCoursePath(path);
 if(p.scope==="shell")return {scope:"shell"};
 if(p.scope!=="protected")return {scope:"invalid"};
 if(p.kind==="level"||p.kind==="category")return {scope:"target",target:{kind:"level",level:p.level}};
 if(p.kind==="challenge")return {scope:"target",target:{kind:"challenge",level:p.level}};
 if(p.kind==="activity")return {scope:"target",target:{kind:mode==="learning"?"learning":"building",projectId:p.projectId}};
 return {scope:"target",target:{kind:p.kind,projectId:p.projectId}};
}
