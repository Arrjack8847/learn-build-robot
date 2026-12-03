const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const policy={quiz:10,practical:30,final:100},kinds=Object.keys(policy),count=n=>Number.isSafeInteger(n)&&n>=0;
export function validXP(x){
 if(!exact(x,["policy","observedAt","totalXP","achievementCount","breakdown","recent"])||x.policy!=="verified-achievements-v1"||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||!count(x.totalXP)||!count(x.achievementCount)||!Array.isArray(x.breakdown)||x.breakdown.length!==3||!Array.isArray(x.recent)||x.recent.length!==Math.min(10,x.achievementCount))return false;
 if(!x.breakdown.every((b,i)=>exact(b,["kind","count","xpPerAchievement","xp"])&&b.kind===kinds[i]&&count(b.count)&&b.xpPerAchievement===policy[b.kind]&&count(b.xp)&&b.xp===b.count*b.xpPerAchievement&&(b.kind!=="final"||b.count<=6)))return false;
 if(x.totalXP!==x.breakdown.reduce((n,b)=>n+b.xp,0)||x.achievementCount!==x.breakdown.reduce((n,b)=>n+b.count,0))return false;
 const keys=new Set();
 return x.recent.every((r,i)=>{
  if(!exact(r,["kind","projectId","level","at","xp"])||!Object.hasOwn(policy,r.kind)||r.xp!==policy[r.kind]||typeof r.projectId!=="string"||!/^[a-z0-9-]{1,128}$/.test(r.projectId)||!Number.isSafeInteger(r.at)||r.at<=0||r.at>x.observedAt||i>0&&r.at>x.recent[i-1].at)return false;
  if(r.kind==="final"?(!Number.isInteger(r.level)||r.level<1||r.level>6||r.level!==Number(/^level-([2-6])-/.exec(r.projectId)?.[1]??1)):r.level!==null)return false;
  const key=r.kind+":"+(r.kind==="final"?r.level:r.projectId);if(keys.has(key))return false;keys.add(key);
  return x.recent.filter(a=>a.kind===r.kind).length<=x.breakdown.find(b=>b.kind===r.kind).count;
 });
}
export function validAdminXPCommand(c){return exact(c,["action","accountId"])&&c.action==="student-xp"&&/^s1-[a-f0-9]{64}$/.test(c.accountId??"");}
export function validAdminXPResponse(c,r){return validAdminXPCommand(c)&&exact(r,["ok","status","accountId","xp"])&&r.ok===true&&r.status==="ADMIN_STUDENT_XP"&&r.accountId===c.accountId&&validXP(r.xp);}
export async function adminXP(accountId,request=fetch,signal){const c={action:"student-xp",accountId};if(!validAdminXPCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminXPResponse(c,x)?x:{ok:false,status:"XP_UNAVAILABLE"};}catch{return {ok:false,status:"XP_UNAVAILABLE"};}}
