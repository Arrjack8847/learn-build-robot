// Local, disposable Node integration authority. Never a Wix/production adapter.
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {openSync,closeSync,lstatSync} from 'node:fs';
import {isAbsolute,dirname} from 'node:path';
const arrays=['attempts','students','periods','payments','outbox','rates','sessions','refunds','audit','bookings','strikes','commands','waitlist','offers','attendance','grants'];
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export const emptyAuthority=()=>Object.fromEntries(arrays.map(k=>[k,[]]));
export function openDevAuthority({file,scope,maxBytes=200000}){
 if(scope!=='isolated-local-test'||!isAbsolute(file)||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>2000000)throw Error('LOCAL_SCOPE_REQUIRED');
 const dir=lstatSync(dirname(file));if(!dir.isDirectory()||dir.isSymbolicLink()||(dir.mode&0o077)!==0)throw Error('PRIVATE_DIRECTORY_REQUIRED');
 try{const fd=openSync(file,'wx',0o600);closeSync(fd)}catch(e){if(e.code!=='EEXIST')throw e}
 const st=lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0)throw Error('PRIVATE_FILE_REQUIRED');
 const db=new DatabaseSync(file);
 db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS authority (id INTEGER PRIMARY KEY CHECK(id=1), version TEXT NOT NULL, state TEXT NOT NULL)');
 const select=db.prepare('SELECT version,state FROM authority WHERE id=1');
 const update=db.prepare('UPDATE authority SET version=?,state=? WHERE id=1 AND version=?');
 db.prepare('INSERT OR IGNORE INTO authority VALUES(1,?,?)').run(randomUUID(),JSON.stringify(emptyAuthority()));
 function validate(state){
  if(!state||!arrays.every(k=>Array.isArray(state[k])))throw Error('INVALID_STATE');
  const unique=(rows,key)=>{const values=rows.map(r=>r[key]);if(values.some(x=>typeof x!=='string'||!x)||new Set(values).size!==values.length)throw Error('UNIQUE_CONSTRAINT')};
  for(const k of ['attempts','students','periods','payments','bookings','attendance','grants','offers','waitlist','refunds'])unique(state[k],'id');
  unique(state.students,'normalizedNickname');unique(state.payments,'providerRef');unique(state.payments,'attemptId');unique(state.sessions,'digest');unique(state.rates,'key');unique(state.outbox,'key');unique(state.strikes,'bookingId');
  const json=JSON.stringify(state);if(Buffer.byteLength(json)>maxBytes)throw Error('AUTHORITY_LIMIT');return json;
 }
 return {async read(){const row=select.get();if(!row||!token(row.version))throw Error('CORRUPT_AUTHORITY');const state=JSON.parse(row.state);validate(state);return {version:row.version,state}},
 async compareAndSet(expected,state,version=randomUUID(),guard=()=>true){
  if(!token(expected)||!token(version)||version===expected||typeof guard!=='function')return {status:'conflict'};const json=validate(state);let locked=false;
  try{db.exec('BEGIN IMMEDIATE');locked=true;const current=select.get();if(current?.version!==expected||guard(JSON.parse(current.state))!==true){db.exec('ROLLBACK');locked=false;return {status:'conflict'}}
   const result=update.run(version,json,expected);if(result.changes!==1){db.exec('ROLLBACK');locked=false;return {status:'conflict'}}db.exec('COMMIT');locked=false;return {status:'committed',version};
  }catch{if(locked)try{db.exec('ROLLBACK')}catch{}return {status:'unconfirmed'}}
 },
 close(){db.close()}};
}
