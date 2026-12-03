const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const count=n=>Number.isSafeInteger(n)&&n>=0,DAY=86400000,OFFSET=28800000,iso=n=>new Date(n*DAY).toISOString().slice(0,10);
const index=s=>{if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const n=Date.parse(s)/DAY;return Number.isSafeInteger(n)&&iso(n)===s?n:NaN;};
export function validStreak(r){
 if(!exact(r,["policy","timeZone","observedAt","today","currentStreak","longestStreak","totalActiveDays","activeToday","lastActiveDay","calendar"])||r.policy!=="verified-activity-days-v1"||r.timeZone!=="Asia/Kuala_Lumpur"||!Number.isSafeInteger(r.observedAt)||r.observedAt<=0||r.observedAt>8640000000000000-OFFSET||![r.currentStreak,r.longestStreak,r.totalActiveDays].every(count)||r.currentStreak>r.longestStreak||r.longestStreak>r.totalActiveDays||typeof r.activeToday!=="boolean"||!Array.isArray(r.calendar)||r.calendar.length!==30)return false;
 const today=Math.floor((r.observedAt+OFFSET)/DAY);if(r.today!==iso(today)||!r.calendar.every((x,i)=>exact(x,["day","active"])&&x.day===iso(today-29+i)&&typeof x.active==="boolean"))return false;
 const active=r.calendar.filter(x=>x.active),last=r.lastActiveDay===null?null:index(r.lastActiveDay);
 if(r.activeToday!==r.calendar[29].active||r.totalActiveDays<active.length||r.totalActiveDays===0!==(last===null)||last!==null&&(!Number.isSafeInteger(last)||last>today)||r.totalActiveDays>0&&r.longestStreak===0)return false;
 if(active.length?last!==index(active.at(-1).day):last!==null&&last>=today-29)return false;
 if(last===null||last<today-1)return r.currentStreak===0;
 let n=0;for(let i=last===today?29:28;i>=0&&r.calendar[i].active;i--)n++;
 return n>0&&(n===(last===today?30:29)?r.currentStreak>=n:r.currentStreak===n);
}
export function validAdminStreakCommand(c){return exact(c,["action","accountId"])&&c.action==="student-streak"&&/^s1-[a-f0-9]{64}$/.test(c.accountId??"");}
export function validAdminStreakResponse(c,r){return validAdminStreakCommand(c)&&exact(r,["ok","status","accountId","streak"])&&r.ok===true&&r.status==="ADMIN_STUDENT_STREAK"&&r.accountId===c.accountId&&validStreak(r.streak);}
export async function adminStreak(accountId,request=fetch,signal){const c={action:"student-streak",accountId};if(!validAdminStreakCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validAdminStreakResponse(c,x)?x:{ok:false,status:"STREAK_UNAVAILABLE"};}catch{return {ok:false,status:"STREAK_UNAVAILABLE"};}}
