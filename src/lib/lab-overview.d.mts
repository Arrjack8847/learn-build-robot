import type {LevelProgress} from "./level-progression.mjs";
export type LabResume={projectId:string;mode:"learning"|"building";level:number;position:number|null};
export type LabOverview={ok:true;status:"LAB_OVERVIEW";observedAt:number;endsAt:number;progression:LevelProgress;resume:LabResume|null};
export function validLabOverview(x:unknown):x is LabOverview;
export function labResumeHref(r:LabResume):string;
