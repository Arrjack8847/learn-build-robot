export function learningDeadline(reply:unknown,requestStarted:number,now:number):number|null;
export function remainingSeconds(deadline:number,now:number):number;

export function labWarningStage(deadline:number,now:number):"expired"|"urgent"|"warning"|"none";

export type LabClockAnchor={deadline:number;endsAt:number|null;observedAt:number|null};
export type LabClockReceipt={fresh:boolean;endsAt:number;observedAt:number};
export function mergeLabClock(previous:LabClockAnchor|null,candidate:number,receipt?:LabClockReceipt|null):LabClockAnchor|null;
