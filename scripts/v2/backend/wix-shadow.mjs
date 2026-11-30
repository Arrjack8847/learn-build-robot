// Offline preparation only; not a live Wix store or competing V2 authority.
import {createHash} from 'node:crypto';
import {captureAuthorityBackup} from './authority-backup.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const fail=code=>({ok:false,code});
function approved(plan,trustedPlanSha256){
 return plan&&Object.keys(plan).length===8&&plan.environment==='development-shadow'&&uuid(plan.siteId)&&token(plan.collection)&&token(plan.recordId)&&token(plan.schemaVersion)&&token(plan.approvalRef)&&digest(plan.sourceSha256)&&Number.isSafeInteger(plan.maxRecordBytes)&&plan.maxRecordBytes>=1024&&plan.maxRecordBytes<=2100000&&digest(trustedPlanSha256)&&hash(JSON.stringify(plan))===trustedPlanSha256;
}
export async function prepareWixV2Shadow({scope,store,quiesced,plan,trustedPlanSha256,clock=Date.now}){
 if(scope!=='isolated-local-test'||quiesced!==true)return fail('FORBIDDEN');
 if(!approved(plan,trustedPlanSha256))return fail('POLICY_PENDING');
 try{const backup=await captureAuthorityBackup({scope,store,quiesced,clock});if(!backup.ok)return backup;if(backup.sha256!==plan.sourceSha256)return fail('CONFLICT');
  const data={format:'bes-v2-shadow-v1',schemaVersion:plan.schemaVersion,sourceVersion:backup.sourceVersion,backupSha256:backup.sha256,backupJson:backup.bytes.toString('utf8'),planSha256:trustedPlanSha256};
  if(Buffer.byteLength(JSON.stringify(data))>plan.maxRecordBytes)return fail('RECORD_LIMIT');
  // The returned record contains private backup material. Keep server-only; no provider request is made.
  return {ok:true,record:{siteId:plan.siteId,collection:plan.collection,id:plan.recordId,data},recordSha256:hash(JSON.stringify(data))};
 }catch{return fail('UNAVAILABLE');}
}
export function verifyWixV2ShadowReadback({scope,plan,trustedPlanSha256,expectedRecordSha256,observed}){
 if(scope!=='isolated-local-test'||!approved(plan,trustedPlanSha256)||!digest(expectedRecordSha256))return fail('FORBIDDEN');
 try{const d=observed?.data;if(observed?.siteId!==plan.siteId||observed.collection!==plan.collection||observed.id!==plan.recordId||!d||Object.keys(d).length!==6||d.format!=='bes-v2-shadow-v1'||d.schemaVersion!==plan.schemaVersion||!token(d.sourceVersion)||d.backupSha256!==plan.sourceSha256||d.planSha256!==trustedPlanSha256||typeof d.backupJson!=='string'||hash(d.backupJson)!==plan.sourceSha256||Buffer.byteLength(JSON.stringify(d))>plan.maxRecordBytes||hash(JSON.stringify(d))!==expectedRecordSha256)return fail('RECONCILIATION_REQUIRED');
  const backup=JSON.parse(d.backupJson);if(backup?.format!=='bes-v2-authority-backup-v1'||backup.sourceVersion!==d.sourceVersion)return fail('INVALID_BACKUP');
  return {ok:true,sourceVersion:d.sourceVersion,backupSha256:d.backupSha256,recordSha256:expectedRecordSha256};
 }catch{return fail('RECONCILIATION_REQUIRED');}
}
// Do not provide compareAndSet until a separate physical V2 schema, exact-size,
// strong read and atomic commit-time guard implementation is independently verified.
