const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
export const BADGES=[
 ["first-quiz","quiz",1,"First Quiz","book"],["quiz-explorer","quiz",5,"Quiz Explorer","compass"],["quiz-master","quiz",20,"Quiz Master","brain"],
 ["first-build","practical",1,"First Build","wrench"],["skilled-builder","practical",5,"Skilled Builder","settings"],["robotics-engineer","practical",20,"Robotics Engineer","bot"],
 ["first-level","final",1,"First Level","medal"],["halfway-hero","final",3,"Halfway Hero","award"],["robotics-champion","final",6,"Robotics Champion","trophy"],
 ["xp-100","xp",100,"Rising Star","star"],["xp-500","xp",500,"Super Learner","star"],["xp-1000","xp",1000,"STEM Legend","star"]
].map(([id,kind,target,title,icon])=>({id,kind,target,title,icon}));
export function validBadges(r){
 if(!exact(r,["policy","observedAt","earned","total","badges"])||r.policy!=="verified-badges-v1"||!Number.isSafeInteger(r.observedAt)||r.observedAt<=0||r.total!==BADGES.length||!Array.isArray(r.badges)||r.badges.length!==BADGES.length)return false;
 const counts=new Map(),dates=new Map();
 for(let i=0;i<BADGES.length;i++){
  const b=r.badges[i],d=BADGES[i];
  if(!exact(b,["id","kind","target","progress","unlockedAt"])||b.id!==d.id||b.kind!==d.kind||b.target!==d.target||!Number.isSafeInteger(b.progress)||b.progress<0||b.progress>b.target)return false;
  if(b.progress===b.target?(!Number.isSafeInteger(b.unlockedAt)||b.unlockedAt<=0||b.unlockedAt>r.observedAt):b.unlockedAt!==null)return false;
  const last=counts.get(b.kind);if(last&&b.progress<last.progress||last&&last.progress<last.target&&b.progress!==last.progress)return false;
  const date=dates.get(b.kind);if(b.unlockedAt!==null&&date!==undefined&&b.unlockedAt<date)return false;
  if(b.unlockedAt!==null)dates.set(b.kind,b.unlockedAt);counts.set(b.kind,b);
 }
 return r.earned===r.badges.filter(b=>b.unlockedAt!==null).length;
}
export function validAdminBadgesCommand(c){return exact(c,["action","accountId"])&&c.action==="student-badges"&&/^s1-[a-f0-9]{64}$/.test(c.accountId??"");}
export function validAdminBadgesResponse(c,r){return validAdminBadgesCommand(c)&&exact(r,["ok","status","accountId","badges"])&&r.ok===true&&r.status==="ADMIN_STUDENT_BADGES"&&r.accountId===c.accountId&&validBadges(r.badges);}
export async function adminBadges(accountId,request=fetch,signal){const c={action:"student-badges",accountId};if(!validAdminBadgesCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminBadgesResponse(c,x)?x:{ok:false,status:"BADGES_UNAVAILABLE"};}catch{return {ok:false,status:"BADGES_UNAVAILABLE"};}}
