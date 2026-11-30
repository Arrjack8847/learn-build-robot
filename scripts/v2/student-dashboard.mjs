// Isolated canonical student read projection. Never returns private identity or provider records.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const fail=code=>({ok:false,code});
const activity=x=>['robotics','drone'].includes(x);
const same=(a,b)=>a?.principal?.role==='student'&&b?.principal?.role==='student'&&a.principal.studentId===b.principal.studentId&&a.principal.version===b.principal.version&&a.deviceId===b.deviceId;
function slot(row){return token(row.id)&&activity(row.activity)&&stamp(row.startAt)&&stamp(row.endAt)&&row.endAt-row.startAt===3600000&&typeof row.slotId==='string'&&token(row.slotId.replaceAll('/','_'));}
export function createStudentDashboardReader({scope,store,auth,learning,readGrant,membershipStatus,clock=Date.now}){
 if(scope!=='isolated-local-test'||typeof store?.read!=='function'||typeof auth?.resolveSnapshot!=='function'||typeof learning?.history!=='function'||typeof readGrant!=='function'||typeof membershipStatus!=='function')throw Error('DASHBOARD_CONFIGURATION_REQUIRED');
 return async function dashboard(request){
  try{
   const first=await store.read(),start=clock(),ctx=auth.resolveSnapshot(request,first.state,start),id=ctx?.principal?.studentId;
   if(ctx?.principal?.role!=='student'||!token(id)||!token(ctx.principal.version)||!token(ctx.deviceId))return fail('UNAUTHENTICATED');
   const history=await learning.history(request),grant=await readGrant(request),snap=await store.read(),now=clock();
   if(!stamp(now)||!stamp(start)||now<start||!token(snap.version)||snap.version!==first.version||!same(ctx,auth.resolveSnapshot(request,snap.state,now)))return fail('CONFLICT');
   if(!history?.ok)return fail(history?.code??'CONTENT_UNAVAILABLE');
   if(!grant?.ok||grant.version!==snap.version)return fail('UNAVAILABLE');
   const s=snap.state,students=s.students.filter(x=>x.id===id),h=history.value;
   if(students.length!==1||typeof students[0].displayNickname!=='string'||!students[0].displayNickname.trim()||students[0].displayNickname.length>80||!Array.isArray(h?.levels)||h.levels.length!==6||new Set(h.levels.map(x=>x.level)).size!==6||!h.levels.some(x=>x.level===h.currentLevel))return fail('UNAVAILABLE');
   const levels=h.levels.map(l=>{if(!Number.isInteger(l.level)||l.level<1||l.level>6||typeof l.title!=='string'||!l.title.trim()||!['locked','unlocked','complete'].includes(l.status)||!stamp(l.completed)||!stamp(l.required)||l.completed>l.required)throw Error('LEVEL');return {level:l.level,title:l.title,status:l.status,completed:l.completed,required:l.required};});
   const periods=s.periods.filter(p=>p.studentId===id),current=periods.filter(p=>['active','suspended'].includes(membershipStatus(p,s.strikes,id,now)));
   if(current.length>1)return fail('CONFLICT');
   const p=current[0]??periods.filter(p=>membershipStatus(p,s.strikes,id,now)==='expired').sort((a,b)=>b.endAtExclusive-a.endAtExclusive)[0];
   let membership=null;if(p){if(!token(p.id)||!stamp(p.startAt)||!stamp(p.endAtExclusive)||p.endAtExclusive<=p.startAt||!stamp(p.paidPriceMinor)||p.currency!=='MYR')return fail('UNAVAILABLE');membership={id:p.id,status:membershipStatus(p,s.strikes,id,now),startAt:p.startAt,endAtExclusive:p.endAtExclusive,paidPriceMinor:p.paidPriceMinor,currency:p.currency,version:snap.version};}
   const g=grant.value;if(!g||!['active','authorized','expired','other-device','policy-pending','check-in-required','membership-required','unavailable'].includes(g.status))return fail('UNAVAILABLE');
   if(['active','authorized'].includes(g.status)&&(!g.grant||g.grant.endsAt<=now||membership?.status!=='active'))return fail('CONFLICT');
   if(!['active','authorized'].includes(g.status)&&g.grant!==null)return fail('UNAVAILABLE');
   const grantStatus=['check-in-required','membership-required'].includes(g.status)?'none':g.status==='unavailable'?'policy-pending':g.status;
   const bookings=s.bookings.filter(b=>b.studentId===id).map(b=>{if(!slot(b)||!['booked','attended','cancelled','no-show'].includes(b.status))throw Error('BOOKING');return {id:b.id,slotId:b.slotId.replaceAll('/','_'),activity:b.activity,startAt:b.startAt,endAt:b.endAt,status:b.status,canCancel:b.status==='booked'&&now<b.startAt,version:snap.version};});
   const waitlist=s.waitlist.filter(w=>w.studentId===id).map(w=>{if(!slot(w)||!['waiting','offered','expired','accepted'].includes(w.status))throw Error('WAITLIST');const matches=s.offers.filter(o=>o.waitlistId===w.id&&o.studentId===id&&o.status===w.status);if(matches.length>1||w.status==='offered'&&matches.length!==1)throw Error('OFFER');const o=matches[0];if(o&&(!slot(o)||o.slotId!==w.slotId||!stamp(o.expiresAt)))throw Error('OFFER');return {id:o?.id??w.id,slotId:w.slotId.replaceAll('/','_'),activity:w.activity,startAt:w.startAt,endAt:w.endAt,status:w.status==='offered'&&o.expiresAt<=now?'expired':w.status,expiresAt:o?.expiresAt??null,version:snap.version};});
   // Notification delivery and award projection are not yet approved. No fake entries.
   return {ok:true,version:snap.version,serverNow:now,value:{studentId:id,nickname:students[0].displayNickname,membership,grantStatus,bookingPolicy:'ready',serverNow:now,currentLevel:h.currentLevel,levels,bookings,waitlist,notices:[],achievements:[]}};
  }catch{return fail('UNAVAILABLE');}
 };
}
