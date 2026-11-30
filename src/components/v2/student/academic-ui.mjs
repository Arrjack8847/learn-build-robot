// Presentation validation only. Every navigation must be authorized again by the server.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const level=x=>Number.isInteger(x)&&x>=1&&x<=6;
const count=x=>Number.isSafeInteger(x)&&x>=0;
const reply=(r,source)=>r?.ok===true&&['verified','fixture'].includes(source)&&r.source===source&&token(r.version)&&count(r.serverNow)&&r.value&&typeof r.value==='object';
const unique=(rows,key)=>new Set(rows.map(key)).size===rows.length;
export function projectAcademicHistory(r,source,dashboard){
 if(!reply(r,source)||dashboard?.source!==source||!token(dashboard.studentId)||r.serverNow<dashboard.serverNow)return null;
 const h=r.value;if(h.currentLevel!==dashboard.currentLevel||!Array.isArray(h.levels)||h.levels.length!==6||!unique(h.levels,x=>x?.level)||!Array.isArray(dashboard.levels))return null;
 for(const l of h.levels){const d=dashboard.levels.find(x=>x.level===l?.level);if(!d||!level(l.level)||l.status!==d.status||l.completed!==d.completed||l.required!==d.required)return null;}
 const q=h.quizHistory,b=h.buildHistory,p=h.progress;
 if(!Array.isArray(q)||!unique(q,x=>x?.attemptId)||q.some(x=>!x||!token(x.attemptId)||!token(x.activityId)||!level(x.level)||x.level>h.currentLevel||!count(x.score)||x.score>5||typeof x.passed!=='boolean'||!count(x.submittedAt)||x.submittedAt>r.serverNow))return null;
 if(!Array.isArray(b)||b.some(x=>!x||!level(x.level)||x.level>h.currentLevel||!token(x.variantId)||!['started','awaiting-inspection','passed','failed','expired'].includes(x.state)||!(x.submittedAt===null||count(x.submittedAt)&&x.submittedAt<=r.serverNow)))return null;
 if(p!==undefined&&(!Array.isArray(p)||p.some(x=>!x||!token(x.activityId)||!level(x.level)||x.level>h.currentLevel||!['learning','building','quiz'].includes(x.mode)||!count(x.position)||typeof x.completed!=='boolean')))return null;
 return {currentLevel:h.currentLevel,quizHistory:q.map(({attemptId,activityId,level,score,passed,submittedAt})=>({attemptId,activityId,level,score,passed,submittedAt})),buildHistory:b.map(({level,variantId,state,submittedAt})=>({level,variantId,state,submittedAt})),progress:(p??[]).map(({activityId,level,mode,position,completed})=>({activityId,level,mode,position,completed}))};
}
export function projectAcademicResume(r,source,dashboard,requestedLevel,grantEndsAt){
 if(!reply(r,source)||dashboard?.source!==source||dashboard.grant!=='active'||!level(requestedLevel)||requestedLevel>dashboard.currentLevel||!dashboard.levels?.some(x=>x.level===requestedLevel&&x.status!=='locked')||!count(grantEndsAt)||r.serverNow<dashboard.serverNow)return null;
 const v=r.value,n=v.navigation;if(v.studentId!==dashboard.studentId||v.level!==requestedLevel||v.currentLevel!==dashboard.currentLevel||v.version!==r.version||v.serverNow!==r.serverNow||!count(v.endsAt)||v.endsAt<=r.serverNow||v.endsAt>grantEndsAt||!n||!Array.isArray(n.activities)||!unique(n.activities,x=>x?.activityId))return null;
 const paths=new Set(),activities=[];
 for(const a of n.activities){if(!a||!token(a.activityId)||!['learning','building','quiz'].includes(a.mode)||!count(a.position)||typeof a.completed!=='boolean')return null;
  const pattern=a.mode==='quiz'?/^\/quiz\/[a-z0-9_-]{1,128}$/:new RegExp('^/practical/[a-z0-9_-]{1,128}\\?mode='+a.mode+'$');
  if(a.path!==null&&(typeof a.path!=='string'||!pattern.test(a.path)))return null;
  if(a.path)paths.add(a.path);activities.push({activityId:a.activityId,mode:a.mode,path:a.path,position:a.position,completed:a.completed});
 }
 const final='/practical/level-'+requestedLevel+'/final-build';if(n.finalBuildPath!==null&&n.finalBuildPath!==final)return null;
 if(n.finalBuildPath)paths.add(final);
 if(n.continuePath!==null&&!paths.has(n.continuePath))return null;
 const references=[];
 if(Array.isArray(v.builds)&&unique(v.builds,x=>x?.id))for(const b of v.builds){
  const url=wixReferenceUrl(b?.reference?.url);
  if(b?.state==='started'&&b.level===requestedLevel&&token(b.id)&&count(b.deadlineAt)&&b.deadlineAt>r.serverNow&&url&&Number.isInteger(b.reference.page)&&b.reference.page>0)references.push({attemptId:b.id,url,page:b.reference.page,deadlineAt:Math.min(b.deadlineAt,v.endsAt)});
 }
 return {level:requestedLevel,version:r.version,serverNow:r.serverNow,endsAt:v.endsAt,activities,finalBuildPath:n.finalBuildPath,continuePath:n.continuePath,references};
}
// Only exact already-authorized Wix source locators may be handed to the protected
// viewer. This is a format check, NOT a registry membership or access decision.
export function wixReferenceUrl(value){
 return typeof value==='string'&&/^https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[A-Za-z0-9_]+\.pdf(?:\?[^#\s\\]*)?$/.test(value)?value:null;
}
