import {test} from "node:test";import assert from "node:assert/strict";import {localAdminRequestAllowed} from "../scripts/staff/local-admin-overview.mjs";import {validAdminOverview,readLocalAdminOverview} from "../src/lib/admin-overview.mjs";
const req={method:"POST",url:"/api/dev/m1-admin/overview",socket:{remoteAddress:"127.0.0.1",localAddress:"127.0.0.1",localPort:8000},headers:{host:"127.0.0.1:8000",origin:"http://127.0.0.1:8000","sec-fetch-site":"same-origin"}};
test("A1 local relay rejects remote interfaces, cross-origin, forwarded and injected credentials",()=>{assert.equal(localAdminRequestAllowed(req,"127.0.0.1"),true);assert.equal(localAdminRequestAllowed(req,"0.0.0.0"),false);for(const headers of [{origin:"https://evil.example"},{"sec-fetch-site":"cross-site"},{"x-forwarded-for":"127.0.0.1"},{authorization:"Bearer abc"},{host:"evil.example:8000"}])assert.equal(localAdminRequestAllowed({...req,headers:{...req.headers,...headers}},"127.0.0.1"),false);assert.equal(localAdminRequestAllowed({...req,socket:{...req.socket,remoteAddress:"192.168.1.1"}},"127.0.0.1"),false);});
test("A1 browser accepts aggregate only and does not synthesize zero for inaccessible data",async()=>{const overview={ok:true,status:"ADMIN_OVERVIEW",actor:{staffId:"staff-preview-owner",displayName:"QA Owner",role:"admin"},observedAt:Date.now(),metrics:{registeredPreviewAccounts:4,roboticsBookingsToday:3,upcomingRoboticsBookings:2,attendanceRecordedToday:1,waitingListEntries:0,activeWaitlistOffers:0}};assert.equal(validAdminOverview(overview),true);assert.equal(validAdminOverview({...overview,students:[]}),false);const r=await readLocalAdminOverview(async(url,o)=>{assert.equal(url,req.url);assert.equal(o.headers.Authorization,undefined);return new Response(JSON.stringify(overview));});assert.deepEqual(r.overview,overview);const refused=await readLocalAdminOverview(async()=>new Response(JSON.stringify({ok:false,status:"ADMIN_CONNECTION_REQUIRED"}),{status:503}));assert.equal(refused.ok,false);assert.equal(refused.overview,undefined);});

test("B8 terminal checkout diagnostic relay accepts only explicitly supported recovery findings",async()=>{
 const {validCheckoutDiagnostic}=await import("../scripts/staff/local-admin-overview.mjs");
 const base={ok:true,status:"HITPAY_CHECKOUT_DIAGNOSTIC",httpStatus:200};
 for(const s of ["EXPIRED","FAILED","CANCELED","INACTIVE"])for(const h of ["HISTORY_UNCONFIRMED","HISTORY_NONEMPTY","UNPAID_CONFIRMED"])assert.equal(validCheckoutDiagnostic({...base,finding:"CHECKOUT_"+s+"_"+h}),true);
 assert.equal(validCheckoutDiagnostic({...base,finding:"CHECKOUT_TERMINAL"}),true);
 for(const finding of ["CHECKOUT_UNKNOWN_UNPAID_CONFIRMED","CHECKOUT_EXPIRED_PAID","CHECKOUT_EXPIRED_UNPAID_CONFIRMED_EXTRA"])assert.equal(validCheckoutDiagnostic({...base,finding}),false);
 assert.equal(validCheckoutDiagnostic({...base,finding:"CHECKOUT_EXPIRED_UNPAID_CONFIRMED",providerId:"not permitted"}),false);
});

test("Checkout URL diagnostics expose only known categories",async()=>{const {validCheckoutDiagnostic}=await import("../scripts/staff/local-admin-overview.mjs");const base={ok:true,status:"HITPAY_CHECKOUT_DIAGNOSTIC",httpStatus:200};for(const finding of ["CHECKOUT_URL_MISSING","CHECKOUT_URL_NOT_STRING","CHECKOUT_URL_EMPTY","CHECKOUT_URL_TOO_LONG","CHECKOUT_URL_SCHEME_UNEXPECTED","CHECKOUT_URL_LIVE_ORIGIN_REFUSED","CHECKOUT_URL_ALTERNATE_SANDBOX_ORIGIN","CHECKOUT_URL_SANDBOX_ORIGIN_UNCONFIRMED","CHECKOUT_URL_PATH_UNEXPECTED","CHECKOUT_URL_PATH_FORMAT_UNCONFIRMED"])assert.equal(validCheckoutDiagnostic({...base,finding}),true);assert.equal(validCheckoutDiagnostic({...base,finding:"CHECKOUT_URL_UNKNOWN"}),false);assert.equal(validCheckoutDiagnostic({...base,finding:"CHECKOUT_URL_MISSING",url:"not allowed"}),false);});

import {validCombinedAdminOverview,readLocalAdminDashboard} from "../src/lib/admin-overview.mjs";
test("PF7 combined admin receipt requires matching counts and redacted directory rows",()=>{
 const overview={ok:true,status:"ADMIN_OVERVIEW",actor:{staffId:"staff-preview-owner",displayName:"QA Owner",role:"admin"},observedAt:1700000000000,metrics:{registeredPreviewAccounts:0,roboticsBookingsToday:0,upcomingRoboticsBookings:0,attendanceRecordedToday:0,waitingListEntries:0,activeWaitlistOffers:0}};
 const directory={ok:true,status:"ADMIN_STUDENTS",page:1,total:0,items:[]};
 assert.equal(validCombinedAdminOverview({...overview,directory}),true);assert.equal(validCombinedAdminOverview({...overview,directory:{...directory,total:1}}),false);
});
test("PF7 combined admin request falls back only on explicit unsupported command refusal",async()=>{
 const calls=[];const overview={ok:true,status:"ADMIN_OVERVIEW",actor:{staffId:"staff-preview-owner",displayName:"QA Owner",role:"admin"},observedAt:1700000000000,metrics:{registeredPreviewAccounts:0,roboticsBookingsToday:0,upcomingRoboticsBookings:0,attendanceRecordedToday:0,waitingListEntries:0,activeWaitlistOffers:0}};
 const request=async(u,o)=>{calls.push(JSON.parse(o.body));return calls.length===1?Response.json({ok:false,status:"INVALID_INPUT"},{status:400}):Response.json(overview);};
 assert.equal((await readLocalAdminDashboard(request)).ok,true);assert.deepEqual(calls,[{action:"admin-dashboard-read"},{}]);
 const denied=await readLocalAdminDashboard(async()=>Response.json({ok:false,status:"ADMIN_ACCESS_REQUIRED"},{status:403}));assert.equal(denied.status,"ADMIN_ACCESS_REQUIRED");
});
