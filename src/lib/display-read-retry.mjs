// PF15: at most one retry for explicitly verified read-only actions.
// Share the original request deadline; never retry auth denials, throttling,
// malformed receipts, aborted requests, or writes.
export const RETRYABLE_DISPLAY_ACTIONS=Object.freeze(["nickname-streak","nickname-challenges","nickname-level-rewards"]);
export async function retryDisplayRead({send,current,signal,delay=ms=>new Promise(r=>setTimeout(r,ms))}){
 const allowed=()=>!signal.aborted&&current();
 const abort=()=>new DOMException("Read no longer current","AbortError");
 if(!allowed())throw abort();
 let response;
 try{response=await send(signal);}
 catch(error){
  if(!(error instanceof TypeError)||!allowed())throw error;
  await delay(250);
  if(!allowed())throw abort();
  return send(signal);
 }
 if(![502,503,504].includes(response.status)||response.headers?.get?.("Retry-After")||!allowed())return response;
 await delay(250);
 if(!allowed())throw abort();
 // Release an unused response body before repeating the read.
 try{await response.body?.cancel();}catch{}
 if(!allowed())throw abort();
 return send(signal);
}

// The external cancellation signal and local deadline both remain effective.
export function boundedReadSignal(signal,timeoutMs=30000){
 const deadline=AbortSignal.timeout(timeoutMs);
 return signal?AbortSignal.any([signal,deadline]):deadline;
}
