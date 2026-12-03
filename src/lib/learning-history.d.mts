import type {CourseProgress} from "./student-auth-wix.mjs";
export type HistoryKind="learning"|"building"|"quiz";
export type HistoryFilter="all"|HistoryKind;
export type HistoryRow={key:string;kind:HistoryKind;projectId:string;status:"completed"|"passed"|"failed"|"reported-pass"|"reported-retry";at:number|null;score?:number;total?:number;verification?:"server-verified"|"client-reported"};
export function learningHistory(course:CourseProgress|undefined):HistoryRow[];
export function filterHistory(rows:HistoryRow[],kind:HistoryFilter):HistoryRow[];
