const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
export function validLevelRewards(r){
 if(!exact(r,["policy","observedAt","earnedCount","totalLevels","levelXP","xpPerLevel","courseCompleted","rewards"])||r.policy!=="verified-level-rewards-v1"||!Number.isSafeInteger(r.observedAt)||r.observedAt<=0||r.totalLevels!==6||r.xpPerLevel!==100||!Number.isInteger(r.earnedCount)||r.earnedCount<0||r.earnedCount>6||r.levelXP!==100*r.earnedCount||r.courseCompleted!==(r.earnedCount===6)||!Array.isArray(r.rewards)||r.rewards.length!==6)return false;
 let last=0;
 return r.rewards.every((x,i)=>{
  if(!exact(x,["level","rewardId","status","earnedAt","xp"])||x.level!==i+1||x.rewardId!=="robotics-level-"+x.level)return false;
  if(i>=r.earnedCount)return x.status==="locked"&&x.earnedAt===null&&x.xp===0;
  if(x.status!=="earned"||!Number.isSafeInteger(x.earnedAt)||x.earnedAt<=0||x.earnedAt<last||x.earnedAt>r.observedAt||x.xp!==100)return false;
  last=x.earnedAt;return true;
 });
}
export function validAdminLevelRewardsCommand(c){return exact(c,["action","accountId"])&&c.action==="student-level-rewards"&&/^s1-[a-f0-9]{64}$/.test(c.accountId??"");}
export function validAdminLevelRewardsResponse(c,r){return validAdminLevelRewardsCommand(c)&&exact(r,["ok","status","accountId","rewards"])&&r.ok===true&&r.status==="ADMIN_STUDENT_LEVEL_REWARDS"&&r.accountId===c.accountId&&validLevelRewards(r.rewards);}
export async function adminLevelRewards(accountId,request=fetch,signal){const c={action:"student-level-rewards",accountId};if(!validAdminLevelRewardsCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminLevelRewardsResponse(c,x)?x:{ok:false,status:"REWARDS_UNAVAILABLE"};}catch{return {ok:false,status:"REWARDS_UNAVAILABLE"};}}
