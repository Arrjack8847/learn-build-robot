// Shared same-tab journal format. Legacy admin/command and new operations must block each other.
import {adminJournalKey} from './admin-scope.mjs';
const operations=new Set(['admin/command','admin/workflow','admin/refund/approve','admin/refund/reconcile']);
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function createOperationalAdminJournal(storage,mode='verified'){
 const key=adminJournalKey(mode);let fault=false;
 const blocked=()=>({state:'blocked'});
 function state(){
  if(fault)return blocked();
  try{const raw=storage.getItem(key);if(raw===null)return {state:'clear'};
   const v=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==2||!operations.has(v.operation)||!token(v.requestId))return blocked();
   return {state:'pending',operation:v.operation,requestId:v.requestId};
  }catch{return blocked();}
 }
 function begin(operation,requestId){
  if(!operations.has(operation)||!token(requestId)||state().state!=='clear')return false;
  try{storage.setItem(key,JSON.stringify({operation,requestId}));const saved=state();if(saved.state==='pending'&&saved.operation===operation&&saved.requestId===requestId)return true;}catch{}
  fault=true;return false;
 }
 function finish(operation,requestId){
  const saved=state();if(saved.state!=='pending'||saved.operation!==operation||saved.requestId!==requestId)return false;
  try{storage.removeItem(key);if(state().state==='clear')return true;}catch{}
  fault=true;return false;
 }
 return {state,begin,finish};
}
