// V2 master binding for direct Wix reference links only. No PDF byte storage or transport.
import {createLearningService} from './v2-learning-ledger.mjs';
import {createWixLinkReader} from './v2-wix-document-policy.mjs';
import {lookupWixDocument} from './v2-wix-document-catalog.mjs';
export function createV2LearningBindings({scope,centre,contracts,resolveCoursePath,lookupDocument=lookupWixDocument,clock=Date.now,draftCheckpointApproved=false}){
 if(scope!=='isolated-local-test'||typeof centre?.authority?.run!=='function'||contracts?.CONTRACT_VERSION!=='v2.1'||typeof resolveCoursePath!=='function'||typeof lookupDocument!=='function')throw Error('REVIEWED_LOCAL_BINDINGS_REQUIRED');
 const learning=createLearningService({authority:centre.authority,boundary:contracts.learningBoundary,isCommand:contracts.isCommand,principalScope:contracts.principalScope,draftCheckpointApproved});
 const authorizeCourse=(request,path)=>learning.authorizeCourse(request,path,resolveCoursePath);
 const wixLink=createWixLinkReader({scope,lookupDocument,learning,resolveCourseResource:resolveCoursePath,clock});
 return {learning,authorizeCourse,wixLink};
}
