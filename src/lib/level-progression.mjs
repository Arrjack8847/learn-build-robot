// L1 server projection only: no inferred browser unlocks.
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const count=x=>Number.isSafeInteger(x)&&x>=0;
const pair=x=>exact(x,["completed","required"])&&count(x.completed)&&count(x.required)&&x.required>0&&x.completed<=x.required;
const revision=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
export function validLevelProgress(p){
 if(!exact(p,["policy","catalogRevision","quizRevision","currentLevel","courseworkLevel","courseCompleted","levels"])||p.policy!=="all-required-and-final-build-v1"||!revision(p.catalogRevision)||!revision(p.quizRevision)||typeof p.courseCompleted!=="boolean"||!Array.isArray(p.levels)||p.levels.length!==6)return false;
 let open=true,current=1,work=1,workOpen=true;
 for(let i=0;i<6;i++){
  const r=p.levels[i];
  if(!exact(r,["level","status","learning","building","quizzes","missingQuizBanks","courseworkPercent","courseworkComplete","finalVerified"])||r.level!==i+1||![r.learning,r.building,r.quizzes].every(pair)||!count(r.missingQuizBanks)||r.quizzes.required+r.missingQuizBanks!==r.learning.required||typeof r.finalVerified!=="boolean"||typeof r.courseworkComplete!=="boolean")return false;
  const c=r.learning.completed+r.building.completed+r.quizzes.completed,n=r.learning.required+r.building.required+r.quizzes.required;
  if(r.courseworkComplete!==(c===n)||r.courseworkPercent!==Math.round(c*100/n))return false;
  const expected=!open?"locked":c===n&&r.finalVerified?"completed":c===n?"awaiting-final":c?"in-progress":"unlocked";
  if(r.status!==expected)return false;
  if(open){current=r.level;if(expected!=="completed")open=false;}
  if(workOpen){work=r.level;if(!r.courseworkComplete)workOpen=false;}
 }
 return p.currentLevel===current&&p.courseworkLevel===work&&p.courseCompleted===p.levels.every(r=>r.status==="completed");
}
