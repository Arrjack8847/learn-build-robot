import {randomUUID} from 'node:crypto';
// Server-owned admission tickets are single-use, version-bound and never serialized.
export function createAdmissionAuthority({store,authorize,clock=Date.now,maxMs=5000,maxAttempts=3}){
 if(typeof store?.read!=='function'||typeof store?.replaceAdmitted!=='function'||typeof authorize!=='function'||!Number.isSafeInteger(maxMs)||maxMs<1||maxMs>10000||!Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>5)throw Error('ADMISSION_CONFIGURATION_REQUIRED');
 const tickets=new WeakMap();
 async function admit({identity,operation}){
  if(typeof identity!=='string'||!identity||typeof operation!=='string'||!operation)throw Error('INVALID_ADMISSION');
  const start=clock(),snapshot=await store.read();
  if(await authorize({identity,operation,snapshot,now:clock()})!==true||clock()-start>=maxMs)throw Error('ADMISSION_DENIED');
  const ticket=Object.freeze({});tickets.set(ticket,{identity,operation,version:snapshot.version,deadline:start+maxMs});return {ticket,snapshot};
 }
 async function commit(ticket,{identity,operation,state}){
  const proof=tickets.get(ticket);tickets.delete(ticket);
  if(!proof||proof.identity!==identity||proof.operation!==operation||clock()>=proof.deadline)return {status:'denied'};
  const version=randomUUID();
  try{
   const result=await store.replaceAdmitted({expected:proof.version,state,version,identity,operation,deadline:proof.deadline});
   if(result?.status==='conflict')return {status:'conflict'};
   if(result?.status==='committed'&&result.version===version)return {status:'committed',version};
   return {status:'unconfirmed',version};
  }catch{return {status:'unconfirmed',version}}
 }
 async function execute({identity,operation,build}){
  const deadline=clock()+maxMs;
  for(let i=0;i<maxAttempts&&clock()<deadline;i++){
   const {ticket,snapshot}=await admit({identity,operation});
   const state=await build(snapshot.state,snapshot.version);
   if(clock()>=deadline){tickets.delete(ticket);return {status:'denied'}}
   const result=await commit(ticket,{identity,operation,state});
   if(result.status!=='conflict')return result;
  }
  return {status:'conflict'};
 }
 return Object.freeze({admit,commit,execute});
}
