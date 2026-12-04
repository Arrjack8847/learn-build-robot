// Display-only academic summaries. Never persist or use cached data as authorization.
export const DISPLAY_TTL_MS=20000;
export const PASSIVE_REFRESH_WINDOW_MS=2000;
// Ordinary activity saves never grant XP or badges. Unknown events and
// assessment outcomes conservatively invalidate all academic summaries.
export function affectedDisplayActions(event){
 const kind=event?.detail?.kind;
 return kind==="visit"||kind==="finish"?["nickname-performance","nickname-recommendations"]:null;
}
export function createDisplayReadCache({now=Date.now}={}){
 const entries=new Map();let generation=0;
 const refused=()=>({ok:false,status:"STUDENT_AUTH_REQUIRED"});
 function invalidate(){generation++;entries.clear();}
 function invalidateActions(actions){
  if(!actions){invalidate();return;}
  for(const [key,entry] of entries){
   if(key.split("|",1)[0]==="nickname-academic-summary"||actions.includes(key.split("|",1)[0])){entry.superseded=true;entries.delete(key);}
  }
 }
 // Focus/reconnect bursts may reuse a recently completed display read or one
 // already in flight. Hard session/academic invalidation still supersedes it.
 function expirePassive(){
  const time=now();
  for(const [key,entry] of entries){
   if(entry.current()&&(entry.pending||(entry.value&&time>=entry.at&&time-entry.at<PASSIVE_REFRESH_WINDOW_MS)))continue;
   entry.superseded=true;entries.delete(key);
  }
 }
 async function read(key,{current,load,force=false}){
  if(!current())return refused();
  const started=generation,old=entries.get(key),time=now();
  if(!force&&old?.current()){
   if(old.pending){
    const result=await old.pending;
    return current()&&generation===started&&!old.superseded?structuredClone(result):refused();
   }
   if(old.value&&time>=old.at&&time-old.at<DISPLAY_TTL_MS)return structuredClone(old.value);
  }
  if(old)old.superseded=true;
  const entry={current,pending:null,value:null,at:0,superseded:false};
  entries.set(key,entry);
  entry.pending=Promise.resolve().then(load).then(result=>{
   if(!current()||entries.get(key)!==entry)return refused();
   if(result?.ok===true){entry.value=structuredClone(result);entry.at=now();}
   return result;
  }).catch(()=>({ok:false,status:"AUTH_UNAVAILABLE"}));
  const result=await entry.pending;
  if(entries.get(key)===entry){entry.pending=null;if(!entry.value)entries.delete(key);}
  if(!current()||generation!==started||entry.superseded)return refused();
  return structuredClone(result);
 }
 return {read,invalidate,invalidateActions,expirePassive};
}

// PF13: coalesce overlapping display reads only. No completed response cache.
// Only a verified achievement changes streaks/challenges. Finishing coursework
// can also change level recognition when final evidence already exists.
export function affectedFlightActions(event){
 const kind=event?.detail?.kind;
 return kind==="visit"?[]:kind==="finish"?["nickname-level-rewards"]:null;
}
export function createDisplaySingleFlight(){
 const entries=new Map();let generation=0;
 const refused=()=>({ok:false,status:"STUDENT_AUTH_REQUIRED"});
 function invalidate(){generation++;entries.clear();}
 function invalidateActions(actions){
  if(!actions){invalidate();return;}
  for(const [key,entry] of entries)if(actions.includes(key.split("|",1)[0])){entry.superseded=true;entries.delete(key);}
 }
 async function read(key,{current,load,signal}){
  const consumer=()=>!signal?.aborted&&current();
  if(!consumer())return refused();
  const started=generation;
  let entry=entries.get(key);
  if(!entry?.current()){
   if(entry)entry.superseded=true;
   const consumers=new Set([consumer]);
   entry={current:()=>[...consumers].some(check=>check()),consumers,pending:null,superseded:false};
   const owned=entry;
   entries.set(key,owned);
   owned.pending=Promise.resolve().then(()=>{
    const stillCurrent=()=>owned.current()&&!owned.superseded&&generation===started;
    if(!stillCurrent())return refused();
    return load(stillCurrent);
   }).catch(()=>({ok:false,status:"AUTH_UNAVAILABLE"})).finally(()=>{
    if(entries.get(key)===owned)entries.delete(key);
   });
  }else entry.consumers.add(consumer);
  const result=await entry.pending;
  return consumer()&&!entry.superseded&&generation===started?structuredClone(result):refused();
 }
 return {read,invalidate,invalidateActions};
}
