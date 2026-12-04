// Only the adjacent interactive step; never guess or preload an activity/PDF.
export function nextAssemblyModule(projectId,current,next){
 return projectId==="marksmanship"&&Number.isInteger(current)&&Number.isInteger(next)&&next===current+1&&next>=3&&next<=14?String(next):null;
}
