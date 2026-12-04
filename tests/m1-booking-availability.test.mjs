import {validBookingHistory,captureNicknameBookingHistory} from "../src/lib/student-auth-wix.mjs";
import {test} from "node:test";import assert from "node:assert/strict";import {validBookingAvailability,captureNicknameBookingAvailability,validUpcomingBookings,captureNicknameUpcomingBookings} from "../src/lib/student-auth-wix.mjs";import {createParentConsentSession} from "../src/lib/parent-onboarding.mjs";
const now=Date.parse("2026-12-04T09:00:00+08:00"),base=Date.parse("2026-12-04T00:00:00+08:00"),hours=[10,11,13,14,15,16,17,19,20,21],token="a".repeat(43);
const a={timeZone:"Asia/Kuala_Lumpur",activity:"robotics",capacity:5,advanceDays:7,serverNow:now,membershipStatus:"active",days:Array.from({length:8},(_,i)=>({day:new Date(base+i*86400000+28800000).toISOString().slice(0,10),slots:hours.map(hour=>({hour,startAt:base+i*86400000+hour*3600000,endAt:base+i*86400000+(hour+1)*3600000,remaining:5,withinMembership:i===0}))}))};
const response=()=>new Response(JSON.stringify({ok:true,status:"BOOKING_AVAILABILITY",availability:a}));
test("B1 validates server schedule and rejects forged capacity, dates or other activities",()=>{assert.equal(validBookingAvailability(a),true);for(const bad of [{...a,activity:"drone"},{...a,capacity:6},{...a,days:a.days.slice(1)},{...a,membershipStatus:"expired"}])assert.equal(validBookingAvailability(bad),false);const bad=structuredClone(a);bad.days[0].slots[0].remaining=6;assert.equal(validBookingAvailability(bad),false);});
test("B1 parent and student availability use scoped bearer only",async()=>{const m=new Map([["bsr.s2.student-session.v1",JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};const reader=captureNicknameBookingAvailability({storage,request:async(u,o)=>{assert.equal(o.headers.Authorization,"Bearer "+token);assert.deepEqual(JSON.parse(o.body),{action:"nickname-booking-availability"});return response();}});assert.deepEqual((await reader()).availability,a);m.clear();assert.equal((await reader()).ok,false);const session=createParentConsentSession(async(u,o)=>{const i=JSON.parse(o.body);if(i.action==="parent-otp-verify")return new Response(JSON.stringify({ok:true,status:"PARENT_EMAIL_VERIFIED",parentToken:token,noticeVersion:"preview-fictional-v1"}));assert.equal(o.headers.Authorization,"Bearer "+token);assert.deepEqual(i,{action:"parent-booking-availability"});return response();});assert.equal((await session.availability()).ok,false);await session.verify("parent@example.com","123456");assert.deepEqual((await session.availability()).availability,a);});

test("B2 parent booking sends exact slot and durable request ID, verifies receipt",async()=>{const day="2026-12-04",hour=10,requestId="test-booking-000001",startAt=Date.parse(day+"T10:00:00+08:00");let b={bookingId:"booking-0000000001",day,startAt,endAt:startAt+3600000,activity:"robotics",bookingStatus:"booked"};const s=createParentConsentSession(async(u,o)=>{const i=JSON.parse(o.body);if(i.action==="parent-otp-verify")return new Response(JSON.stringify({ok:true,status:"PARENT_EMAIL_VERIFIED",parentToken:token,noticeVersion:"preview-fictional-v1"}));assert.equal(o.headers.Authorization,"Bearer "+token);assert.deepEqual(i,{action:"parent-booking-create",day,hour,requestId});return new Response(JSON.stringify({ok:true,status:"ALREADY_COMMITTED",booking:b}));});assert.equal((await s.book(day,hour,requestId)).status,"NOT_AUTHORIZED");await s.verify("parent@example.com","123456");assert.deepEqual((await s.book(day,hour,requestId)).booking,b);b={...b,day:"2026-12-05"};assert.equal((await s.book(day,hour,requestId)).ok,false);});

test("B4 scoped upcoming booking projection and transport",async()=>{const day="2026-12-04",startAt=Date.parse(day+"T10:00:00+08:00"),b={bookingId:"booking-0000000001",revision:"revision-0000000001",day,startAt,endAt:startAt+3600000,activity:"robotics",bookingStatus:"booked",canModify:false};const bookings={serverNow:now,maxUpcoming:7,usedUpcoming:1,items:[b]};assert.equal(validUpcomingBookings(bookings),true);for(const bad of [{...bookings,usedUpcoming:0},{...bookings,items:[{...b,childId:"private"}]},{...bookings,items:[{...b,canModify:true}]},{...bookings,items:[{...b,bookingStatus:"cancelled"}]}])assert.equal(validUpcomingBookings(bad),false);const response=()=>new Response(JSON.stringify({ok:true,status:"UPCOMING_BOOKINGS",bookings}));const m=new Map([["bsr.s2.student-session.v1",JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};const read=captureNicknameUpcomingBookings({storage,request:async(u,o)=>{assert.equal(o.headers.Authorization,"Bearer "+token);assert.deepEqual(JSON.parse(o.body),{action:"nickname-booking-upcoming"});return response();}});assert.deepEqual((await read()).bookings,bookings);m.clear();assert.equal((await read()).ok,false);const session=createParentConsentSession(async(u,o)=>{const i=JSON.parse(o.body);if(i.action==="parent-otp-verify")return new Response(JSON.stringify({ok:true,status:"PARENT_EMAIL_VERIFIED",parentToken:token,noticeVersion:"preview-fictional-v1"}));assert.deepEqual(i,{action:"parent-booking-upcoming"});assert.equal(o.headers.Authorization,"Bearer "+token);return response();});assert.equal((await session.upcoming()).ok,false);await session.verify("parent@example.com","123456");assert.deepEqual((await session.upcoming()).bookings,bookings);});

test("B5 cancellation uses exact booking revision and parent session, accepts only matching cancelled receipt",async()=>{const bookingId="booking-0000000001",revision="revision-0000000001",requestId="cancel-request-000001",day="2026-12-04",startAt=Date.parse(day+"T10:00:00+08:00");let b={bookingId,day,startAt,endAt:startAt+3600000,activity:"robotics",bookingStatus:"cancelled"};const s=createParentConsentSession(async(u,o)=>{const i=JSON.parse(o.body);if(i.action==="parent-otp-verify")return new Response(JSON.stringify({ok:true,status:"PARENT_EMAIL_VERIFIED",parentToken:token,noticeVersion:"preview-fictional-v1"}));assert.equal(o.headers.Authorization,"Bearer "+token);assert.deepEqual(i,{action:"parent-booking-cancel",bookingId,revision,requestId});return new Response(JSON.stringify({ok:true,status:"ALREADY_COMMITTED",booking:b}));});assert.equal((await s.cancelBooking(bookingId,revision,requestId)).status,"NOT_AUTHORIZED");await s.verify("parent@example.com","123456");assert.deepEqual((await s.cancelBooking(bookingId,revision,requestId)).booking,b);b={...b,bookingStatus:"booked"};assert.equal((await s.cancelBooking(bookingId,revision,requestId)).ok,false);});

test("B6 reschedule transport binds original revision and exact replacement slot",async()=>{const bookingId="booking-0000000001",revision="revision-0000000001",requestId="move-request-000001",day="2026-12-04",hour=14,startAt=Date.parse(day+"T14:00:00+08:00");let b={bookingId:"booking-0000000002",day,startAt,endAt:startAt+3600000,activity:"robotics",bookingStatus:"booked"};const s=createParentConsentSession(async(u,o)=>{const i=JSON.parse(o.body);if(i.action==="parent-otp-verify")return new Response(JSON.stringify({ok:true,status:"PARENT_EMAIL_VERIFIED",parentToken:token,noticeVersion:"preview-fictional-v1"}));assert.equal(o.headers.Authorization,"Bearer "+token);assert.deepEqual(i,{action:"parent-booking-reschedule",bookingId,revision,day,hour,requestId});return new Response(JSON.stringify({ok:true,status:"ALREADY_COMMITTED",booking:b}));});assert.equal((await s.rescheduleBooking(bookingId,revision,day,hour,requestId)).status,"NOT_AUTHORIZED");await s.verify("parent@example.com","123456");assert.deepEqual((await s.rescheduleBooking(bookingId,revision,day,hour,requestId)).booking,b);b={...b,bookingId};assert.equal((await s.rescheduleBooking(bookingId,revision,day,hour,requestId)).ok,false);});

test("B7 waitlist transport accepts only owned session actions and valid offer snapshots",async()=>{const day="2026-12-04",hour=13,startAt=Date.parse(day+"T13:00:00+08:00"),requestId="wait-join-000000001";const cmd={action:"parent-waitlist-join",day,hour,requestId};let snapshot={serverNow:now,entries:[{id:"waitlist-000000001",day,startAt,endAt:startAt+3600000,status:"offered",expiresAt:now+1800000}]};const s=createParentConsentSession(async(u,o)=>{const i=JSON.parse(o.body);if(i.action==="parent-otp-verify")return new Response(JSON.stringify({ok:true,status:"PARENT_EMAIL_VERIFIED",parentToken:token,noticeVersion:"preview-fictional-v1"}));assert.equal(o.headers.Authorization,"Bearer "+token);assert.deepEqual(i,cmd);return new Response(JSON.stringify({ok:true,status:"JOINED",waitlist:snapshot}));});assert.equal((await s.waitlist(cmd)).status,"NOT_AUTHORIZED");await s.verify("parent@example.com","123456");assert.deepEqual((await s.waitlist(cmd)).waitlist,snapshot);snapshot={...snapshot,entries:[{...snapshot.entries[0],childId:"private"}]};assert.equal((await s.waitlist(cmd)).ok,false);});

test("B8 booking history transports reject private identity and fabricated notification fields",async()=>{const day="2026-12-04",startAt=Date.parse(day+"T13:00:00+08:00"),booking={bookingId:"booking-0000000001",day,startAt,endAt:startAt+3600000,bookingStatus:"booked",updatedAt:now},notice={id:"a".repeat(64),kind:"booking-confirmed",at:now,startAt,endAt:startAt+3600000,expiresAt:null};const h={serverNow:now,total:1,items:[booking],notices:[notice]};assert.equal(validBookingHistory(h),true);assert.equal(validBookingHistory({...h,items:[{...booking,parentId:"private"}]}),false);assert.equal(validBookingHistory({...h,notices:[{...notice,expiresAt:now+1}]}),false);const m=new Map([["bsr.s2.student-session.v1",JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};const response=()=>new Response(JSON.stringify({ok:true,status:"BOOKING_HISTORY",history:h}));const read=captureNicknameBookingHistory({storage,request:async(u,o)=>{assert.deepEqual(JSON.parse(o.body),{action:"nickname-booking-history"});assert.equal(o.headers.Authorization,"Bearer "+token);return response();}});assert.deepEqual((await read()).bookingHistory,h);m.clear();assert.equal((await read()).ok,false);const s=createParentConsentSession(async(u,o)=>{const i=JSON.parse(o.body);if(i.action==="parent-otp-verify")return new Response(JSON.stringify({ok:true,status:"PARENT_EMAIL_VERIFIED",parentToken:token,noticeVersion:"preview-fictional-v1"}));assert.deepEqual(i,{action:"parent-booking-history"});return response();});assert.equal((await s.bookingHistory()).ok,false);await s.verify("parent@example.com","123456");assert.deepEqual((await s.bookingHistory()).bookingHistory,h);});

import {captureNicknameBookingActions} from "../src/lib/student-auth-wix.mjs";
test("Student PIN session books directly without OTP, validates receipts and rejects stale sessions",async()=>{
 const day="2026-12-04",hour=13,requestId="direct-booking-00001",startAt=Date.parse(day+"T13:00:00+08:00"),booking={bookingId:"booking-0000000001",day,startAt,endAt:startAt+3600000,activity:"robotics",bookingStatus:"booked"};
 const rows=new Map([["bsr.s2.student-session.v1",JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 let calls=0,receipt=booking;
 const actions=captureNicknameBookingActions({storage,request:async(u,o)=>{calls++;assert.equal(o.headers.Authorization,"Bearer "+token);assert.equal(o.headers["X-BSR-Student-Proof"],undefined);assert.deepEqual(JSON.parse(o.body),{action:"nickname-booking-create",day,hour,requestId});return new Response(JSON.stringify({ok:true,status:"ALREADY_COMMITTED",booking:receipt}));}});
 assert.deepEqual((await actions.book(day,hour,requestId)).booking,booking);
 receipt={...booking,day:"2026-12-05"};assert.equal((await actions.book(day,hour,requestId)).ok,false);
 rows.clear();assert.equal((await actions.book(day,hour,requestId)).ok,false);assert.equal(calls,2);
});

test("BF5 refresh rejects stale selections and synchronizes booking panels without discarding pending replay",async()=>{
 const {readFileSync}=await import("node:fs");
 const ui=readFileSync(new URL("../src/components/booking-availability-panel.tsx",import.meta.url),"utf8");
 assert.ok(ui.includes('status==="ready"&&data?.membershipStatus==="active"'));
 assert.ok(ui.includes('s.remaining>0&&s.withinMembership'));
 assert.ok(ui.includes('(!pending&&(!selected||!selectionAvailable))'));
 assert.ok(ui.includes('setSelected(null);setData(null);setStatus("loading")'));
 assert.ok(ui.includes('generation.current++;setSelected(null);setData(null);setStatus("error")'));
 assert.ok(ui.includes('book&&selected&&selectionAvailable&&!pending'));
 assert.ok(ui.includes('const cmd=pending??'));
 assert.ok(ui.includes('setConfirmed(r.booking);setRev(n=>n+1)'));
 assert.equal((ui.match(/refreshVersion=\{rev\}/g)||[]).length,3);
});

test("BF2.4 distinguishes legacy route refusal from session expiry and keeps student login",async()=>{
 const key="bsr.s2.student-session.v1",rows=new Map([[key,JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 let http=400;
 const actions=captureNicknameBookingActions({storage,request:async(u,o)=>{
  assert.equal(o.headers.Authorization,"Bearer "+token);
  return new Response(JSON.stringify({ok:false,status:"SIGN_IN_REFUSED"}),{status:http});
 }});
 assert.equal((await actions.book("2026-12-04",13,"direct-booking-00001")).status,"BOOKING_ROUTE_UNAVAILABLE");
 assert.equal((await actions.waitlist()).status,"BOOKING_ROUTE_UNAVAILABLE");
 assert.ok(rows.has(key));
 http=401;
 assert.equal((await actions.book("2026-12-04",13,"direct-booking-00001")).status,"SIGN_IN_REFUSED");
 assert.ok(rows.has(key));
 const {readFileSync}=await import("node:fs");
 const ui=readFileSync(new URL("../src/components/booking-availability-panel.tsx",import.meta.url),"utf8");
 assert.ok(ui.includes("routeRejected&&!pending"));
 assert.ok(ui.includes("Earlier request remains unconfirmed"));
});

test("BF2.5 waitlist uses direct nickname routes and reports deployment refusal without discarding session",async()=>{
 const key="bsr.s2.student-session.v1",rows=new Map([[key,JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)},calls=[];
 const actions=captureNicknameBookingActions({storage,request:async(u,o)=>{
  assert.equal(o.headers.Authorization,"Bearer "+token);
  assert.equal(o.headers["X-BSR-Student-Proof"],undefined);
  calls.push(JSON.parse(o.body));
  return new Response(JSON.stringify({ok:false,status:"SIGN_IN_REFUSED"}),{status:400});
 }});
 const cmds=[undefined,{action:"parent-waitlist-join",day:"2026-12-04",hour:13,requestId:"waitlist-0000000001"},{action:"parent-waitlist-accept",offerId:"offer-000000000001"},{action:"parent-waitlist-decline",offerId:"offer-000000000001"}];
 for(const cmd of cmds)assert.equal((await actions.waitlist(cmd)).status,"BOOKING_ROUTE_UNAVAILABLE");
 assert.deepEqual(calls.map(c=>c.action),["nickname-waitlist-view","nickname-waitlist-join","nickname-waitlist-accept","nickname-waitlist-decline"]);
 assert.ok(rows.has(key));
 const {readFileSync}=await import("node:fs");
 const ui=readFileSync(new URL("../src/components/waitlist-panel.tsx",import.meta.url),"utf8");
 assert.ok(ui.includes('document.visibilityState==="visible"&&!routeUnavailable.current'));
 assert.ok(ui.includes('const terminal=!r.ok&&!pending&&rejected.has(r.status)'));
 assert.ok(ui.includes('Earlier waitlist request remains unconfirmed'));
 assert.ok(ui.includes('disabled={busy||disabled||!!error||!data||!!targetEntry}'));
});

test("Booking transport reports sanitized timeout, network, malformed body and invalid receipt separately",async()=>{
 const key="bsr.s2.student-session.v1",rows=new Map([[key,JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 const cases=[
  [async()=>{throw new DOMException("fixture","TimeoutError");},"BOOKING_TIMEOUT"],
  [async()=>{throw new TypeError("fixture");},"BOOKING_NETWORK_ERROR"],
  [async()=>new Response("<html>unavailable</html>",{status:502}),"BOOKING_INVALID_RESPONSE"],
  [async()=>new Response(JSON.stringify({ok:true,status:"ALREADY_COMMITTED",booking:{}})),"BOOKING_INVALID_RECEIPT"]
 ];
 for(const [request,status] of cases){
  const actions=captureNicknameBookingActions({storage,request});
  assert.deepEqual(await actions.book("2026-12-04",13,"direct-booking-00001"),{ok:false,status});
  assert.ok(rows.has(key));
 }
});

test("BI2 lost response recovers create, cancel and reschedule using identical commands",async()=>{
 const key="bsr.s2.student-session.v1",day="2026-12-04",hour=13,startAt=Date.parse(day+"T13:00:00+08:00"),bookingId="booking-original-0001",revision="revision-original-001",requestId="bi2-recovery-000001";
 for(const operation of ["book","cancelBooking","rescheduleBooking"]){
  const rows=new Map([[key,JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)},calls=[];
  const booking={bookingId:operation==="cancelBooking"?bookingId:"booking-recovered-001",day,startAt,endAt:startAt+3600000,activity:"robotics",bookingStatus:operation==="cancelBooking"?"cancelled":"booked"};
  const actions=captureNicknameBookingActions({storage,reconcileUnconfirmed:true,request:async(u,o)=>{
   assert.equal(o.headers.Authorization,"Bearer "+token);
   calls.push(o.body);
   if(calls.length===1)throw new TypeError("lost fixture response");
   return new Response(JSON.stringify({ok:true,status:"ALREADY_COMMITTED",booking}));
  }});
  const args=operation==="book"?[day,hour,requestId]:operation==="cancelBooking"?[bookingId,revision,requestId]:[bookingId,revision,day,hour,requestId];
  assert.deepEqual((await actions[operation](...args)).booking,booking);
  assert.equal(calls.length,2);assert.equal(calls[0],calls[1]);assert.equal(JSON.parse(calls[0]).requestId,requestId);
 }
});
test("BI2 bounded replay stops on session change, first rejection, or unresolved second response",async()=>{
 for(const scenario of ["changed","rejected","unresolved"]){
  const key="bsr.s2.student-session.v1",rows=new Map([[key,JSON.stringify({student:token,proof:""})]]),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
  let count=0;
  const actions=captureNicknameBookingActions({storage,reconcileUnconfirmed:true,request:async()=>{
   count++;
   if(scenario==="rejected"||count===2)return new Response(JSON.stringify({ok:false,status:"SLOT_FULL"}),{status:409});
   if(scenario==="changed")rows.set(key,JSON.stringify({student:"b".repeat(43),proof:""}));
   throw new TypeError("fixture");
  }});
  const result=await actions.book("2026-12-04",13,"bi2-recovery-000001");
  assert.equal(result.status,scenario==="rejected"?"SLOT_FULL":"BOOKING_NETWORK_ERROR");
  assert.equal(count,scenario==="unresolved"?2:1);
 }
});

test("BI3 slot grid consumes the existing verified upcoming snapshot and blocks owned slots",async()=>{
 const {readFileSync}=await import("node:fs");
 const grid=readFileSync(new URL("../src/components/booking-availability-panel.tsx",import.meta.url),"utf8");
 const upcoming=readFileSync(new URL("../src/components/upcoming-bookings-panel.tsx",import.meta.url),"utf8");
 assert.ok(grid.includes("onSnapshot={setOwnBookings}"));
 assert.ok(upcoming.includes("onSnapshot?.(r.bookings)"));
 assert.ok(upcoming.includes("onSnapshot?.(null)"));
 assert.ok(grid.includes("b.startAt<endAt&&startAt<b.endAt"));
 assert.ok(grid.includes("!overlap(selected.startAt,selected.endAt)"));
 assert.ok(grid.includes("!ownershipReady||limitReached||!!existing"));
 assert.ok(grid.includes("ownBookings.usedUpcoming>=ownBookings.maxUpcoming&&!moving"));
 assert.ok(grid.includes('"Already booked":"Reservation on hold"'));
 assert.ok(grid.includes("!existing&&ownershipReady&&!limitReached"));
 const overlaps=(b,start,end)=>b.startAt<end&&start<b.endAt;
 assert.equal(overlaps({startAt:10,endAt:11},10,11),true);
 assert.equal(overlaps({startAt:10,endAt:11},11,12),false);
});

test("BI5 reschedule requires the original booking revision and never falls back to creation",async()=>{
 const {readFileSync}=await import("node:fs");
 const ui=readFileSync(new URL("../src/components/booking-availability-panel.tsx",import.meta.url),"utf8");
 assert.ok(ui.includes('b.bookingId===moving.bookingId&&b.revision===moving.revision'));
 assert.ok(ui.includes('&&originalReady'));
 assert.ok(ui.includes('if(cmd.original&&!rescheduleBooking)'));
 assert.ok(ui.includes('Reschedule confirmed'));
 assert.ok(ui.includes('session!==sessionGeneration.current'));
});
