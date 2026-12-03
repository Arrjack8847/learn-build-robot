const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
export function validCertificates(r){
 if(!exact(r,["policy","environment","observedAt","nickname","completedLevels","courseCompleted","certificates"])||r.policy!=="qa-completion-certificates-v1"||r.environment!=="fictional-qa"||!Number.isSafeInteger(r.observedAt)||r.observedAt<=0||r.observedAt>8640000000000000||typeof r.nickname!=="string"||!/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(r.nickname)||!Number.isInteger(r.completedLevels)||r.completedLevels<0||r.completedLevels>6||r.courseCompleted!==(r.completedLevels===6)||!Array.isArray(r.certificates)||r.certificates.length!==r.completedLevels+Number(r.courseCompleted))return false;
 let last=0;const references=new Set();
 return r.certificates.every((c,i)=>{
  const course=i===6;
  if(!exact(c,["reference","kind","level","completedAt"])||typeof c.reference!=="string"||!/^BSR-QA-[A-F0-9]{32}$/.test(c.reference)||references.has(c.reference)||c.kind!==(course?"course":"level")||c.level!==(course?null:i+1)||!Number.isSafeInteger(c.completedAt)||c.completedAt<=0||c.completedAt<last||c.completedAt>r.observedAt||course&&c.completedAt!==last)return false;
  references.add(c.reference);last=c.completedAt;return true;
 });
}
export function validAdminCertificatesCommand(c){return exact(c,["action","accountId"])&&c.action==="student-certificates"&&/^s1-[a-f0-9]{64}$/.test(c.accountId??"");}
export function validAdminCertificatesResponse(c,r){return validAdminCertificatesCommand(c)&&exact(r,["ok","status","accountId","certificates"])&&r.ok===true&&r.status==="ADMIN_STUDENT_CERTIFICATES"&&r.accountId===c.accountId&&validCertificates(r.certificates);}
export async function adminCertificates(accountId,request=fetch,signal){const c={action:"student-certificates",accountId};if(!validAdminCertificatesCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminCertificatesResponse(c,x)?x:{ok:false,status:"CERTIFICATES_UNAVAILABLE"};}catch{return {ok:false,status:"CERTIFICATES_UNAVAILABLE"};}}
