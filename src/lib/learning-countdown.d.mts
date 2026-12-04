export function learningDeadline(reply:unknown,requestStarted:number,now:number):number|null;
export function remainingSeconds(deadline:number,now:number):number;

export function labWarningStage(deadline:number,now:number):"expired"|"urgent"|"warning"|"none";
