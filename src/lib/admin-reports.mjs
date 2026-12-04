export const REPORT_COLUMNS={
 "attendance-detail":["date_myt","booking_reference","student_reference","session_start_utc","status","admission","check_in_utc","check_out_utc","check_in_delay_seconds","check_in_method"],
 attendance:["date_myt","booking_records","attended","no_shows","excused","cancelled","unresolved","learning_started"],
 capacity:["date_myt","sessions","configured_seats","confirmed_bookings","unpaid_holds","reserved_offers_and_extensions","staffed_sessions"],
 resources:["resource_type","resource_label","role_or_category","availability_status","available_count","maintenance_count","retired_count","scheduled_hours"],
 deposits:["date_myt","settled_deposit_count","settled_deposit_minor_myr","refund_approvals","refund_rejections","recorded_refund_count","recorded_refund_minor_myr"],
 activity:["event_time_utc","category","action","staff_id","subject_reference","evidence"],
 progress:["level","status","coursework_percent","quiz_attempts","quiz_average_percent","practical_grades","practical_average_percent"],
 membership:["recorded_time_utc","kind","amount_minor_myr","membership_start_utc","membership_expiry_utc"]
};
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const nick=x=>typeof x==="string"&&/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(x),n=x=>Number.isSafeInteger(x)&&x>=0,pct=x=>x===null||typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=100;
const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<8640000000000000-10*86400000,iso=x=>typeof x==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const dayAt=t=>new Date(t+28800000).toISOString().slice(0,10);
const actions={booking:["walk-in","manual-booking-created","manual-booking-rescheduled"],attendance:["manual-attendance","verified-check-in","checkout"],checkin:["checkin-issued"],learning:["learning-extended","authorize-learning","end-learning","legacy-learning-authorized","legacy-learning-ended"],finance:["refund-approved","refund-rejected","refund-settled"],centre:["hours-updated","capacity-updated","closures-updated","instructors-updated","equipment-updated"],academic:["practical-graded","final-graded"],recovery:["pin-recovery-approved"]};
export function validReportCommand(c){
 if(!exact(c,["action","report","days","nickname"])||c.action!=="admin-report"||!Object.hasOwn(REPORT_COLUMNS,c.report))return false;
 if(c.report==="attendance-detail")return [7,30].includes(c.days)&&(c.nickname===""||nick(c.nickname));
 if(c.report==="progress")return c.days===0&&nick(c.nickname);
 if(c.report==="membership")return [7,30].includes(c.days)&&nick(c.nickname);
 if(c.report==="activity")return [7,30,90].includes(c.days)&&(c.nickname===""||nick(c.nickname));
 return c.nickname===""&&(["capacity","resources"].includes(c.report)?c.days===7:[7,30].includes(c.days));
}
export function validReportResponse(c,r){
 if(!validReportCommand(c)||!exact(r,["ok","status","report","days","nickname","environment","timeZone","observedAt","columns","rows"])||r.ok!==true||r.status!=="ADMIN_REPORT"||r.report!==c.report||r.days!==c.days||typeof r.nickname!=="string"||r.nickname.toLowerCase()!==c.nickname.toLowerCase()||r.environment!=="private-qa"||r.timeZone!=="Asia/Kuala_Lumpur"||!stamp(r.observedAt)||JSON.stringify(r.columns)!==JSON.stringify(REPORT_COLUMNS[c.report])||!Array.isArray(r.rows)||r.rows.length>200||!r.rows.every(x=>Array.isArray(x)&&x.length===r.columns.length))return false;
 const start=Date.parse(dayAt(r.observedAt)+"T00:00:00+08:00"),day=i=>dayAt(start+i*86400000),rows=r.rows;
 switch(c.report){
 case "attendance-detail":return new Set(rows.map(x=>x[1])).size===rows.length&&rows.every(x=>{
  const [d,booking,student,session,status,admission,check,out,delay,method]=x;
  if(typeof booking!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(booking)||typeof student!=="string"||!/^qa-j2-[a-f0-9]{64}$/.test(student)||!iso(session))return false;
  const at=Date.parse(session),present=["attended","checked-out"].includes(status);
  if(d!==dayAt(at)||at<start-c.days*86400000||at>=start||!["booked","attended","checked-out","no-show","excused","held-unpaid","cancelled","reservation-released"].includes(status)||!["walk-in","not-recorded-as-walk-in"].includes(admission))return false;
  if(!present)return check===null&&out===null&&delay===null&&method===null;
  if(!iso(check)||Date.parse(check)<at||Date.parse(check)>r.observedAt||delay!==Math.floor((Date.parse(check)-at)/1000)||!["manual-attendance","verified-check-in"].includes(method))return false;
  return status==="checked-out"?iso(out)&&Date.parse(out)>=Date.parse(check)&&Date.parse(out)<=r.observedAt:out===null;
 });
 case "attendance":return rows.length===c.days&&rows.every((x,i)=>x[0]===day(i-c.days)&&x.slice(1).every(n)&&x[1]===x.slice(2,7).reduce((a,b)=>a+b,0)&&x[7]<=x[1]);
 case "capacity":return rows.length===7&&rows.every((x,i)=>x[0]===day(i)&&x.slice(1).every(n)&&x[1]<=10&&x[2]>=x[1]&&x[2]<=5*x[1]&&x[3]+x[4]+x[5]<=x[2]&&x[6]<=x[1]);
 case "deposits":return rows.length===c.days&&rows.every((x,i)=>x[0]===day(i-c.days)&&x.slice(1).every(n)&&x[2]===5000*x[1]&&x[6]===5000*x[5]);
 case "resources":return rows.length>=3&&rows.length<=33&&rows.slice(0,-3).every(x=>x[0]==="instructor"&&typeof x[1]==="string"&&/^QA [A-Za-z][A-Za-z0-9 _-]{1,39}$/.test(x[1])&&["lead","assistant"].includes(x[2])&&["active","inactive"].includes(x[3])&&x.slice(4,7).every(v=>v===null)&&n(x[7]))&&rows.slice(-3).every((x,i)=>x[0]==="equipment"&&x[1]===["robotics-kit","computer","workstation"][i]&&x[2]===x[1]&&x[3]==="inventory"&&x.slice(4).every(n));
 case "progress":return rows.length===6&&rows.every((x,i)=>x[0]===i+1&&["locked","completed","awaiting-final","in-progress","unlocked"].includes(x[1])&&x[2]!==null&&pct(x[2])&&n(x[3])&&pct(x[4])&&n(x[5])&&pct(x[6]));
 case "membership":return rows.every(x=>iso(x[0])&&Date.parse(x[0])>=start-c.days*86400000&&Date.parse(x[0])<start&&["initial","renewal"].includes(x[1])&&x[2]===36000&&iso(x[3])&&iso(x[4])&&Date.parse(x[4])>Date.parse(x[3]));
 case "activity":return rows.every((x,i)=>iso(x[0])&&Date.parse(x[0])<=r.observedAt&&Date.parse(x[0])>=r.observedAt-c.days*86400000&&Object.hasOwn(actions,x[1])&&actions[x[1]].includes(x[2])&&(!["academic","recovery"].includes(x[1])||!!c.nickname)&&(x[3]===null||typeof x[3]==="string"&&/^staff-[a-z0-9-]{10,64}$/.test(x[3]))&&typeof x[4]==="string"&&/^[a-f0-9]{64}$/.test(x[4])&&x[5]===(x[1]==="centre"?"latest-only":x[2].startsWith("legacy-")?"legacy-unattributed":"recorded")&&(!(x[5]==="legacy-unattributed"||x[2]==="verified-check-in")||x[3]===null)&&(i===0||rows[i-1][0]>=x[0]));
 default:return false;
 }
}
// Excel/Sheets formula neutralization including leading whitespace and control characters.
export function csvCell(v){if(v===null)return '""';if(typeof v==="number"){if(!Number.isFinite(v))throw Error("INVALID_CELL");return String(v);}if(typeof v!=="string")throw Error("INVALID_CELL");const clean=v.replace(/[\x00-\x1f\x7f]/g," ");const safe=/^[\s\uFEFF]*[=+\-@]/u.test(clean)?"'"+clean:clean;return '"'+safe.replaceAll('"','""')+'"';}
export function reportCsv(c,r){if(!validReportResponse(c,r))throw Error("INVALID_REPORT");const headers=["environment","snapshot_utc","report","period_days","student_nickname",...r.columns],metadata=[r.environment,new Date(r.observedAt).toISOString(),r.report,r.days,r.nickname];return "\uFEFF"+[headers,...r.rows.map(x=>[...metadata,...x])].map(x=>x.map(csvCell).join(",")).join("\r\n")+"\r\n";}
export async function adminReport(c,request=fetch,signal){if(!validReportCommand(c))return {ok:false,status:"INVALID_INPUT"};try{const r=await request("/api/dev/m1-admin/overview",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify(c),signal});const x=await r.json();return r.ok&&validReportResponse(c,x)?x:{ok:false,status:typeof x?.status==="string"&&!x.ok?x.status:"REPORT_UNAVAILABLE"};}catch{return {ok:false,status:"REPORT_UNAVAILABLE"};}}
