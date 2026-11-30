// Academic writes share the student request journal. No payload or result is persisted.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const ops=['learning/checkpoint','quiz/begin','quiz/submit','final-build/begin','final-build/submit'];
export const isAcademicOperation=op=>ops.includes(op);
export function academicInput(op,input){
 if(op==='learning/checkpoint'&&exact(input,['resourceId','position'])&&token(input.resourceId)&&integer(input.position))return {resourceId:input.resourceId,position:input.position};
 if(op==='quiz/begin'&&exact(input,['activityId'])&&token(input.activityId))return {activityId:input.activityId};
 if(op==='quiz/submit'&&exact(input,['attemptId','answers'])&&token(input.attemptId)&&input.answers&&typeof input.answers==='object'&&!Array.isArray(input.answers)&&Object.keys(input.answers).length===5&&Object.entries(input.answers).every(([id,v])=>token(id)&&Number.isInteger(v)&&v>=0&&v<4))return {attemptId:input.attemptId,answers:Object.fromEntries(Object.entries(input.answers))};
 if(op==='final-build/begin'&&exact(input,['level'])&&Number.isInteger(input.level)&&input.level>=1&&input.level<=6)return {level:input.level};
 if(op==='final-build/submit'&&exact(input,['attemptId'])&&token(input.attemptId))return {attemptId:input.attemptId};
 return null;
}
// Minimal, correlated status only. Never accept an attempt body, answers or Wix URL as a receipt.
export function academicReceipt(reply,source,requestId){
 return reply?.ok===true&&['verified','fixture'].includes(source)&&reply.source===source&&token(requestId)&&reply.requestId===requestId&&token(reply.version)&&integer(reply.serverNow)&&exact(reply.value,['status','version','auditRef'])&&reply.value.status==='committed'&&reply.value.version===reply.version&&token(reply.value.auditRef);
}
// Use only freshly authenticated resume data; the authority still validates all writes.
export function academicMutationAllowed(resume,path,op,input,expectedVersion){
 const i=academicInput(op,input),n=resume?.navigation;
 if(!i||!token(expectedVersion)||!token(resume?.version)||!Number.isInteger(resume?.level)||resume.level!==resume.currentLevel||!Array.isArray(n?.activities))return false;
 const final='/practical/level-'+resume.level+'/final-build';
 if(op==='learning/checkpoint'||op==='quiz/begin')return expectedVersion===resume.version&&n.activities.some(a=>a.path===path&&a.activityId===(i.activityId??i.resourceId)&&(op==='quiz/begin'?a.mode==='quiz':['learning','building'].includes(a.mode)));
 if(op==='final-build/begin')return expectedVersion===resume.version&&path===final&&n.finalBuildPath===final&&i.level===resume.level&&Array.isArray(resume.builds)&&!resume.builds.some(a=>['started','awaiting-inspection'].includes(a.state));
 if(op==='final-build/submit')return path===final&&n.finalBuildPath===final&&Array.isArray(resume.builds)&&resume.builds.some(a=>a.id===i.attemptId&&a.version===expectedVersion&&a.state==='started'&&a.level===resume.level&&integer(a.deadlineAt)&&integer(resume.serverNow)&&resume.serverNow<=a.deadlineAt);
 return Array.isArray(resume.quizzes)&&resume.quizzes.some(a=>a.id===i.attemptId&&a.version===expectedVersion&&a.state==='started'&&a.level===resume.level&&n.activities.some(x=>x.path===path&&x.mode==='quiz'&&x.activityId===a.activityId)&&Array.isArray(a.questions)&&a.questions.length===5&&a.questions.every(q=>Object.hasOwn(i.answers,q.id)));
}
// Reject level-only legacy admission and any payload-bearing assessment descriptor.
export function admitAssessmentCourse(course,resume,path){
 if(!course||course.level!==resume?.level||!token(course.contentVersion)||!Array.isArray(course.documents)||course.documents.length!==0||!Array.isArray(course.activities)||!Array.isArray(resume.activities))return false;
 if(path==='/practical/level-'+resume.level+'/final-build')return exact(course,['kind','level','contentVersion','activities','documents'])&&course.kind==='challenge'&&course.activities.length===0&&resume.finalBuildPath===path;
 const match=typeof path==='string'&&/^\/quiz\/([a-z0-9_-]{1,128})$/.exec(path);
 if(!match||!exact(course,['kind','level','contentVersion','projectId','mode','activities','documents'])||course.kind!=='quiz'||course.mode!=='quiz'||course.projectId!==match[1])return false;
 const assigned=resume.activities.filter(a=>a.path===path&&a.mode==='quiz').map(a=>a.activityId);
 return assigned.length>0&&new Set(assigned).size===assigned.length&&course.activities.length===assigned.length&&new Set(course.activities.map(a=>a?.activityId)).size===assigned.length&&course.activities.every(a=>exact(a,['activityId','mode'])&&a.mode==='quiz'&&assigned.includes(a.activityId));
}
