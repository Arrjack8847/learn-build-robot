// Server-only certificate preparation. No issuance route, store or live policy default.
// Caller must resolve identity + committed achievement and atomically persist the record
// in the shared authority before serving bytes. The only enabled scope is fictional QA.
import {createHash,createHmac} from 'node:crypto';
import {credentialPlan} from './v2-learning-rewards.mjs';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const stamp=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
const label=x=>typeof x==='string'&&/^[\x20-\x7e]{1,60}$/.test(x)&&x.trim()===x&&!!x;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const escape=s=>s.replace(/[\\()]/g,'\\$&');
const fail=code=>({ok:false,code});
function pdf(record){
 const line=(s,y,size)=>`BT /F1 ${Math.min(size,Math.floor(684/s.length))} Tf 1 0 0 1 54 ${y} Tm (${escape(s)}) Tj ET\n`;
 const stream='0.06 0.15 0.30 rg\n0 0 792 612 re f\n0.98 0.97 0.94 rg\n18 18 756 576 re f\n0.08 0.20 0.35 rg\n'+line('BE STEM READY | STEM MAKERS LAB',520,20)+line('Certificate of Achievement',441,36)+line('FICTIONAL QA SAMPLE - NOT AN ISSUED CREDENTIAL',395,13)+line('Awarded to',344,16)+line(record.nickname,292,30)+line(record.achievementLabel,230,20)+line('Date (UTC): '+new Date(record.issuedAt).toISOString().slice(0,10),136,14)+line('Credential: '+record.id,99,10)+line('Verification is disabled for live issuance.',66,12);
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`];
 let file='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(file));file+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;}
 const xref=Buffer.byteLength(file);file+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return Buffer.from(file,'ascii');
}
export function prepareCertificate({scope,policy,identity,achievement,existing=[],secret,now}){
 if(scope!=='isolated-local-test'||policy?.status!=='approved'||policy.fixtureOnly!==true)return fail('POLICY_PENDING');
 if(!token(identity?.studentId)||!label(identity.nickname)||achievement?.studentId!==identity.studentId||achievement.verified!==true||!label(achievement.label)||!stamp(now)||!Buffer.isBuffer(secret)||secret.length<32||!Array.isArray(existing))return fail('INVALID_INPUT');
 // Evaluate once: immutable award identity must match the actual verified achievement.
 const planned=credentialPlan({policy,achievement,existing:[]});if(!planned.ok||planned.credential?.kind!=='certificate')return fail('POLICY_PENDING');
 const c=planned.credential,id='cert-'+createHmac('sha256',secret).update(c.key).digest('hex');
 const matching=existing.filter(x=>x.key===c.key||x.id===id);
 if(matching.length){const record=matching[0];if(matching.length!==1||record.key!==c.key||record.studentId!==identity.studentId||record.id!==id||record.scope!==scope)return fail('CONFLICT');const bytes=pdf(record);return sha(bytes)===record.pdfSha256?{ok:true,duplicate:true,record,bytes}:fail('CONFLICT');}
 const record={...c,id,scope,nickname:identity.nickname,achievementLabel:achievement.label,issuedAt:now,templateVersion:'fixture-pdf-v1'};
 const bytes=pdf(record);record.pdfSha256=sha(bytes);return {ok:true,duplicate:false,record,bytes};
}
// Private download: owner and persisted record required; no public URL or raw identity.
export function certificateDownload({scope,principal,record}){
 if(scope!=='isolated-local-test'||record?.scope!==scope||principal?.role!=='student'||!token(principal.studentId)||!token(record.studentId)||principal.studentId!==record.studentId)return fail('FORBIDDEN');
 try{if(record.kind!=='certificate'||!token(record.awardKey)||!token(record.policyVersion)||!token(record.sourceId)||typeof record.key!=='string'||!/^cert-[a-f0-9]{64}$/.test(record.id)||record.templateVersion!=='fixture-pdf-v1'||!label(record.nickname)||!label(record.achievementLabel)||!stamp(record.issuedAt))return fail('UNAVAILABLE');const bytes=pdf(record);if(sha(bytes)!==record.pdfSha256)return fail('UNAVAILABLE');return {ok:true,bytes,headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="achievement-certificate.pdf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}};}catch{return fail('UNAVAILABLE');}
}
// Public-style fixture verification intentionally reveals no nickname, student ID, email,
// academic details or source references. Live verification remains disabled.
export function verifyCertificate({scope,id,record}){
 if(scope!=='isolated-local-test'||typeof id!=='string'||!/^cert-[a-f0-9]{64}$/.test(id)||record?.scope!==scope||record.id!==id)return {valid:false};
 const result=certificateDownload({scope,principal:{role:'student',studentId:record.studentId},record});return result.ok?{valid:true,fixture:true,credentialId:id}:{valid:false};
}
