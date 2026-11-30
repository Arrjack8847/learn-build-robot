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
 return {learning,authorizeCourse,privatePdf};
}
