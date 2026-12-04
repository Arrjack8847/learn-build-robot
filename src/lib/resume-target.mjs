import {learningIds,buildingIds,referenceIds} from "./resume-catalog.mjs";
const learning=new Set(learningIds),building=new Set(buildingIds),reference=new Set(referenceIds);
const url=(id,mode)=>"/practical/"+encodeURIComponent(id)+"?mode="+mode;
export function resumeTarget(course,projects){
 if(!course||course.course!=="robot"||!course.available)return null;
 const ordered=[...projects].sort((a,b)=>(a.level??1)-(b.level??1)||(a.number??0)-(b.number??0));
 const known=new Set(ordered.map(p=>p.id)),doneLearn=new Set(course.completedLessonIds),doneBuild=new Set(course.completedProjectIds);
 const activity=course.resumeActivity;
 if(activity&&known.has(activity.projectId)){
  const {projectId:id,mode,kind}=activity;
  if(kind==="visit"&&(mode==="learning"?learning.has(id)&&!doneLearn.has(id):mode==="building"&&(building.has(id)&&!doneBuild.has(id)||reference.has(id))))return {href:url(id,mode)+(Number.isSafeInteger(activity.position)&&activity.position>=1&&activity.position<=10000?"&slide="+activity.position:""),projectId:id,mode,kind:"resume"};
  // Prefer the next unfinished activity in the same mode, then any remaining activity.
  const allowed=mode==="learning"?learning:building,done=mode==="learning"?doneLearn:doneBuild;
  const idx=ordered.findIndex(p=>p.id===id);
  const next=[...ordered.slice(idx+1),...ordered.slice(0,idx)].find(p=>allowed.has(p.id)&&!done.has(p.id));
  if(next)return {href:url(next.id,mode),projectId:next.id,mode,kind:"next"};
 }
 // Old checkpoints have no mode. Never guess when a project has both learning and building content.
 if(!activity&&known.has(course.currentLessonId)){
  const id=course.currentLessonId,canLearn=learning.has(id)&&!doneLearn.has(id),canBuild=building.has(id)&&!doneBuild.has(id);
  if(canLearn&&canBuild)return {href:"/projects/"+encodeURIComponent(id),projectId:id,kind:"review"};
  if(canLearn||canBuild)return {href:url(id,canLearn?"learning":"building"),projectId:id,mode:canLearn?"learning":"building",kind:"resume"};
 }
 const next=ordered.find(p=>learning.has(p.id)&&!doneLearn.has(p.id));
 if(next)return {href:url(next.id,"learning"),projectId:next.id,mode:"learning",kind:"next"};
 const build=ordered.find(p=>building.has(p.id)&&!doneBuild.has(p.id));
 if(build)return {href:url(build.id,"building"),projectId:build.id,mode:"building",kind:"next"};
 return {href:"/practical/levels",kind:"browse"};
}
