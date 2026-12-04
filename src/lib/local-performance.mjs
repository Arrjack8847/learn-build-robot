// PF16: opt-in, loopback-only, tab-local timings. Never accept bodies, tokens,
// URLs, student identifiers, or raw errors. No telemetry/network upload.
let generation=0;
const KEY="bsr.local-perf.v1",ENABLED="bsr.local-perf.enabled.v1",MAX=200;
const actions=new Set(["nickname-login","nickname-status","nickname-dashboard-read","nickname-progress-read","nickname-membership-status","nickname-booking-availability","nickname-booking-upcoming","nickname-booking-history","nickname-booking-create","nickname-booking-cancel","nickname-booking-reschedule","nickname-classroom-join","nickname-checkin-redeem","nickname-checkin-manual-claim","nickname-checkin-status","nickname-learning-status","nickname-learning-start","nickname-project-access","nickname-academic-summary","nickname-streak","nickname-challenges","nickname-level-rewards","parent-email-submit","parent-otp-request","parent-otp-verify","parent-registration-checkout","parent-payment-status","admin-overview","admin-dashboard-read","admin-students","admin-student-profile"]);
const local=()=>typeof window!=="undefined"&&["localhost","127.0.0.1","[::1]"].includes(window.location?.hostname);
const valid=x=>x&&actions.has(x.action)&&Number.isInteger(x.ms)&&x.ms>=0&&x.ms<=600000&&["http-ok","http-error","network-error"].includes(x.outcome);
export function localPerformanceEnabled(){try{return local()&&sessionStorage.getItem(ENABLED)==="1";}catch{return false;}}
export function setLocalPerformanceEnabled(enabled){try{if(local()){generation++;sessionStorage.setItem(ENABLED,enabled?"1":"0");}}catch{}}
export function readLocalPerformance(){try{if(!local())return [];const rows=JSON.parse(sessionStorage.getItem(KEY)??"[]");return Array.isArray(rows)?rows.filter(valid).slice(-MAX).map(({action,ms,outcome})=>({action,ms,outcome})):[];}catch{return [];}}
export function clearLocalPerformance(){try{if(local()){generation++;sessionStorage.removeItem(KEY);}}catch{}}
export function summarizeLocalPerformance(rows){
 const groups=new Map();
 for(const row of rows.filter(valid)){const g=groups.get(row.action)??[];g.push(row);groups.set(row.action,g);}
 return [...groups].map(([action,items])=>{const times=items.map(x=>x.ms).sort((a,b)=>a-b),n=times.length;return {action,count:n,medianMs:Math.round((times[Math.floor((n-1)/2)]+times[Math.ceil((n-1)/2)])/2),p95Ms:times[Math.ceil(n*.95)-1],errors:items.filter(x=>x.outcome!=="http-ok").length};}).sort((a,b)=>a.action.localeCompare(b.action));
}
export async function measureLocalRequest(action,send){
 if(!actions.has(action)||!localPerformanceEnabled())return send();
 const started=performance.now(),startedGeneration=generation;
 function record(outcome){try{if(startedGeneration!==generation||!localPerformanceEnabled())return;const row={action,ms:Math.min(600000,Math.max(0,Math.round(performance.now()-started))),outcome};sessionStorage.setItem(KEY,JSON.stringify([...readLocalPerformance(),row].slice(-MAX)));}catch{}}
 try{const r=await send();record(r.ok?"http-ok":"http-error");return r;}catch(e){record("network-error");throw e;}
}
