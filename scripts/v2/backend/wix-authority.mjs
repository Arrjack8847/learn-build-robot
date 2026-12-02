// Server-only V2 aggregate authority. No live activation without a verified atomic guard provider.
import {randomUUID} from 'node:crypto';
const arrays=['attempts','students','periods','payments','outbox','rates','sessions','refunds','audit','bookings','strikes','commands','waitlist','offers','attendance','grants'];
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function createWixAuthority({transport,collection,recordId,maxBytes=100000,scope}){
 if(scope!=='isolated-wix-preview'||!token(collection)||!token(recordId)||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>100000||typeof transport?.readStrong!=='function'||typeof transport?.atomicGuardedReplace!=='function')throw Error('WIX_AUTHORITY_CONFIGURATION_REQUIRED');
 function validate(state){
  if(!state||!arrays.every(k=>Array.isArray(state[k])))throw Error('INVALID_STATE');
  const unique=(rows,key)=>{const values=rows.map(r=>r[key]);if(values.some(x=>typeof x!=='string'||!x)||new Set(values).size!==values.length)throw Error('UNIQUE_CONSTRAINT')};
  for(const k of ['attempts','students','periods','payments','bookings','attendance','grants','offers','waitlist','refunds'])unique(state[k],'id');
  unique(state.students,'normalizedNickname');unique(state.payments,'providerRef');unique(state.payments,'attemptId');unique(state.sessions,'digest');unique(state.rates,'key');unique(state.outbox,'key');unique(state.strikes,'bookingId');
  const json=JSON.stringify(state);if(Buffer.byteLength(json)>maxBytes)throw Error('AUTHORITY_LIMIT');return json;
 }
 async function read(){
  const row=await transport.readStrong({collection,recordId});
  if(!row||row.schemaVersion!==1||!token(row.stateVersion)||typeof row.stateJson!=='string'||Buffer.byteLength(row.stateJson)>maxBytes)throw Error('CORRUPT_AUTHORITY');
  const state=JSON.parse(row.stateJson);validate(state);return {version:row.stateVersion,state};
 }
 async function compareAndSet(expected,state,version=randomUUID(),guard=()=>true){
  if(!token(expected)||!token(version)||expected===version||typeof guard!=='function')return {status:'conflict'};
  const stateJson=validate(state);
  try{
   const current=await read();
   if(current.version!==expected||guard(current.state)!==true)return {status:'conflict'};
   // The transport must evaluate the guard at the atomic commit boundary.
   // Plain Wix REST conditional updates cannot execute a JavaScript guard.
   // No fallback to a pre-request guard or unconditional write is permitted.
   const result=await transport.atomicGuardedReplace({collection,recordId,expected,guard,next:{schemaVersion:1,stateVersion:version,stateJson}});
   if(result?.status==='conflict')return {status:'conflict'};
   if(result?.status==='committed'&&result.version===version)return {status:'committed',version};
   return {status:'unconfirmed'};
  }catch{return {status:'unconfirmed'}}
 }
 return {read,compareAndSet,close(){}};
}
// Existing Wix store can support strong reads; writes remain disabled until
// Agent 3 supplies a verified atomic authorization mechanism.
export function createReadOnlyWixTransport(store){
 return {readStrong:({collection,recordId})=>store.get(collection,recordId),
 async atomicGuardedReplace(){return {status:'unconfirmed'}}};
}
