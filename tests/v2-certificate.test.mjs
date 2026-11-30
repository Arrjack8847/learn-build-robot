import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {openDevAuthority} from '../scripts/v2/backend/dev-authority.mjs';
import {prepareCertificate,certificateDownload,verifyCertificate} from '../scripts/j12345/v2-certificate.mjs';
const args={scope:'isolated-local-test',policy:{status:'approved',fixtureOnly:true,version:'fixture-policy',credential:()=>({kind:'certificate',awardKey:'level',eligibilityScope:'level-one'})},identity:{studentId:'student-a',nickname:'Robot (QA)'},achievement:{id:'event-a',studentId:'student-a',verified:true,label:'Level 1 completed'},secret:Buffer.alloc(32,7),now:1796000000000};
const digest=b=>createHash('sha256').update(b).digest('hex');
test('certificate preparation closed outside approved fictional scope and rejects foreign or unverified evidence',()=>{for(const patch of [{scope:'production'},{policy:{...args.policy,fixtureOnly:false}},{policy:{...args.policy,status:'pending'}},{achievement:{...args.achievement,studentId:'student-b'}},{achievement:{...args.achievement,verified:false}},{secret:Buffer.alloc(10)}])assert.equal(prepareCertificate({...args,...patch}).ok,false);});
test('actual downloadable PDF has stable bytes, opaque credential identity and private owner-only download',()=>{const a=prepareCertificate(args);assert.equal(a.ok,true);assert.match(a.record.id,/^cert-[a-f0-9]{64}$/);assert.equal(digest(a.bytes),a.record.pdfSha256);assert.equal(a.bytes.subarray(0,5).toString(),'%PDF-');assert.equal(prepareCertificate({...args,identity:{...args.identity,studentId:'student-b'},achievement:{...args.achievement,studentId:'student-b'}}).record.id===a.record.id,false);const principal={role:'student',studentId:'student-a'};const d=certificateDownload({scope:args.scope,principal,record:a.record});assert.deepEqual(d.bytes,a.bytes);assert.match(d.headers['Content-Disposition'],/attachment/);assert.equal(certificateDownload({scope:args.scope,principal:{...principal,studentId:'student-b'},record:a.record}).ok,false);assert.equal(certificateDownload({scope:args.scope,principal,record:{...a.record,nickname:'Tampered'}}).ok,false);assert.deepEqual(verifyCertificate({scope:args.scope,id:a.record.id,record:a.record}),{valid:true,fixture:true,credentialId:a.record.id});assert.equal(verifyCertificate({scope:'production',id:a.record.id,record:a.record}).valid,false);if(process.env.STEM_CERTIFICATE_FIXTURE)writeFileSync(process.env.STEM_CERTIFICATE_FIXTURE,d.bytes);});
test('same shared SQLite aggregate persists certificate identity and immutable historical rendering; stale issuance CAS rejected',async t=>{const dir=mkdtempSync(join(tmpdir(),'stem-cert-')),file=join(dir,'db.sqlite');const open=()=>openDevAuthority({file,scope:args.scope});let a=open(),b=open();t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true});});const one=await a.read(),two=await b.read(),first=prepareCertificate(args);one.state.fixtureCertificates=[first.record];two.state.fixtureCertificates=[first.record];assert.equal((await a.compareAndSet(one.version,one.state)).status,'committed');assert.equal((await b.compareAndSet(two.version,two.state)).status,'conflict');a.close();a=open();const existing=(await a.read()).state.fixtureCertificates;const replay=prepareCertificate({...args,identity:{...args.identity,nickname:'Renamed'},now:args.now+86400000,existing});assert.equal(replay.duplicate,true);assert.deepEqual(replay.record,first.record);assert.deepEqual(replay.bytes,first.bytes);assert.equal(existing.length,1);});

test('malformed persisted certificate identity and credential classification fail closed',()=>{
 const a=prepareCertificate(args),principal={role:'student',studentId:args.identity.studentId};
 assert.equal(a.ok,true);
 assert.equal(certificateDownload({scope:args.scope,principal:{role:'student'},record:{...a.record,studentId:undefined}}).ok,false);
 assert.equal(certificateDownload({scope:args.scope,principal,record:{...a.record,kind:'badge'}}).ok,false);
 assert.equal(certificateDownload({scope:args.scope,principal,record:{...a.record,policyVersion:undefined}}).ok,false);
 assert.equal(verifyCertificate({scope:args.scope,id:a.record.id,record:{...a.record,studentId:undefined}}).valid,false);
});
