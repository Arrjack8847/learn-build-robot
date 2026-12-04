import {validReportCommand,validReportResponse} from "../../src/lib/admin-reports.mjs";
import {validActivityCommand,validActivityResponse} from "../../src/lib/admin-activity.mjs";
import {validRecoveryCommand,validRecoveryResponse} from "../../src/lib/pin-recovery.mjs";
import {validManualBookingCommand,validManualBookingResponse} from "../../src/lib/manual-booking.mjs";
import {validDepositReviewCommand,validDepositReviewResponse} from "../../src/lib/admin-deposit-review.mjs";
import {validAdminPaymentCommand,validAdminPaymentResponse} from "../../src/lib/admin-payments.mjs";
import {validCentreAnalyticsCommand,validCentreAnalyticsResponse} from "../../src/lib/centre-analytics.mjs";
import {validEquipmentCommand,validEquipmentResponse} from "../../src/lib/equipment.mjs";
import {validInstructorCommand,validInstructorResponse} from "../../src/lib/instructors.mjs";
import {validCentreClosureCommand,validCentreClosureResponse} from "../../src/lib/centre-closures.mjs";
import {validCentreCapacityCommand,validCentreCapacityResponse} from "../../src/lib/centre-capacity.mjs";
import {validCentreHoursCommand,validCentreHoursResponse} from "../../src/lib/centre-hours.mjs";
import {validAdminAcademicNoticesCommand,validAdminAcademicNoticesResponse} from "../../src/lib/academic-notices.mjs";
import {validAdminCertificatesCommand,validAdminCertificatesResponse} from "../../src/lib/digital-certificates.mjs";
import {validAdminLevelRewardsCommand,validAdminLevelRewardsResponse} from "../../src/lib/level-rewards.mjs";
import {validAdminChallengesCommand,validAdminChallengesResponse} from "../../src/lib/learning-challenges.mjs";
import {validAdminStreakCommand,validAdminStreakResponse} from "../../src/lib/learning-streak.mjs";
import {validAdminRankingCommand,validAdminRankingResponse} from "../../src/lib/student-rankings.mjs";
import {validAdminBadgesCommand,validAdminBadgesResponse} from "../../src/lib/achievement-badges.mjs";
import {validAdminXPCommand,validAdminXPResponse} from "../../src/lib/experience-points.mjs";
import {validCurriculumCommand,validCurriculumResponse} from "../../src/lib/curriculum-management.mjs";
import {validAdminRecommendationsCommand,validAdminRecommendationsResponse} from "../../src/lib/learning-recommendations.mjs";
import {validAdminPerformanceCommand,validAdminPerformanceResponse} from "../../src/lib/performance-analytics.mjs";
import {validAdminPracticalCommand,validAdminPracticalResponse} from "../../src/lib/practical-assessment.mjs";
import {validAdminFinalCommand,validAdminFinalResponse} from "../../src/lib/final-assessment.mjs";
import {validAdminLearningCommand,validAdminLearningResponse} from "../../src/lib/admin-learning.mjs";
import {validAdminCheckinCommand,validAdminCheckinResponse} from "../../src/lib/admin-checkins.mjs";
import {validClassroomCommand,validClassroomResponse,classroomErrors} from "../../src/lib/admin-classroom.mjs";
import {validAdminAttendanceCommand,validAdminAttendanceResponse} from "../../src/lib/admin-attendance.mjs";
import {validAdminBookingCommand,validAdminBookingResponse} from "../../src/lib/admin-bookings.mjs";
import {validAdminMembershipCommand,validAdminMembershipResponse} from "../../src/lib/admin-memberships.mjs";
import {validAdminStudentCommand,validAdminStudentResponse} from "../../src/lib/admin-students.mjs";
// Transport-only local development relay. Never mounted in a production build.
import {validAdminOverview,validCombinedAdminOverview} from "../../src/lib/admin-overview.mjs";
const PATH="/api/dev/m1-admin/overview",URL="https://designerbestemread.wixstudio.com/my-site-1/_functions/bsrAdminOverview?rc=test-site";
const loopback=x=>["127.0.0.1","::1","::ffff:127.0.0.1"].includes(x);
const sessionCookie="bsr_qa_admin";
function adminToken(cookie){if(typeof cookie!=="string")return "";const values=cookie.split(";").map(s=>s.trim()).filter(s=>s.startsWith(sessionCookie+"="));if(values.length!==1)return "";const token=values[0].slice(sessionCookie.length+1);return /^[A-Za-z0-9_-]{43}$/.test(token)?token:"";}
export function localAdminRequestAllowed(req,host,allowSession=false){
 const p=req.socket?.localPort,h=req.headers??{},hosts=["127.0.0.1:"+p,"localhost:"+p];
 return (host===undefined||host==="localhost"||host==="127.0.0.1")&&req.url===PATH&&req.method==="POST"&&loopback(req.socket?.remoteAddress)&&loopback(req.socket?.localAddress)&&Number.isInteger(p)&&hosts.includes(h.host)&&h.origin==="http://"+h.host&&h["sec-fetch-site"]==="same-origin"&&!h.authorization&&(!h.cookie||allowSession)&&!h["x-bsr-admin-session"]&&!h["x-stem-combined-staff"]&&!Object.keys(h).some(k=>k==="forwarded"||k.startsWith("x-forwarded-")||k==="x-real-ip"||k==="cf-connecting-ip");
}
export function localAdminOverviewPlugin(_legacyKey,request=fetch){
 return {name:"m1-local-admin-overview",apply:"serve",configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   if(req.url?.split("?")[0]!==PATH)return next();
   const send=(status,body)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");res.end(JSON.stringify(body));};
   if(!localAdminRequestAllowed(req,server.config.server.host,true))return send(403,{ok:false,status:"ADMIN_LOCAL_REQUEST_REFUSED"});

   try{
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]??""))return send(400,{ok:false,status:"INVALID_INPUT"});
    let rawInput="";for await(const chunk of req){rawInput+=chunk.toString();if(Buffer.byteLength(rawInput)>4096)return send(400,{ok:false,status:"INVALID_INPUT"});}
    let input;try{input=JSON.parse(rawInput);}catch{return send(400,{ok:false,status:"INVALID_INPUT"});}
    const token=adminToken(req.headers.cookie);
    const login=input?.action==="admin-login",logout=input?.action==="admin-logout";
    const cookie=(value,age)=>res.setHeader("Set-Cookie",sessionCookie+"="+value+"; Path="+PATH+"; HttpOnly; SameSite=Strict; Max-Age="+age);
    if(login||logout){
     if(login&&(!input||Object.keys(input).length!==3||typeof input.username!=="string"||input.username.length>32||typeof input.password!=="string"||!input.password||input.password.length>128)||logout&&Object.keys(input).length!==1)return send(400,{ok:false,status:"INVALID_INPUT"});
     if(logout)cookie("",0);
     if(logout&&!token)return send(200,{ok:true,status:"ADMIN_SIGNED_OUT"});
     const r=await request(URL,{method:"POST",headers:{"Content-Type":"application/json",...(logout?{"x-bsr-admin-session":token}:{})},body:JSON.stringify(input),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
     const data=await r.json();
     if(logout){cookie("",0);return r.ok&&data?.ok===true&&data.status==="ADMIN_SIGNED_OUT"?send(200,{ok:true,status:"ADMIN_SIGNED_OUT"}):send(503,{ok:false,status:"ADMIN_LOGOUT_UNCONFIRMED"});}
     if(!r.ok){
      const status=r.status===429&&data?.status==="ADMIN_LOGIN_LIMIT"?"ADMIN_LOGIN_LIMIT":r.status===403&&data?.status==="ADMIN_CREDENTIALS_INVALID"?"ADMIN_CREDENTIALS_INVALID":r.status===403?"ADMIN_ACCESS_REQUIRED":r.status===503&&["ADMIN_CONFIG_REQUIRED","ADMIN_STORAGE_UNAVAILABLE","ADMIN_SESSION_UNCONFIRMED","ADMIN_AUTH_RUNTIME_UNAVAILABLE"].includes(data?.status)?data.status:"ADMIN_OVERVIEW_UNAVAILABLE";
      return send(r.status===429?429:r.status===403?403:503,{ok:false,status});
     }
     if(data?.ok!==true||data.status!=="ADMIN_SIGNED_IN"||Object.keys(data).length!==3||!/^[A-Za-z0-9_-]{43}$/.test(data.token))throw Error("INVALID_ADMIN_SESSION");
     cookie(data.token,14400);return send(200,{ok:true,status:"ADMIN_SIGNED_IN"});
    }
    if(!token)return send(403,{ok:false,status:"ADMIN_ACCESS_REQUIRED"});
    const checkoutDiagnostic=input&&typeof input==="object"&&!Array.isArray(input)&&Object.keys(input).length===2&&input.action==="hitpay-checkout-diagnostic"&&typeof input.reference==="string"&&/^p5-[a-f0-9]{32}$/.test(input.reference);
    const hitpayProbe=input&&typeof input==="object"&&!Array.isArray(input)&&Object.keys(input).length===1&&input.action==="hitpay-sandbox-probe";
    const overview=input&&typeof input==="object"&&!Array.isArray(input)&&Object.keys(input).length===0;
    const dashboard=input&&typeof input==="object"&&!Array.isArray(input)&&Object.keys(input).length===1&&input.action==="admin-dashboard-read";
    const membership=validAdminMembershipCommand(input),booking=validAdminBookingCommand(input),attendance=validAdminAttendanceCommand(input),checkin=validAdminCheckinCommand(input),classroom=validClassroomCommand(input),learning=validAdminLearningCommand(input),final=validAdminFinalCommand(input),practical=validAdminPracticalCommand(input),performance=validAdminPerformanceCommand(input),recommendations=validAdminRecommendationsCommand(input),curriculum=validCurriculumCommand(input),xp=validAdminXPCommand(input),badges=validAdminBadgesCommand(input),ranking=validAdminRankingCommand(input),streak=validAdminStreakCommand(input),challenges=validAdminChallengesCommand(input),rewards=validAdminLevelRewardsCommand(input),certificates=validAdminCertificatesCommand(input),notices=validAdminAcademicNoticesCommand(input),hours=validCentreHoursCommand(input),capacity=validCentreCapacityCommand(input),closures=validCentreClosureCommand(input),instructors=validInstructorCommand(input),equipment=validEquipmentCommand(input),centreAnalytics=validCentreAnalyticsCommand(input),payments=validAdminPaymentCommand(input),depositReview=validDepositReviewCommand(input),manual=validManualBookingCommand(input),recovery=validRecoveryCommand(input),activity=validActivityCommand(input),report=validReportCommand(input);
    if(!checkoutDiagnostic&&!hitpayProbe&&!overview&&!dashboard&&!membership&&!booking&&!attendance&&!checkin&&!classroom&&!learning&&!final&&!practical&&!performance&&!recommendations&&!curriculum&&!xp&&!badges&&!ranking&&!streak&&!challenges&&!rewards&&!certificates&&!notices&&!hours&&!capacity&&!closures&&!instructors&&!equipment&&!centreAnalytics&&!payments&&!depositReview&&!manual&&!recovery&&!activity&&!report&&!validAdminStudentCommand(input))return send(400,{ok:false,status:"INVALID_INPUT"});
    const r=await request(URL,{method:"POST",headers:{"Content-Type":"application/json","x-bsr-admin-session":token},body:JSON.stringify(input),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
    if(!r.ok){let status;try{status=(await r.json()).status;}catch{}const known=[...classroomErrors,"ADMIN_ACCESS_REQUIRED","DIRECTORY_CHANGED","STUDENT_NOT_FOUND","INVALID_INPUT","OVERVIEW_CHANGED","MEMBERSHIP_UNAVAILABLE","BOOKINGS_CHANGED","BOOKINGS_UNAVAILABLE","ATTENDANCE_CHANGED","ATTENDANCE_UNAVAILABLE","MEMBERSHIP_REQUIRED","INVALID_ATTENDANCE_TRANSITION","COMMIT_UNCONFIRMED","REQUEST_ID_CONFLICT","CHECKINS_CHANGED","CHECKIN_REFUSED","CHECKINS_UNAVAILABLE","LEARNING_CHANGED","LEARNING_UNAVAILABLE","CHECKIN_REQUIRED","LEARNING_ALREADY_AUTHORIZED","LEARNING_NOT_AUTHORIZED","FINAL_UNAVAILABLE","FINAL_CHANGED","FINAL_NOT_SUBMITTED","FINAL_ALREADY_GRADED","FINAL_ATTEMPT_NOT_FOUND","COURSEWORK_REQUIRED","PRACTICAL_UNAVAILABLE","PRACTICAL_CHANGED","PRACTICAL_NOT_FOUND","PRACTICAL_ALREADY_GRADED","BUILD_COMPLETION_REQUIRED","ANALYTICS_CHANGED","ANALYTICS_UNAVAILABLE","CURRICULUM_CHANGED","CURRICULUM_UNAVAILABLE","CURRICULUM_HISTORY_LIMIT","RANKING_UNAVAILABLE","RANKING_CHANGED","RANKING_COHORT_FULL","HOURS_CONFLICT","HOURS_CHANGED","HOURS_UNCONFIRMED","HOURS_UNAVAILABLE","CAPACITY_CONFLICT","CAPACITY_CHANGED","CAPACITY_UNCONFIRMED","CAPACITY_UNAVAILABLE","CLOSURE_CONFLICT","CLOSURES_CHANGED","CLOSURE_UNCONFIRMED","CLOSURES_UNAVAILABLE","CLOSURE_LIMIT","INSTRUCTORS_CHANGED","INSTRUCTORS_UNCONFIRMED","INSTRUCTORS_UNAVAILABLE","INSTRUCTOR_CONFLICT","INSTRUCTOR_NOT_FOUND","INSTRUCTOR_DUPLICATE","INSTRUCTOR_SLOT_OCCUPIED","INSTRUCTOR_UNAVAILABLE","INSTRUCTOR_LIMIT","EQUIPMENT_CHANGED","EQUIPMENT_UNCONFIRMED","EQUIPMENT_UNAVAILABLE","EQUIPMENT_CONFLICT","EQUIPMENT_LIMIT","ASSET_DUPLICATE","ASSET_UNAVAILABLE","ASSET_NOT_FOUND","CENTRE_ANALYTICS_CHANGED","CENTRE_ANALYTICS_UNAVAILABLE","PAYMENTS_UNAVAILABLE","PAYMENT_DIRECTORY_CHANGED","DEPOSIT_REVIEW_UNAVAILABLE","REFUND_ALREADY_REVIEWED","REFUND_NOT_REVIEWABLE","REFUND_REVIEW_LIMIT","REFUND_REVIEW_UNCONFIRMED","REFUND_REVIEW_CHANGED","REFUND_SETTLEMENT_PENDING","REFUND_EXECUTION_UNCONFIRMED","REFUND_EXECUTION_REQUIRED","REFUND_RECONCILIATION_REQUIRED","REFUND_RECEIPT_MISMATCH","FAMILY_LINK_REQUIRED","MANUAL_BOOKING_UNAVAILABLE","INVALID_SLOT","MEMBERSHIP_REQUIRED","DEPOSIT_REQUIRED","SLOT_FULL","OVERLAPPING_BOOKING","UPCOMING_LIMIT","REQUEST_ID_CONFLICT","COMMIT_UNCONFIRMED","BOOKING_BUSY","SCHEDULING_UNAVAILABLE","RESCHEDULE_CLOSED","SLOT_CHANGED","SAME_SLOT","NOT_AUTHORIZED","EXTENSION_NOT_RUNNING","EXTENSION_ALREADY_GRANTED","EXTENSION_CLOSED","EXTENSION_CHANGED","EXTENSION_UNAVAILABLE","RECOVERY_CHANGED","RECOVERY_UNAVAILABLE","RECOVERY_LIMIT","ACTIVITY_UNAVAILABLE","ACTIVITY_CHANGED","ACTIVITY_STUDENT_REQUIRED","REPORT_CHANGED","REPORT_UNAVAILABLE","REPORT_LIMIT"];return send(r.status===403?403:r.status===400?400:r.status===409?409:503,{ok:false,status:known.includes(status)?status:"ADMIN_OVERVIEW_UNAVAILABLE"});}
    const raw=await r.text();if(raw.length>65536)throw Error("INVALID_RESPONSE");const data=JSON.parse(raw);if(!(checkoutDiagnostic?validCheckoutDiagnostic(data):hitpayProbe?validHitPayProbe(data):overview?validAdminOverview(data):dashboard?validCombinedAdminOverview(data):membership?validAdminMembershipResponse(input,data):booking?validAdminBookingResponse(input,data):attendance?validAdminAttendanceResponse(input,data):checkin?validAdminCheckinResponse(input,data):classroom?validClassroomResponse(input,data):learning?validAdminLearningResponse(input,data):final?validAdminFinalResponse(input,data):practical?validAdminPracticalResponse(input,data):performance?validAdminPerformanceResponse(input,data):recommendations?validAdminRecommendationsResponse(input,data):curriculum?validCurriculumResponse(input,data):xp?validAdminXPResponse(input,data):badges?validAdminBadgesResponse(input,data):ranking?validAdminRankingResponse(input,data):streak?validAdminStreakResponse(input,data):challenges?validAdminChallengesResponse(input,data):rewards?validAdminLevelRewardsResponse(input,data):certificates?validAdminCertificatesResponse(input,data):notices?validAdminAcademicNoticesResponse(input,data):hours?validCentreHoursResponse(input,data):capacity?validCentreCapacityResponse(input,data):closures?validCentreClosureResponse(input,data):instructors?validInstructorResponse(input,data):equipment?validEquipmentResponse(input,data):centreAnalytics?validCentreAnalyticsResponse(input,data):payments?validAdminPaymentResponse(input,data):depositReview?validDepositReviewResponse(input,data):manual?validManualBookingResponse(input,data):recovery?validRecoveryResponse(input,data):activity?validActivityResponse(input,data):report?validReportResponse(input,data):validAdminStudentResponse(input,data)))throw Error("INVALID_RESPONSE");
    return send(200,data);
   }catch{return send(503,{ok:false,status:"ADMIN_OVERVIEW_UNAVAILABLE"});}
  });
 }};
}

export function validHitPayProbe(data){
 if(!data||Object.keys(data).length!==5||data.ok!==true||data.status!=="HITPAY_SANDBOX_PROBE")return false;
 const {credential,merchant,httpStatus}=data;
 if(credential==="ACCEPTED")return httpStatus===200&&["MATCH","MISMATCH","UNCONFIRMED"].includes(merchant);
 if(merchant!=="UNCONFIRMED")return false;
 if(["CONFIGURATION_REQUIRED","TRANSPORT_UNAVAILABLE"].includes(credential))return httpStatus===null;
 if(credential==="ACCESS_REJECTED")return [401,403].includes(httpStatus);
 if(credential==="RESPONSE_UNCONFIRMED")return httpStatus===200;
 return credential==="HTTP_ERROR"&&(httpStatus===null||Number.isInteger(httpStatus)&&httpStatus>=100&&httpStatus<=599&&![200,401,403].includes(httpStatus));
}

export function validCheckoutDiagnostic(data){
 return !!data&&Object.keys(data).length===4&&data.ok===true&&data.status==="HITPAY_CHECKOUT_DIAGNOSTIC"&&["CONFIG_REQUIRED","SEARCH_TRANSPORT_ERROR","SEARCH_HTTP_ERROR","SEARCH_FORMAT_ERROR","SEARCH_INCOMPLETE","NO_EXACT_MATCH","MULTIPLE_MATCHES","DETAIL_TRANSPORT_ERROR","DETAIL_HTTP_ERROR","DETAIL_FORMAT_ERROR","DETAIL_MISMATCH","MERCHANT_UNCONFIRMED","CHECKOUT_TERMINAL","CHECKOUT_EXPIRED_HISTORY_UNCONFIRMED","CHECKOUT_EXPIRED_HISTORY_NONEMPTY","CHECKOUT_EXPIRED_UNPAID_CONFIRMED","CHECKOUT_FAILED_HISTORY_UNCONFIRMED","CHECKOUT_FAILED_HISTORY_NONEMPTY","CHECKOUT_FAILED_UNPAID_CONFIRMED","CHECKOUT_CANCELED_HISTORY_UNCONFIRMED","CHECKOUT_CANCELED_HISTORY_NONEMPTY","CHECKOUT_CANCELED_UNPAID_CONFIRMED","CHECKOUT_INACTIVE_HISTORY_UNCONFIRMED","CHECKOUT_INACTIVE_HISTORY_NONEMPTY","CHECKOUT_INACTIVE_UNPAID_CONFIRMED","CHECKOUT_URL_UNCONFIRMED","CHECKOUT_URL_MISSING","CHECKOUT_URL_NOT_STRING","CHECKOUT_URL_EMPTY","CHECKOUT_URL_TOO_LONG","CHECKOUT_URL_SCHEME_UNEXPECTED","CHECKOUT_URL_LIVE_ORIGIN_REFUSED","CHECKOUT_URL_ALTERNATE_SANDBOX_ORIGIN","CHECKOUT_URL_SANDBOX_ORIGIN_UNCONFIRMED","CHECKOUT_URL_PATH_UNEXPECTED","CHECKOUT_URL_PATH_FORMAT_UNCONFIRMED","REPEAT_SETTING_UNCONFIRMED","MATCH_COMPLETED","MATCH_PENDING","PAYMENT_EVIDENCE_UNCONFIRMED"].includes(data.finding)&&(data.httpStatus===null||Number.isInteger(data.httpStatus)&&data.httpStatus>=100&&data.httpStatus<=599);
}
