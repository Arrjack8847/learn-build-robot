// PF14.3: bounded FIFO exclusively for secondary student display reads.
// Never enqueue authentication, mutations, payment, booking or check-in.
export function createSecondaryReadQueue({limit=2,maxPending=12}={}){
 if(!Number.isInteger(limit)||limit<1||!Number.isInteger(maxPending)||maxPending<0)throw Error("INVALID_QUEUE_LIMIT");
 let active=0;const pending=[];
 const refused=()=>({ok:false,status:"STUDENT_AUTH_REQUIRED"});
 const unavailable=()=>({ok:false,status:"AUTH_UNAVAILABLE"});
 const valid=job=>{try{return job.current();}catch{return false;}};
 function pump(){
  while(active<limit&&pending.length){
   const job=pending.shift();
   if(!valid(job)){job.resolve(refused());continue;}
   active++;
   Promise.resolve().then(()=>valid(job)?job.load():refused()).then(result=>job.resolve(valid(job)?result:refused()),()=>job.resolve(unavailable())).finally(()=>{active--;pump();});
  }
 }
 function read({current,load}){
  return new Promise(resolve=>{
   const job={current,load,resolve};
   if(!valid(job)){resolve(refused());return;}
   // Remove stale queued jobs before admitting new work.
   for(let i=pending.length-1;i>=0;i--)if(!valid(pending[i]))pending.splice(i,1)[0].resolve(refused());
   if(active>=limit&&pending.length>=maxPending){resolve(unavailable());return;}
   pending.push(job);pump();
  });
 }
 return {read};
}
