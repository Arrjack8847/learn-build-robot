// Convert a verified Wix time window to a conservative monotonic browser deadline.
// No wall-clock time or locally persisted value may extend a session.
export function learningDeadline(reply,requestStarted,now){
 if(!reply?.ok||reply.status!=="LEARNING_RUNNING"||!Number.isSafeInteger(reply.endsAt)||!Number.isSafeInteger(reply.observedAt)||!Number.isFinite(requestStarted)||!Number.isFinite(now)||requestStarted>now)return null;
 const duration=reply.endsAt-reply.observedAt;
 if(duration<=0||duration>7200000)return null;
 const deadline=requestStarted+duration;
 return deadline>now?deadline:null;
}
export function remainingSeconds(deadline,now){return Math.max(0,Math.ceil((deadline-now)/1000));}

// Warning boundaries are local display only. Wix still decides all access and saves.
export function labWarningStage(deadline,now){
 if(!Number.isFinite(deadline)||!Number.isFinite(now)||deadline<=now)return "expired";
 const ms=deadline-now;return ms<=60000?"urgent":ms<=300000?"warning":"none";
}

// LS10.3: preserve the conservative monotonic deadline across route mounts.
// A later deadline requires a NEWER, fresh Wix observation with a later end.
// Cached receipts and route latency differences can never extend the clock.
export function mergeLabClock(previous,candidate,receipt=null){
 if(!Number.isFinite(candidate))return previous;
 const fresh=receipt?.fresh===true&&Number.isSafeInteger(receipt.observedAt)&&Number.isSafeInteger(receipt.endsAt)&&receipt.observedAt>0&&receipt.endsAt>receipt.observedAt;
 if(!previous)return {deadline:candidate,endsAt:fresh?receipt.endsAt:null,observedAt:fresh?receipt.observedAt:null};
 const newer=fresh&&(previous.observedAt===null||receipt.observedAt>previous.observedAt);
 const extended=newer&&previous.endsAt!==null&&receipt.endsAt>previous.endsAt;
 return {deadline:extended?candidate:Math.min(previous.deadline,candidate),endsAt:newer?receipt.endsAt:previous.endsAt,observedAt:newer?receipt.observedAt:previous.observedAt};
}
