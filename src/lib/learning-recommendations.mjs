const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const level=n=>Number.isInteger(n)&&n>=1&&n<=6;
const rules={COMPLETE_LEARNING:["learning"],RESUME_ACTIVITY:["learning","building"],COMPLETE_BUILD:["building"],TAKE_QUIZ:["quiz"],RETRY_QUIZ:["quiz"],IMPROVE_BUILD:["practical"],FINAL_READY:["final"],FINAL_AWAITING_GRADE:["final"],RESUME_FINAL:["final"],RETRY_FINAL:["final"]};
export function validRecommendations(r){
 if(!exact(r,["observedAt","currentLevel","courseCompleted","items"])||!Number.isSafeInteger(r.observedAt)||r.observedAt<=0||!level(r.currentLevel)||typeof r.courseCompleted!=="boolean"||!Array.isArray(r.items)||r.items.length>5||r.courseCompleted&&r.items.length!==0)return false;
 return new Set(r.items.map(x=>x?.kind+":"+x?.projectId)).size===r.items.length&&r.items.every(x=>{
  if(!exact(x,["kind","reason","projectId","level","scorePercent","skill"])||x.level!==r.currentLevel||!Object.hasOwn(rules,x.reason)||!rules[x.reason].includes(x.kind))return false;
  if(x.kind==="final")return r.items.length===1&&x.projectId===null&&x.scorePercent===null&&x.skill===null;
  if(typeof x.projectId!=="string"||!/^[a-z0-9-]{1,128}$/.test(x.projectId)||Number(/^level-([2-6])-/.exec(x.projectId)?.[1]??1)!==x.level)return false;
  if(x.reason==="RETRY_QUIZ")return [0,20,40,60].includes(x.scorePercent)&&x.skill===null;
  if(x.reason==="IMPROVE_BUILD")return Number.isInteger(x.scorePercent)&&x.scorePercent>=0&&x.scorePercent<80&&x.scorePercent%5===0&&["assembly","components","functionality","explanation"].includes(x.skill);
  return x.scorePercent===null&&x.skill===null;
 });
}
export function recommendationHref(x){
 if(x.kind==="final")return "/practical/level-"+x.level+"/final-build";
 const id=encodeURIComponent(x.projectId);
 if(x.kind==="quiz")return "/quiz/"+id;
 if(x.kind==="practical")return "/projects/"+id;
 return "/practical/"+id+"?mode="+x.kind;
}
export function validAdminRecommendationsCommand(c){return exact(c,["action","accountId"])&&c.action==="student-recommendations"&&/^s1-[a-f0-9]{64}$/.test(c.accountId??"");}
export function validAdminRecommendationsResponse(c,r){return validAdminRecommendationsCommand(c)&&exact(r,["ok","status","accountId","recommendations"])&&r.ok===true&&r.status==="ADMIN_STUDENT_RECOMMENDATIONS"&&r.accountId===c.accountId&&validRecommendations(r.recommendations);}
export async function adminRecommendations(accountId,request=fetch,signal){const c={action:"student-recommendations",accountId};if(!validAdminRecommendationsCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminRecommendationsResponse(c,x)?x:{ok:false,status:"ANALYTICS_UNAVAILABLE"};}catch{return {ok:false,status:"ANALYTICS_UNAVAILABLE"};}}
