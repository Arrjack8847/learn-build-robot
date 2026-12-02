// Server-only, single-use admission tickets. No persistence or provider activation.
export function createAdmissionBoundary({store,clock=Date.now,maxDurationMs=5000,resolveAuthorization}){
 if(typeof store?.read!=='function'||typeof store?.compareAndSet!=='function'||typeof resolveAuthorization!=='function'||typeof clock!=='function'||!Number.isSafeInteger(maxDurationMs)||maxDurationMs<1||maxDurationMs>30000)throw Error('ADMISSION_CONFIGURATION_INVALID');
 const tickets=new WeakMap();
 const valid=x=>typeof x==='string'&&x.length>0&&x.length<=256;
 async function admit(request,operation){
  if(!valid(operation))throw Error('INVALID_OPERATION');
  const snapshot=await store.read(),now=clock();
  if(!valid(snapshot?.version)||!snapshot.state||!Number.isSafeInteger(now))throw Error('INVALID_AUTHORITY_SNAPSHOT');
  const principal=resolveAuthorization(request,snapshot.state,now,operation);
  if(!principal||!valid(principal.identity)||principal.allowed!==true||!Number.isSafeInteger(principal.expiresAt)||principal.expiresAt<=now)throw Error('FORBIDDEN');
  const ticket=Object.freeze({});
  tickets.set(ticket,{version:snapshot.version,operation,identity:principal.identity,deadline:now+maxDurationMs});
  return {ticket,snapshot:structuredClone(snapshot),identity:principal.identity};
 }
 async function commit(ticket,{operation,identity,state,nextVersion,guard}){
  const a=tickets.get(ticket);tickets.delete(ticket);
  if(!a||a.operation!==operation||a.identity!==identity||clock()>=a.deadline||typeof guard!=='function'||!valid(nextVersion)||nextVersion===a.version)return {status:'unconfirmed'};
  try{
   const result=await store.compareAndSet(a.version,state,nextVersion,current=>clock()<a.deadline&&guard(current)===true);
   return ['committed','conflict','unconfirmed'].includes(result?.status)?result:{status:'unconfirmed'};
  }catch{return {status:'unconfirmed'}}
 }
 return Object.freeze({admit,commit});
}
