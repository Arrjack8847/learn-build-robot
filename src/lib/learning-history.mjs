// S9: derive history exclusively from the authenticated, validated Wix progress snapshot.
// Never use localStorage, invent timestamps, or combine students' records.
export function learningHistory(course){
 if(!course||course.course!=="robot"||!course.available)return [];
 const rows=[];
 for(const [mode,ids] of [["learning",course.completedLessonIds],["building",course.completedProjectIds]]){
  for(const id of ids){const at=course.completionTimes?.[mode+":"+id];rows.push({key:mode+":"+id,kind:mode,projectId:id,status:"completed",at:Number.isSafeInteger(at)&&at>0?at:null});}
 }
 for(const q of course.quizResults)rows.push({key:"quiz:"+q.attemptId,kind:"quiz",projectId:q.projectId,status:q.status,at:q.submittedAt,score:q.score,total:q.total,verification:q.verification});
 return rows.sort((a,b)=>(b.at??-1)-(a.at??-1)||a.key.localeCompare(b.key));
}
export function filterHistory(rows,kind){return kind==="all"?rows:rows.filter(r=>r.kind===kind);}
