export type CourseDocumentSelector={id:string;label:string};
export type AssignedCourseView={kind:'activity'|'project'|'quiz'|'challenge'|'level'|'category';level:number;contentVersion:string;projectId?:string;mode?:'learning'|'building'|'quiz';activities:{activityId:string;mode:'learning'|'building'|'quiz'}[];documents:CourseDocumentSelector[]};
export type CourseSnapshot={serverNow:number;validUntil:number;receivedAtMonotonic:number};
export function projectAssignedCourse(input:{route:unknown;catalog:unknown;canEnterFinalBuild?:boolean;listDocuments?:(projectId:string)=>unknown}):AssignedCourseView|null;
export function courseSnapshotActive(snapshot:CourseSnapshot|null|undefined,monotonicNow:number):boolean;
export function openAuthorizedCourseDocument(input:{view:AssignedCourseView;documentId:string;signal:AbortSignal;isCurrent:()=>boolean;requestDocument:(id:string,signal:AbortSignal)=>Promise<string>;openWindow:()=>{navigate:(url:string)=>void;close:()=>void}|null}):Promise<boolean>;
