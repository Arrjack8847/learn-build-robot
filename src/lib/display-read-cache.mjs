// Display-only academic summaries. Never persist or use cached data as authorization.
export const DISPLAY_TTL_MS=20000;
export function createDisplayReadCache({now=Date.now}={}){
 const entries=new Map();
 const refused=()=>({ok:false,status:"STUDENT_AUTH_REQUIRED"});
 function invalidate(){entries.clear();}
 async function read(key,{current,load,force=false}){
  if(!current())return refused();
  const old=entries.get(key),time=now();
  if(!force&&old?.current()){
   if(old.pending){
    const result=await old.pending;
    return current()&&entries.get(key)===old?structuredClone(result):refused();
   }
   if(old.value&&time>=old.at&&time-old.at<DISPLAY_TTL_MS)return structuredClone(old.value);
  }
  const entry={current,pending:null,value:null,at:0};
  entries.set(key,entry);
  entry.pending=Promise.resolve().then(load).then(result=>{
   if(!current()||entries.get(key)!==entry)return refused();
   if(result?.ok===true){entry.value=structuredClone(result);entry.at=now();}
   return result;
  }).catch(()=>({ok:false,status:"AUTH_UNAVAILABLE"}));
  const result=await entry.pending;
  if(entries.get(key)===entry){entry.pending=null;if(!entry.value)entries.delete(key);}
  if(!current()||entries.has(key)&&entries.get(key)!==entry)return refused();
  return structuredClone(result);
 }
 return {read,invalidate};
}
