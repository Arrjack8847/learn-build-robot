import type {CourseProgress} from "./student-auth-wix.mjs";
import type {LevelProgress} from "./level-progression.mjs";
export function labResumeTarget(course:CourseProgress|undefined,progression:LevelProgress):{projectId:string;mode:"learning"|"building";level:number;position:number|null;href:string}|null;
