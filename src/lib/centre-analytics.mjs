const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const nonneg=n=>Number.isSafeInteger(n)&&n>=0;
const historical=["records","attended","noShow","excused","cancelled","unresolved","learningStarted"],future=["sessions","seats","booked","held","reserved","staffed","kitAllocations","computerAllocations","workstationAllocations"];
const rate=(n,d)=>d?Math.round(n/d*1000)/10:null;
const counts=(x,k)=>exact(x,k)&&k.every(v=>nonneg(x[v]));
const dayAt=t=>new Date(t+28800000).toISOString().slice(0,10);
export function validCentreAnalyticsCommand(c){return exact(c,["action","days"])&&c.action==="centre-analytics"&&[7,30].includes(c.days);}
export function validCentreAnalyticsResponse(c,r){
 const x=r?.analytics;
 if(!validCentreAnalyticsCommand(c)||!exact(r,["ok","status","analytics"])||r.ok!==true||r.status!=="CENTRE_ANALYTICS"||!exact(x,["policy","timeZone","observedAt","days","history","totals","attendanceRate","future","planning","bookingFillRate","reservedFillRate","staffCoverage","queued","activeOffers","instructors","equipment"])||x.policy!=="centre-operational-analytics-v1"||x.timeZone!=="Asia/Kuala_Lumpur"||x.days!==c.days||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||x.observedAt>=8640000000000000-10*86400000||!Array.isArray(x.history)||x.history.length!==c.days||!Array.isArray(x.future)||x.future.length!==7||!counts(x.totals,historical)||!counts(x.planning,future)||!nonneg(x.queued)||!nonneg(x.activeOffers))return false;
 const start=Date.parse(dayAt(x.observedAt)+"T00:00:00+08:00");
 const daily=(row,keys,day)=>exact(row,["day",...keys])&&row.day===day&&keys.every(k=>nonneg(row[k]));
 if(!x.history.every((row,i)=>daily(row,historical,dayAt(start+(i-c.days)*86400000))&&row.records===row.attended+row.noShow+row.excused+row.cancelled+row.unresolved&&row.learningStarted<=row.records)||!x.future.every((row,i)=>daily(row,future,dayAt(start+i*86400000))&&row.sessions<=10&&row.seats>=row.sessions&&row.seats<=row.sessions*5&&row.staffed<=row.sessions&&row.booked+row.held+row.reserved<=row.seats))return false;
 if(!historical.every(k=>x.totals[k]===x.history.reduce((n,a)=>n+a[k],0))||!future.every(k=>x.planning[k]===x.future.reduce((n,a)=>n+a[k],0)))return false;
 const t=x.totals,p=x.planning;
 if(x.attendanceRate!==rate(t.attended,t.attended+t.noShow)||x.bookingFillRate!==rate(p.booked,p.seats)||x.reservedFillRate!==rate(p.booked+p.held+p.reserved,p.seats)||x.staffCoverage!==rate(p.staffed,p.sessions))return false;
 if(!Array.isArray(x.instructors)||x.instructors.length>30||!x.instructors.every(a=>exact(a,["name","role","active","assignedHours"])&&typeof a.name==="string"&&/^QA [A-Za-z][A-Za-z0-9 _-]{1,39}$/.test(a.name)&&["lead","assistant"].includes(a.role)&&typeof a.active==="boolean"&&nonneg(a.assignedHours))||new Set(x.instructors.map(a=>a.name.toLowerCase())).size!==x.instructors.length||x.instructors.reduce((n,a)=>n+a.assignedHours,0)!==p.staffed)return false;
 if(!Array.isArray(x.equipment)||x.equipment.length!==3||!x.equipment.every((a,i)=>exact(a,["kind","available","maintenance","retired","allocatedHours"])&&a.kind===["robotics-kit","computer","workstation"][i]&&["available","maintenance","retired","allocatedHours"].every(k=>nonneg(a[k]))&&a.allocatedHours===p[["kitAllocations","computerAllocations","workstationAllocations"][i]]))return false;
 return true;
}
export async function centreAnalytics(days,request=fetch,signal){const c={action:"centre-analytics",days};if(!validCentreAnalyticsCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validCentreAnalyticsResponse(c,x)?x:{ok:false,status:"CENTRE_ANALYTICS_UNAVAILABLE"};}catch{return {ok:false,status:"CENTRE_ANALYTICS_UNAVAILABLE"};}}
