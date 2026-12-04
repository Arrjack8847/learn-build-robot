// Coalesce overlapping passive refreshes only; never cache data or authority.
export function createProgressRefreshGate(){
 let generation=0,active=null;
 return {
  begin(passive=false){if(passive&&active!==null)return null;active=++generation;return active;},
  isCurrent(id){return active===id&&generation===id;},
  finish(id){if(active===id)active=null;},
  invalidate(){generation++;active=null;}
 };
}
