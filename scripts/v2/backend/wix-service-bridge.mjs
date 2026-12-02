// Bridge for server-owned, already prepared aggregate mutations.
// Never expose this interface to browser callers.
export function createAdmittedMutationBridge({storage}){
 for(const name of ['read','execute','reconcile'])if(typeof storage?.[name]!=='function')throw Error('WIX_STORAGE_REQUIRED:'+name);
 const read=()=>storage.read();
 async function commit({identity,operation,expectedVersion,state}){
  if(![identity,operation,expectedVersion].every(x=>typeof x==='string'&&x.length>0)||!state||typeof state!=='object')throw Error('INVALID_MUTATION');
  const proposed=structuredClone(state);
  // Agent 2 currently passes state alone to build. Until it supplies the
  // admitted snapshot version, a prepared mutation cannot safely be applied.
  return {status:'unconfirmed',reason:'VERSION_BOUND_BUILD_REQUIRED'};
 }
 async function reconcile(version){if(typeof version!=='string'||!version)throw Error('INVALID_VERSION');return storage.reconcile(version)}
 return Object.freeze({read,commit,reconcile});
}
