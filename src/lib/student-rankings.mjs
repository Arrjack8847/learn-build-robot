const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const aid=x=>typeof x==="string"&&/^s1-[a-f0-9]{64}$/.test(x),nick=x=>typeof x==="string"&&/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(x);
const flags=x=>typeof x.approved==="boolean"&&typeof x.optedIn==="boolean"&&(!x.optedIn||x.approved);
export function validRankingStatus(r){return exact(r,["ok","status","approved","optedIn"])&&r.ok===true&&r.status==="RANKING_STATUS"&&flags(r);}
export function validRankings(r){
 if(!exact(r,["ok","status","scope","observedAt","entries","ownNickname"])||r.ok!==true||r.status!=="STUDENT_RANKINGS"||r.scope!=="g3-fictional-qa-only-v1"||!Number.isSafeInteger(r.observedAt)||r.observedAt<=0||!nick(r.ownNickname)||!Array.isArray(r.entries)||r.entries.length<1||r.entries.length>20)return false;
 const seen=new Set();let prev=null,rank=0;
 for(let i=0;i<r.entries.length;i++){const x=r.entries[i];if(!exact(x,["nickname","xp","rank"])||!nick(x.nickname)||!Number.isSafeInteger(x.xp)||x.xp<0||seen.has(x.nickname.toLowerCase())||prev!==null&&x.xp>prev)return false;if(x.xp!==prev)rank=i+1;if(x.rank!==rank)return false;prev=x.xp;seen.add(x.nickname.toLowerCase());}
 return r.entries.some(x=>x.nickname===r.ownNickname);
}
export function validAdminRankingCommand(c){return aid(c?.accountId)&&(c.action==="ranking-approval"?exact(c,["action","accountId"]):c.action==="ranking-set-approval"&&exact(c,["action","accountId","approved"])&&typeof c.approved==="boolean");}
export function validAdminRankingResponse(c,r){return validAdminRankingCommand(c)&&exact(r,["ok","status","accountId","canManage","approved","optedIn"])&&r.ok===true&&r.status==="ADMIN_RANKING_APPROVAL"&&r.accountId===c.accountId&&typeof r.canManage==="boolean"&&flags(r)&&(c.action!=="ranking-set-approval"||r.canManage&&r.approved===c.approved);}
export async function adminRanking(c,request=fetch,signal){if(!validAdminRankingCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminRankingResponse(c,x)?x:{ok:false,status:x?.ok===false&&typeof x.status==="string"?x.status:"RANKING_UNAVAILABLE"};}catch{return {ok:false,status:"RANKING_UNAVAILABLE"};}}
