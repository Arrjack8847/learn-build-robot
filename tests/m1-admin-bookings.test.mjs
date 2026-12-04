import {test} from "node:test";import assert from "node:assert/strict";import {validAdminBookingCommand,validAdminBookingResponse,readAdminBookings} from "../src/lib/admin-bookings.mjs";
const c={action:"bookings",day:"2026-12-04",page:1,filter:"all"},base=Date.parse(c.day+"T00:00:00+08:00"),slots=[10,11,13,14,15,16,17,19,20,21].map(h=>({startAt:base+h*3600000,endAt:base+(h+1)*3600000,capacity:5,occupied:0,reserved:0,remaining:5,queued:0})),r={ok:true,status:"ADMIN_BOOKINGS",day:c.day,page:1,observedAt:base,total:0,slots,items:[]};
test("A4 validates date, canonical slot capacity and transport",async()=>{assert.equal(validAdminBookingCommand(c),true);assert.equal(validAdminBookingCommand({...c,day:"2026-02-30"}),false);assert.equal(validAdminBookingResponse(c,r),true);assert.equal(validAdminBookingResponse(c,{...r,slots:[{...slots[0],remaining:6},...slots.slice(1)]}),false);assert.deepEqual(await readAdminBookings(c,async(u,o)=>{assert.deepEqual(JSON.parse(o.body),c);return new Response(JSON.stringify(r));}),r);});
test("A4 rejects private fields, unknown statuses and unbound results",()=>{assert.equal(validAdminBookingResponse(c,{...r,day:"2026-12-05"}),false);assert.equal(validAdminBookingCommand({...c,action:"cancel"}),false);const b={bookingId:"booking-123456789",studentId:"qa-j2-"+"a".repeat(64),startAt:slots[0].startAt,endAt:slots[0].endAt,status:"booked"};assert.equal(validAdminBookingResponse(c,{...r,total:1,items:[b]}),true);assert.equal(validAdminBookingResponse(c,{...r,total:1,items:[{...b,parentId:"private"}]}),false);});

test("BI6 validates configured capacity, closure flags and minimal student identity",()=>{
 const item={bookingId:"booking-123456789",studentId:"qa-j2-"+"a".repeat(64),startAt:slots[0].startAt,endAt:slots[0].endAt,status:"booked",nickname:"Student01",checkinStatus:"redeemed"};
 const enhanced={...r,total:1,items:[item],slots:slots.map((s,i)=>({...s,capacity:3,remaining:i===0?2:3,occupied:i===0?1:0,open:i!==1}))};
 assert.equal(validAdminBookingResponse(c,enhanced),true);
 assert.equal(validAdminBookingResponse(c,{...enhanced,items:[{...item,nickname:"invalid nickname"}]}),false);
 assert.equal(validAdminBookingResponse(c,{...enhanced,items:[{...item,email:"private"}]}),false);
 assert.equal(validAdminBookingResponse(c,{...enhanced,slots:[{...enhanced.slots[0],remaining:3},...enhanced.slots.slice(1)]}),false);
});
