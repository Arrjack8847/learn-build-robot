// Offline, private fixture backup/restore only. No Wix cutover or scheduler.
import {createHash,randomUUID} from 'node:crypto';
import {emptyAuthority} from './dev-authority.mjs';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const hash=x=>createHash('sha256').update(x).digest('hex');
const fail=code=>({ok:false,code});
const maxBytes=2100000;
const baseKeys=Object.keys(emptyAuthority());
const valid=s=>s&&typeof s==='object'&&!Array.isArray(s)&&baseKeys.every(k=>Array.isArray(s[k]));
const settled=s=>Array.isArray(s.providerEffects??[])&&(s.providerEffects??[]).every(x=>x.state==='accepted'&&token(x.operationId)&&token(x.receipt?.providerRef));
const epoch=x=>Date.parse(typeof x==='string'?x:x?.$date);
const expired=(x,now)=>Number.isFinite(epoch(x.expiresAt))&&epoch(x.expiresAt)<=now;
const inactive=(s,now)=>Number.isSafeInteger(now)&&now>0&&s.sessions.every(x=>x.revoked===true)&&s.grants.every(x=>['expired','revoked'].includes(x.state))&&Array.isArray(s.parentEmailSessions??[])&&(s.parentEmailSessions??[]).every(x=>Number.isFinite(epoch(x.revokedAt))||expired(x,now))&&Array.isArray(s.parentOtpChallenges??[])&&(s.parentOtpChallenges??[]).every(x=>expired(x,now)||(x.codeDigest===''&&Number.isFinite(epoch(x.consumedAt))))&&Array.isArray(s.paymentInbox??[])&&(s.paymentInbox??[]).every(x=>x.state==='processed'&&token(x.paymentId)&&s.payments.some(p=>p.id===x.paymentId));
const empty=s=>valid(s)&&Object.keys(s).every(k=>Array.isArray(s[k])&&s[k].length===0);
export async function captureAuthorityBackup({scope,store,quiesced,clock=Date.now}){
 if(scope!=='isolated-local-test'||quiesced!==true)return fail('FORBIDDEN');
 try{const snap=await store.read();if(!token(snap.version)||!valid(snap.state)||!settled(snap.state)||!inactive(snap.state,clock()))return fail('RECONCILIATION_REQUIRED');
  const bytes=Buffer.from(JSON.stringify({format:'bes-v2-authority-backup-v1',sourceVersion:snap.version,state:snap.state}));
  if(bytes.length>maxBytes||(await store.read()).version!==snap.version)return fail('CONFLICT');
  // Sensitive bytes are server-only. The caller must write to an approved private backup location.
  return {ok:true,bytes,sha256:hash(bytes),sourceVersion:snap.version};
 }catch{return fail('UNAVAILABLE')}
}
export async function restoreAuthorityBackup({scope,store,quiesced,bytes,trustedSha256,clock=Date.now}){
 if(scope!=='isolated-local-test'||quiesced!==true)return fail('FORBIDDEN');
 if(!Buffer.isBuffer(bytes)||bytes.length>maxBytes||typeof trustedSha256!=='string'||!/^[a-f0-9]{64}$/.test(trustedSha256)||hash(bytes)!==trustedSha256)return fail('INVALID_BACKUP');
 try{const decoded=JSON.parse(bytes.toString('utf8'));
  if(decoded?.format!=='bes-v2-authority-backup-v1'||!token(decoded.sourceVersion)||!valid(decoded.state)||!settled(decoded.state)||!inactive(decoded.state,clock()))return fail('INVALID_BACKUP');
  const target=await store.read();if(!empty(target.state))return fail('CONFLICT');
  // A new aggregate version prevents reuse of old optimistic concurrency tokens.
  const version=randomUUID(),saved=await store.compareAndSet(target.version,decoded.state,version,empty);
  return saved.status==='committed'?{ok:true,version,sourceVersion:decoded.sourceVersion}:fail(saved.status==='conflict'?'CONFLICT':'RECONCILIATION_REQUIRED');
 }catch{return fail('INVALID_BACKUP')}
}
