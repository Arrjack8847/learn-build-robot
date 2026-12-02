// Server-owned prepared aggregate mutation bridge. Never expose to browser callers.
export function createAdmittedMutationBridge({storage}){
 for(const name of ['read','execute','reconcile'])if(typeof storage?.[name]!=='function')throw Error('WIX_STORAGE_REQUIRED:'+name);
 const read=()=>storage.read();
 async function commit({identity,operation,expectedVersion,state,receiptVersion,requestId,payloadDigest}){
  if(![identity,operation,expectedVersion].every(x=>typeof x==='string'&&x.length>0)||!state||typeof state!=='object')throw Error('INVALID_MUTATION');
  if(receiptVersion!==undefined&&(typeof receiptVersion!=='string'||!receiptVersion))throw Error('INVALID_RECEIPT_VERSION');
  if(typeof requestId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(requestId)||typeof payloadDigest!=='string'||!/^[a-f0-9]{64}$/.test(payloadDigest))throw Error('REQUEST_ID_REQUIRED');
  const proposed=structuredClone(state);
  const stale=new Error('STALE_PREPARED_MUTATION'),missing=new Error('INVALID_ADMITTED_VERSION');
  try{
   const result=await storage.execute({identity,operation,requestId,payloadDigest,build:(_current,admittedVersion,mutationVersion)=>{
    if(typeof admittedVersion!=='string'||!admittedVersion)throw missing;
    if(admittedVersion!==expectedVersion)throw stale;
    if(receiptVersion!==undefined&&mutationVersion!==receiptVersion)throw missing;
    return structuredClone(proposed);
   }});
   if(result?.status==='committed'&&receiptVersion!==undefined&&result.version!==receiptVersion)return {status:'unconfirmed',version:result.version};
   return ['committed','already-committed','conflict','denied','unconfirmed'].includes(result?.status)?result:{status:'unconfirmed'};
  }catch(error){
   if(error===stale)return {status:'conflict'};
   if(error===missing)return {status:'denied'};
   return {status:'unconfirmed'};
  }
 }
 async function reconcile(version){if(typeof version!=='string'||!version)throw Error('INVALID_VERSION');return storage.reconcile(version)}
 return Object.freeze({read,commit,reconcile});
}
