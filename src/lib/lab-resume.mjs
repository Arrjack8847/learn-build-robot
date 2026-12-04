import {learningIds,buildingIds,referenceIds} from "./resume-catalog.mjs";
const learning=new Set(learningIds),building=new Set(buildingIds),reference=new Set(referenceIds);
export function labResumeTarget(course,progression){
 if(course?.course!=="robot"||!course.available||!Array.isArray(progression?.levels))return null;
 const a=course.resumeActivity;
 if(a?.kind!=="visit"||typeof a.projectId!=="string"||!["learning","building"].includes(a.mode))return null;
 const id=a.projectId,level=Number(/^level-([2-6])-/.exec(id)?.[1]??1),row=progression.levels[level-1];
 if(row?.level!==level||!["unlocked","in-progress","awaiting-final","completed"].includes(row.status))return null;
 if(a.mode==="learning"&&(!learning.has(id)||course.completedLessonIds.includes(id)))return null;
 if(a.mode==="building"&&(!(building.has(id)||reference.has(id))||course.completedProjectIds.includes(id)||learning.has(id)&&!course.completedLessonIds.includes(id)))return null;
 const position=Number.isSafeInteger(a.position)&&a.position>=1&&a.position<=10000?a.position:null;
 return {projectId:id,mode:a.mode,level,position,href:"/practical/"+encodeURIComponent(id)+"?mode="+a.mode+(position===null?"":"&slide="+position)};
}
