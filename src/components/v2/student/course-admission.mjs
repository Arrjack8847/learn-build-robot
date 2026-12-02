// Client-side projection only; server admission and fresh document reads remain required.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function admitActivityCourse(course,resume,path){
 const match=typeof path==='string'&&/^\/practical\/([a-z0-9_-]{1,128})\?mode=(learning|building)$/.exec(path);
 if(!match||!exact(course,['kind','level','contentVersion','projectId','mode','activities','documents'])||course.kind!=='activity'||course.level!==resume?.level||!Number.isInteger(course.level)||course.level<1||course.level>6||!token(course.contentVersion)||course.projectId!==match[1]||course.mode!==match[2]||!Array.isArray(resume.activities))return null;
 const assigned=resume.activities.filter(a=>a.path===path&&a.mode===course.mode).map(a=>a.activityId);
 if(!assigned.length||new Set(assigned).size!==assigned.length||!Array.isArray(course.activities)||course.activities.length!==assigned.length||new Set(course.activities.map(a=>a?.activityId)).size!==assigned.length||course.activities.some(a=>!exact(a,['activityId','mode'])||!token(a.activityId)||a.mode!==course.mode||!assigned.includes(a.activityId)))return null;
 const docs=course.documents;if(!Array.isArray(docs)||docs.length>100||new Set(docs.map(d=>d?.id)).size!==docs.length||docs.some(d=>!exact(d,['id','label'])||typeof d.id!=='string'||!/^pdf-\d{4}$/.test(d.id)||typeof d.label!=='string'||!d.label.trim()||d.label.length>200||/[\u0000-\u001f\u007f]/.test(d.label)))return null;
 return {kind:'activity',level:course.level,contentVersion:course.contentVersion,projectId:course.projectId,mode:course.mode,activities:course.activities.map(({activityId,mode})=>({activityId,mode})),documents:docs.map(({id,label})=>({id,label}))};
}
export function activityCourseCurrent(opened,student,grant,now){
 return !!opened&&!!student&&!!grant&&student.studentId===opened.studentId&&student.source===opened.source&&student.membership==='active'&&student.grant==='active'&&grant.id===opened.grantId&&grant.version===opened.grantVersion&&stamp(student.serverNow)&&stamp(grant.endsAt)&&stamp(opened.snapshot?.serverNow)&&stamp(opened.snapshot?.validUntil)&&opened.snapshot.validUntil<=grant.endsAt&&student.serverNow<opened.snapshot.validUntil&&Number.isFinite(now)&&Number.isFinite(opened.snapshot.receivedAtMonotonic)&&now>=opened.snapshot.receivedAtMonotonic&&opened.snapshot.serverNow+now-opened.snapshot.receivedAtMonotonic<opened.snapshot.validUntil;
}
