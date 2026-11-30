// Master dispatcher composition only. No routes, independent store, auth or public fallback.
import {createLearningService} from './v2-learning-ledger.mjs';
import {createV2PrivatePdfHttp} from '../j5/pdf-http.mjs';
export function createV2LearningBindings({scope,centre,contracts,resolveCoursePath,lookupDocument,getStorage,clock=Date.now,draftCheckpointApproved=false}){
 if(scope!=='isolated-local-test'||typeof centre?.authority?.run!=='function'||contracts?.CONTRACT_VERSION!=='v2.1'||typeof resolveCoursePath!=='function'||typeof lookupDocument!=='function'||typeof getStorage!=='function')throw Error('REVIEWED_LOCAL_BINDINGS_REQUIRED');
 const learning=createLearningService({authority:centre.authority,boundary:contracts.learningBoundary,isCommand:contracts.isCommand,principalScope:contracts.principalScope,draftCheckpointApproved});
 const authorizeCourse=(request,path)=>learning.authorizeCourse(request,path,resolveCoursePath);
 // The centre authority resolves Request cookies/device itself on every access.
 // The existing transport also rechecks before and after every chunk.
 const privatePdf=createV2PrivatePdfHttp({lookupDocument,learning,resolveCourseResource:resolveCoursePath,resolveActor:request=>request,getStorage,now:clock});
 return {learning,authorizeCourse,privatePdf,readAcademic:createAcademicReadBinding({learning,authorizeCourse})};
}

// Called only AFTER the existing master dispatcher has checked origin and
// student admission. No HTTP response, identity override or additional authority.
// The result is the same fenced service envelope, including version/serverNow.
export function createAcademicReadBinding({learning,authorizeCourse}){
 if(!["history","resume","quizReview"].every(k=>typeof learning?.[k]==="function")||typeof authorizeCourse!=="function")throw Error("REVIEWED_ACADEMIC_READS_REQUIRED");
 const fail=code=>({ok:false,code});
 return async (request,operation)=>{
  if(request?.method!=="GET")return fail("INVALID_INPUT");
  try{
   const url=new URL(request.url),params=url.searchParams;
   if(url.hash||url.pathname!=="/api/v2/"+operation)return fail("INVALID_INPUT");
   const empty=()=>url.search==="";
   const one=key=>[...params.keys()].length===1&&params.getAll(key).length===1;
   if(operation==="learning/history"&&empty())return await learning.history(request);
   if(operation==="learning/resume"){
    if(empty())return await learning.resume(request);
    if(one("level")&&/^[1-6]$/.test(params.get("level")))return await learning.resume(request,Number(params.get("level")));
   }
   if(operation==="learning/quiz-review"&&one("attemptId")&&/^[A-Za-z0-9_-]{1,128}$/.test(params.get("attemptId")))return await learning.quizReview(request,params.get("attemptId"));
   if(operation==="learning/course-access"&&one("path")){
    const path=params.get("path");
    if(path&&path.length<=512&&path.startsWith("/")&&!path.startsWith("//"))return await authorizeCourse(request,path);
   }
   return fail("INVALID_INPUT");
  }catch{return fail("UNAVAILABLE");}
 };
}
