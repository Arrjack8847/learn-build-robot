// PF14.3: bounded FIFO exclusively for secondary student display reads.
// Never enqueue authentication, mutations, payment, booking or check-in.
export function createSecondaryReadQueue({limit=2,maxPending=12,maxWaitMs=15000,schedule=setTimeout,cancel=clearTimeout}={}){
 if(!Number.isInteger(limit)||limit<1||!Number.isInteger(maxPending)||maxPending<0||!Number.isSafeInteger(maxWaitMs)||maxWaitMs<1)throw Error("INVALID_QUEUE_LIMIT");
 let active=0,critical=0;const pending=[];
 // Direct critical operations never wait for these slots. Pause only new secondary dispatches.
 function beginCritical(){critical++;let ended=false;return ()=>{if(ended)return;ended=true;critical--;pump();};}
 const refused=()=>({ok:false,status:"STUDENT_AUTH_REQUIRED"});
 const unavailable=()=>({ok:false,status:"AUTH_UNAVAILABLE"});
 const valid=job=>{try{return job.current();}catch{return false;}};
 function pump(){
  while(critical===0&&active<limit&&pending.length){
   const job=pending.shift();cancel(job.timer);
   if(!valid(job)){job.resolve(refused());continue;}
   active++;
   // Start synchronously with admission so a later critical operation cannot slip
   // between reservation and dispatch. Already active reads are never aborted.
   let result;try{result=valid(job)?job.load():refused();}catch{result=unavailable();}
   Promise.resolve(result).then(value=>job.resolve(valid(job)?value:refused()),()=>job.resolve(unavailable())).finally(()=>{active--;pump();});
  }
 }
 function read({current,load}){
  return new Promise(resolve=>{
   const job={current,load,resolve,timer:null};
   if(!valid(job)){resolve(refused());return;}
   // Remove stale queued jobs before admitting new work.
   for(let i=pending.length-1;i>=0;i--)if(!valid(pending[i])){const stale=pending.splice(i,1)[0];cancel(stale.timer);stale.resolve(refused());}
   if((critical>0||active>=limit)&&pending.length>=maxPending){resolve(unavailable());return;}
   pending.push(job);
   job.timer=schedule(()=>{const i=pending.indexOf(job);if(i<0)return;pending.splice(i,1);resolve(valid(job)?unavailable():refused());},maxWaitMs);
   pump();
  });
 }
 return {read,beginCritical};
}
