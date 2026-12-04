// Speculative code only, at most one import in flight. Pending intent is
// cancelled on navigation, loss of eligibility or pointer/focus departure.
export function createSectionPrefetch({loaders,eligible,delay=180,schedule=setTimeout,cancel=clearTimeout}){
 let timer=null,target=null,busy=false,disposed=false;
 const completed=new Set();
 function clear(){if(timer!==null)cancel(timer);timer=null;target=null;}
 function enter(key){
  if(disposed||!eligible()||busy||completed.has(key)||!Object.hasOwn(loaders,key)||typeof loaders[key]!=="function")return;
  if(target===key)return;
  clear();target=key;
  timer=schedule(()=>{
   timer=null;target=null;
   if(disposed||!eligible()||busy||completed.has(key))return;
   busy=true;
   Promise.resolve().then(()=>loaders[key]()).then(()=>completed.add(key)).catch(()=>{}).finally(()=>{busy=false;});
  },delay);
 }
 function leave(key){if(target===key)clear();}
 return {enter,leave,clear,dispose(){disposed=true;clear();}};
}
