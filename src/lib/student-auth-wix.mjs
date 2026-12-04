import {measureLocalRequest} from "./local-performance.mjs";
import {RETRYABLE_DISPLAY_ACTIONS,retryDisplayRead} from "./display-read-retry.mjs";
import {createSecondaryReadQueue} from "./secondary-read-queue.mjs";
import {createDisplayReadCache,affectedDisplayActions,createDisplaySingleFlight,affectedFlightActions} from "./display-read-cache.mjs";
import {validAvailabilityClosures} from "./centre-closures.mjs";
import {validCapacityWeek} from "./centre-capacity.mjs";
import {validOperatingWeek} from "./centre-hours.mjs";
import {validNotificationCentre} from "./notification-centre.mjs";
import {validAcademicNotices} from "./academic-notices.mjs";
import {validCertificates} from "./digital-certificates.mjs";
import {validLevelRewards} from "./level-rewards.mjs";
import {validChallenges} from "./learning-challenges.mjs";
import {validStreak} from "./learning-streak.mjs";
import {validRankingStatus,validRankings} from "./student-rankings.mjs";
import {validBadges} from "./achievement-badges.mjs";
import {validXP} from "./experience-points.mjs";
import {validRecommendations} from "./learning-recommendations.mjs";
import {validPerformance} from "./performance-analytics.mjs";
import {validStudentPracticalResponse} from "./practical-assessment.mjs";
import {validStudentFinalResponse} from "./final-assessment.mjs";
import {validLabOverview} from "./lab-overview.mjs";
import {validLevelProgress} from "./level-progression.mjs";
// M1.1: direct Wix transport, not a same-origin business proxy.
export const STUDENT_AUTH_URL="https://designerbestemread.wixstudio.com/my-site-1/_functions/bsrStudentAuth?rc=test-site";
const key="bsr.m1.student-session.v1";
const nicknameKey="bsr.s2.student-session.v1";
// Shared across transport instances in the same document. Invalidates pending responses on logout.
const nicknameEpoch=new WeakMap();
const epoch=storage=>nicknameEpoch.get(storage)??0;
// One-use in-memory display handoff; never persisted or used as mutation authority.
const labHandoffs=new WeakMap();
export function consumeLabHandoff(storage){
 const h=labHandoffs.get(storage);labHandoffs.delete(storage);
 if(!h)return null;
 try{const live=load(storage,nicknameKey),now=performance.now();
  if(live.student!==h.student||live.proof||epoch(storage)!==h.epoch||now<h.received||now-h.received>10000||now>=h.deadline)return null;
  return {snapshot:h.snapshot,deadline:h.deadline};
 }catch{return null;}
}
const nicknameActions=new Set(["nickname-booking-create","nickname-booking-cancel","nickname-booking-reschedule","nickname-waitlist-view","nickname-waitlist-join","nickname-waitlist-accept","nickname-waitlist-decline","nickname-notification-centre","nickname-notification-read","nickname-notification-read-all","nickname-notification-preference","nickname-academic-notices","nickname-certificates","nickname-level-rewards","nickname-challenges","nickname-streak","nickname-ranking-status","nickname-ranking-opt-in","nickname-rankings","nickname-academic-summary","nickname-badges","nickname-xp","nickname-recommendations","nickname-performance","nickname-practical-status","nickname-practical-submit","nickname-final-status","nickname-final-start","nickname-final-submit","nickname-project-access","nickname-level-progress","nickname-lab-overview","nickname-learning-status","nickname-learning-start","nickname-classroom-join","nickname-checkin-redeem","nickname-checkin-status","nickname-checkin-manual-claim","nickname-booking-history","nickname-booking-upcoming","nickname-booking-availability","nickname-membership-history","nickname-membership-status","register","nickname-login","nickname-status","nickname-logout","nickname-dashboard-read","nickname-progress-read","nickname-progress-save","nickname-course-select","nickname-quiz-start","nickname-quiz-submit"]);
const actions=new Set(["nickname-booking-create","nickname-booking-cancel","nickname-booking-reschedule","nickname-waitlist-view","nickname-waitlist-join","nickname-waitlist-accept","nickname-waitlist-decline","nickname-notification-centre","nickname-notification-read","nickname-notification-read-all","nickname-notification-preference","nickname-academic-notices","nickname-certificates","nickname-level-rewards","nickname-challenges","nickname-streak","nickname-ranking-status","nickname-ranking-opt-in","nickname-rankings","nickname-academic-summary","nickname-badges","nickname-xp","nickname-recommendations","nickname-performance","nickname-practical-status","nickname-practical-submit","nickname-final-status","nickname-final-start","nickname-final-submit","nickname-project-access","nickname-level-progress","nickname-lab-overview","nickname-learning-status","nickname-learning-start","nickname-classroom-join","nickname-checkin-redeem","nickname-checkin-status","nickname-checkin-manual-claim","nickname-booking-history","nickname-booking-upcoming","nickname-booking-availability","nickname-membership-history","nickname-membership-status","nickname-quiz-start","nickname-quiz-submit","nickname-progress-save","nickname-course-select","nickname-dashboard-read","nickname-progress-read","nickname-login","nickname-status","nickname-logout","register","request","verify","list","sign-in","status","logout","progress-save","progress-read"]);
const token=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{43}$/.test(v);
const invalid=()=>({ok:false,status:"AUTH_UNAVAILABLE"});
function endpoint(raw){
 const url=new URL(raw);
 if(url.origin!=="https://designerbestemread.wixstudio.com"||!["/my-site-1/_functions/bsrStudentAuth","/my-site-1/_functions-dev/bsrStudentAuth"].includes(url.pathname)||url.username||url.password||url.hash)throw Error("INVALID_ENDPOINT");
 // M1 is a test-site integration only; never fall back to the live site.
 if(url.pathname!=="/my-site-1/_functions/bsrStudentAuth"||[...url.searchParams.keys()].length!==1||url.searchParams.get("rc")!=="test-site")throw Error("INVALID_ENDPOINT");
 return url.href;
}
const empty=()=>({student:"",proof:""});
function load(storage,storageKey=key){
 const raw=storage.getItem(storageKey);
 if(!raw)return empty();
 try{const s=JSON.parse(raw);return {student:token(s?.student)?s.student:"",proof:token(s?.proof)?s.proof:""};}catch{return empty();}
}
// PF14.5: same-tab coordination, not server-side priority or authorization.
const secondaryQueuesByStorage=new WeakMap();
function secondaryQueue(storage){
 let queue=secondaryQueuesByStorage.get(storage);
 if(!queue){queue=createSecondaryReadQueue();secondaryQueuesByStorage.set(storage,queue);}
 return queue;
}
const criticalStudentActions=new Set([
 "register","request","verify","list","sign-in","status","logout","nickname-login","nickname-status","nickname-logout",
 "nickname-booking-create","nickname-booking-cancel","nickname-booking-reschedule","nickname-booking-availability","nickname-booking-upcoming","nickname-waitlist-join","nickname-waitlist-accept","nickname-waitlist-decline",
 "nickname-classroom-join","nickname-checkin-redeem","nickname-checkin-status","nickname-checkin-manual-claim",
 "nickname-learning-status","nickname-learning-start","nickname-project-access","nickname-lab-overview","nickname-course-select","nickname-membership-status",
 "nickname-quiz-start","nickname-quiz-submit","nickname-practical-submit","nickname-final-start","nickname-final-submit","nickname-progress-save","progress-save"
]);
// LS9.4: bounded budgets for the measured slow Wix scheduling/admission paths.
export function studentRequestTimeoutMs(action){
 if(action==="nickname-classroom-join"||/^nickname-(?:booking-(?:create|cancel|reschedule)|waitlist-(?:join|accept|decline))$/.test(action))return 45000;
 if(["nickname-lab-overview","nickname-project-access","nickname-checkin-status"].includes(action))return 30000;
 return 15000;
}
export function createDirectStudentAuth({storage,request=fetch,url=STUDENT_AUTH_URL}){
 const target=endpoint(url);
 const send=(action,body,session,signal=AbortSignal.timeout(studentRequestTimeoutMs(action)))=>measureLocalRequest(action,()=>request(target,{method:"POST",mode:"cors",credentials:"omit",cache:"no-store",redirect:"error",signal,headers:{"Content-Type":"application/json",...(session.student?{Authorization:"Bearer "+session.student}:{}),...(session.proof?{"X-BSR-Student-Proof":session.proof}:{})},body:JSON.stringify({...body,action})}));
 // Only opaque, short-lived tokens in the current browser tab; never PINs, OTPs, or localStorage.
 function save(s,storageKey){if(s.student||s.proof)storage.setItem(storageKey,JSON.stringify(s));else storage.removeItem(storageKey);}
 return async function auth(action,body,expectedStudent,stillRequested=()=>true){
  if(!actions.has(action))return invalid();
  const bookingOperation=/^nickname-(?:booking|waitlist)-/.test(action);
  const labOperation=["nickname-lab-overview","nickname-project-access","nickname-classroom-join"].includes(action);
  const unavailable=code=>bookingOperation?{ok:false,status:code}:labOperation?{ok:false,status:code==="BOOKING_TIMEOUT"?"LAB_TIMEOUT":code==="BOOKING_NETWORK_ERROR"?"LAB_NETWORK_ERROR":code==="BOOKING_SESSION_CHANGED"?"STUDENT_AUTH_REQUIRED":"AUTH_UNAVAILABLE"}:invalid();
  let stage="session",releaseCritical;
  try{
   if(criticalStudentActions.has(action))releaseCritical=secondaryQueue(storage).beginCritical();
   const storageKey=nicknameActions.has(action)?nicknameKey:key;
   const previous=load(storage,storageKey);
   if(action==="nickname-logout"){
    nicknameEpoch.set(storage,epoch(storage)+1);
    // Clear local authority before any network operation; never restore it after a failed logout.
    save(empty(),storageKey);
    try{const r=await send(action,{},previous),data=await r.json();if(r.ok&&data?.ok===true&&data.status==="SIGNED_OUT")return {ok:true,status:"SIGNED_OUT"};}catch{}
    return {ok:false,status:"LOGOUT_UNCONFIRMED"};
   }
   const started=epoch(storage);
   if((["nickname-notification-centre","nickname-notification-read","nickname-notification-read-all","nickname-notification-preference"].includes(action)||action==="nickname-academic-notices"||action==="nickname-certificates"||action==="nickname-level-rewards"||action==="nickname-challenges"||action==="nickname-streak"||["nickname-ranking-status","nickname-ranking-opt-in","nickname-rankings"].includes(action)||action==="nickname-academic-summary"||action==="nickname-badges"||action==="nickname-xp"||action==="nickname-recommendations"||action==="nickname-performance"||["nickname-practical-status","nickname-practical-submit"].includes(action)||["nickname-final-status","nickname-final-start","nickname-final-submit"].includes(action)||action==="nickname-project-access"||action==="nickname-level-progress"||action==="nickname-lab-overview"||action==="nickname-learning-status"||action==="nickname-learning-start"||action==="nickname-classroom-join"||action==="nickname-checkin-redeem"||action==="nickname-checkin-status"||action==="nickname-checkin-manual-claim"||["nickname-booking-create","nickname-booking-cancel","nickname-booking-reschedule","nickname-waitlist-view","nickname-waitlist-join","nickname-waitlist-accept","nickname-waitlist-decline"].includes(action)||action==="nickname-booking-history"||action==="nickname-booking-upcoming"||action==="nickname-booking-availability"||action==="nickname-membership-history"||action==="nickname-membership-status"||action==="progress-save"||action==="progress-read"||action==="nickname-dashboard-read"||action==="nickname-progress-read"||action==="nickname-progress-save"||action==="nickname-course-select"||action==="nickname-quiz-start"||action==="nickname-quiz-submit")&&(!previous.student||previous.student!==expectedStudent||previous.proof))return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   stage="request";
   const result=RETRYABLE_DISPLAY_ACTIONS.includes(action)?await retryDisplayRead({signal:AbortSignal.timeout(15000),current:()=>{const live=load(storage,storageKey);return stillRequested()&&epoch(storage)===started&&live.student===previous.student&&live.proof===previous.proof;},send:signal=>send(action,body,previous,signal)}):await send(action,body,previous);
   stage="response";
   const data=await result.json();
   if(typeof data?.ok!=="boolean"||typeof data.status!=="string"||result.ok!==data.ok)return unavailable("BOOKING_INVALID_RESPONSE");
   stage="session";
   if(storageKey===nicknameKey&&started!==epoch(storage)){
    // A delayed successful login must not recreate a signed-out browser session.
    if(action==="nickname-login"&&data.ok&&token(data.studentToken)){try{await send("nickname-logout",{},{student:data.studentToken,proof:""});}catch{}}
    return invalid();
   }
   const current=load(storage,storageKey);
   if(current.student!==previous.student||current.proof!==previous.proof)return invalid();
   if(!data.ok){
    // A server-confirmed expired/revoked session must not keep access to private views.
    // Never clear a replacement session, and never treat a network failure as revocation.
    if(storageKey===nicknameKey&&result.status===401&&data.status==="STUDENT_AUTH_REQUIRED"&&current.student){
     nicknameEpoch.set(storage,epoch(storage)+1);
     save(empty(),storageKey);
     if(typeof window!=="undefined"&&window.sessionStorage===storage)window.dispatchEvent(new Event("bsr-s2-session-changed"));
    }
    // Only a definitive legacy route refusal permits the read-only dashboard fallback.
    if(action==="nickname-dashboard-read"&&result.status===400&&data.status==="SIGN_IN_REFUSED")return {ok:false,status:"DASHBOARD_ROUTE_UNAVAILABLE"};
    if(action==="nickname-academic-summary"&&result.status===400&&data.status==="SIGN_IN_REFUSED")return {ok:false,status:"ACADEMIC_SUMMARY_ROUTE_UNAVAILABLE"};
    // The deployed legacy dispatcher refuses unknown booking actions before any write.
    // Preserve session state: this response is not proof of an expired student session.
    if(result.status===400&&data.status==="SIGN_IN_REFUSED"&&["nickname-booking-create","nickname-booking-reschedule","nickname-booking-cancel","nickname-waitlist-view","nickname-waitlist-join","nickname-waitlist-accept","nickname-waitlist-decline"].includes(action))return {ok:false,status:"BOOKING_ROUTE_UNAVAILABLE"};
    return {ok:false,status:data.status};
   }
   stage="receipt";
   if(action==="register"){if(data.status!=="REGISTERED")return invalid();}
   else if(action==="verify"){
    if(data.status!=="EMAIL_VERIFIED"||!token(data.proofToken))return invalid();
    save({proof:data.proofToken,student:""},storageKey);
   }else if(action==="sign-in"||action==="nickname-login"){
    if(data.status!=="VERIFIED"||!token(data.studentToken))return invalid();
    save({student:data.studentToken,proof:""},storageKey);
   }else if(action==="logout"||action==="nickname-logout"){
    if(data.status!=="SIGNED_OUT")return invalid();
    save(empty(),storageKey);
   }else if(["nickname-notification-centre","nickname-notification-read","nickname-notification-read-all","nickname-notification-preference"].includes(action)){
 if(data.status!=="STUDENT_NOTIFICATION_CENTRE"||Object.keys(data).length!==3||!validNotificationCentre(data.centre))return invalid();
 if(action==="nickname-notification-preference"&&data.centre.preferences[body.category]!==body.enabled)return invalid();
 if(action==="nickname-notification-read"&&!data.centre.items.some(n=>n.id===body.id&&n.read))return invalid();
 if(action==="nickname-notification-read-all"&&data.centre.unread!==0)return invalid();
 return {ok:true,status:data.status,centre:data.centre};
 }else if(action==="nickname-academic-notices"){
 if(data.status!=="STUDENT_ACADEMIC_NOTICES"||Object.keys(data).length!==3||!validAcademicNotices(data.notices))return invalid();
 return {ok:true,status:data.status,notices:data.notices};
 }else if(action==="nickname-certificates"){
 if(data.status!=="STUDENT_CERTIFICATES"||Object.keys(data).length!==3||!validCertificates(data.certificates))return invalid();
 return {ok:true,status:data.status,certificates:data.certificates};
 }else if(action==="nickname-level-rewards"){
 if(data.status!=="STUDENT_LEVEL_REWARDS"||Object.keys(data).length!==3||!validLevelRewards(data.rewards))return invalid();
 return {ok:true,status:data.status,rewards:data.rewards};
 }else if(action==="nickname-challenges"){
 if(data.status!=="STUDENT_CHALLENGES"||Object.keys(data).length!==3||!validChallenges(data.challenges))return invalid();
 return {ok:true,status:data.status,challenges:data.challenges};
 }else if(action==="nickname-streak"){
 if(data.status!=="STUDENT_STREAK"||Object.keys(data).length!==3||!validStreak(data.streak))return invalid();
 return {ok:true,status:data.status,streak:data.streak};
 }else if(action==="nickname-ranking-status"||action==="nickname-ranking-opt-in"){
 if(!validRankingStatus(data))return invalid();return {ok:true,status:data.status,rankingStatus:{approved:data.approved,optedIn:data.optedIn}};
 }else if(action==="nickname-rankings"){
 if(!validRankings(data))return invalid();return {ok:true,status:data.status,rankings:{scope:data.scope,observedAt:data.observedAt,entries:data.entries,ownNickname:data.ownNickname}};
 }else if(action==="nickname-badges"){
 if(data.status!=="STUDENT_BADGES"||Object.keys(data).length!==3||!validBadges(data.badges))return invalid();
 return {ok:true,status:data.status,badges:data.badges};
 }else if(action==="nickname-academic-summary"){
 if(data.status!=="ACADEMIC_SUMMARY"||Object.keys(data).length!==6||!validXP(data.xp)||!validBadges(data.badges)||!validPerformance(data.analytics)||!validRecommendations(data.recommendations))return invalid();
 return {ok:true,status:data.status,xp:data.xp,badges:data.badges,analytics:data.analytics,recommendations:data.recommendations};
 }else if(action==="nickname-xp"){
 if(data.status!=="STUDENT_XP"||Object.keys(data).length!==3||!validXP(data.xp))return invalid();
 return {ok:true,status:data.status,xp:data.xp};
 }else if(action==="nickname-recommendations"){
 if(data.status!=="STUDENT_RECOMMENDATIONS"||Object.keys(data).length!==3||!validRecommendations(data.recommendations))return invalid();
 return {ok:true,status:data.status,recommendations:data.recommendations};
 }else if(action==="nickname-performance"){
 if(data.status!=="STUDENT_PERFORMANCE"||Object.keys(data).length!==3||!validPerformance(data.analytics))return invalid();
 return {ok:true,status:data.status,analytics:data.analytics};
 }else if(["nickname-practical-status","nickname-practical-submit"].includes(action)){
    if(!validStudentPracticalResponse(body,data))return invalid();
    return {ok:true,status:data.status,practicalAttempt:data.attempt};
   }else if(["nickname-final-status","nickname-final-start","nickname-final-submit"].includes(action)){
    if(!validStudentFinalResponse(body,data))return invalid();
    if(action==="nickname-final-submit"&&data.attempt?.attemptId!==body?.attemptId)return invalid();
    return {ok:true,status:data.status,observedAt:data.observedAt,finalAttempt:data.attempt};
   }else if(action==="nickname-project-access"){
    if(data.status!=="PROJECT_ACCESS_GRANTED")return invalid();
    if(body?.includeDeadline===true){
     if(Object.keys(data).length!==4||!Number.isSafeInteger(data.observedAt)||data.observedAt<=0||!Number.isSafeInteger(data.endsAt)||data.endsAt<=data.observedAt||data.endsAt-data.observedAt>7200000)return invalid();
     return {ok:true,status:data.status,observedAt:data.observedAt,endsAt:data.endsAt};
    }
    if(Object.keys(data).length!==2)return invalid();
    return {ok:true,status:data.status};
   }else if(action==="nickname-lab-overview"){
    if(!validLabOverview(data))return invalid();return {ok:true,status:data.status,labOverview:data};
   }else if(action==="nickname-level-progress"){
    if(data.status!=="LEVEL_PROGRESS"||Object.keys(data).length!==3||!validLevelProgress(data.progression))return invalid();
    return {ok:true,status:data.status,progression:data.progression};
   }else if(action==="nickname-learning-status"||action==="nickname-learning-start"){
    if(Object.keys(data).length!==4||!["LEARNING_READY","LEARNING_RUNNING"].includes(data.status)||!Number.isSafeInteger(data.observedAt)||data.observedAt<=0||!(data.status==="LEARNING_READY"?data.endsAt===null:Number.isSafeInteger(data.endsAt)&&data.endsAt>data.observedAt&&data.endsAt-data.observedAt<=7200000))return invalid();
    return {ok:true,status:data.status,observedAt:data.observedAt,endsAt:data.endsAt};
   }else if(action==="nickname-classroom-join"){
     if(data.status!=="CHECKED_IN"||Object.keys(data).length!==(Object.hasOwn(data,"labOverview")?5:4)||Object.hasOwn(data,"labOverview")&&(!body.includeLab||!validLabOverview(data.labOverview)||data.labOverview.endsAt>data.validUntil)||typeof data.bookingId!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(data.bookingId)||!Number.isSafeInteger(data.validUntil)||data.validUntil<=0)return invalid();
     return {ok:true,status:data.status,validUntil:data.validUntil,...(data.labOverview?{labOverview:data.labOverview}:{})};
    }else if(action==="nickname-checkin-redeem"||action==="nickname-checkin-manual-claim"){
    if(data.status!=="CHECKED_IN"||Object.keys(data).length!==4||data.bookingId!==body?.bookingId||!Number.isSafeInteger(data.validUntil)||data.validUntil<=0)return invalid();
    return {ok:true,status:data.status,validUntil:data.validUntil};
   }else if(action==="nickname-checkin-status"){
    const p=data.pass;if(data.status!=="CHECKIN_STATUS"||Object.keys(data).length!==3||!(p===null||p&&Object.keys(p).length===3&&[p.bookingId,p.revision].every(v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(v))&&Number.isSafeInteger(p.validUntil)&&p.validUntil>0))return invalid();
    return {ok:true,status:data.status,pass:p};
   }else if(["nickname-booking-create","nickname-booking-cancel","nickname-booking-reschedule"].includes(action)){
    const b=data.booking, cancel=action==="nickname-booking-cancel", move=action==="nickname-booking-reschedule";
    const expected=cancel?"BOOKING_CANCELLED":move?"BOOKING_RESCHEDULED":"BOOKING_CREATED";
    if(![expected,"ALREADY_COMMITTED"].includes(data.status)||Object.keys(data).length!==3||!b||Object.keys(b).length!==6||typeof b.bookingId!=="string"||!/^[A-Za-z0-9_-]{16,128}$/.test(b.bookingId)||b.activity!=="robotics"||typeof b.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.day)||!Number.isSafeInteger(b.startAt)||b.startAt<=0||b.endAt!==b.startAt+3600000||b.endAt>=8640000000000000)return unavailable("BOOKING_INVALID_RECEIPT");
    const date=new Date(b.startAt+28800000);
    if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==b.day||date.getUTCMinutes()||date.getUTCSeconds()||date.getUTCMilliseconds()||![10,11,13,14,15,16,17,19,20,21].includes(date.getUTCHours()))return unavailable("BOOKING_INVALID_RECEIPT");
    if(cancel?(b.bookingId!==body.bookingId||b.bookingStatus!=="cancelled"):(b.day!==body.day||date.getUTCHours()!==body.hour||(move&&b.bookingId===body.bookingId)||!["booked","cancelled","attended","no-show","excused","checked-out","held-unpaid"].includes(b.bookingStatus)))return unavailable("BOOKING_INVALID_RECEIPT");
    return {ok:true,status:data.status,booking:b};
   }else if(["nickname-waitlist-view","nickname-waitlist-join","nickname-waitlist-accept","nickname-waitlist-decline"].includes(action)){
    if(!["WAITLIST_READY","JOINED","ALREADY_JOINED","ALREADY_COMMITTED","ACCEPTED","DECLINED"].includes(data.status)||Object.keys(data).length!==3||!validWaitlist(data.waitlist))return unavailable("BOOKING_INVALID_RECEIPT");
    return {ok:true,status:data.status,waitlist:data.waitlist};
   }else if(action==="nickname-booking-history"){
    if(data.status!=="BOOKING_HISTORY"||Object.keys(data).length!==3||!validBookingHistory(data.history))return unavailable("BOOKING_INVALID_RECEIPT");
    return {ok:true,status:data.status,bookingHistory:data.history};
   }else if(action==="nickname-booking-upcoming"){
    if(data.status!=="UPCOMING_BOOKINGS"||Object.keys(data).length!==3||!validUpcomingBookings(data.bookings))return unavailable("BOOKING_INVALID_RECEIPT");
    return {ok:true,status:data.status,bookings:data.bookings};
   }else if(action==="nickname-booking-availability"){
    if(data.status!=="BOOKING_AVAILABILITY"||Object.keys(data).length!==3||!validBookingAvailability(data.availability))return unavailable("BOOKING_INVALID_RECEIPT");
    return {ok:true,status:data.status,availability:data.availability};
   }else if(action==="nickname-membership-history"){
    if(data.status!=="MEMBERSHIP_HISTORY"||Object.keys(data).length!==3||!validMembershipHistory(data.history))return invalid();
    return {ok:true,status:data.status,history:data.history};
   }else if(action==="nickname-membership-status"){
    if(data.status!=="MEMBERSHIP_STATUS"||Object.keys(data).length!==3||!validMembershipSnapshot(data.membership))return invalid();
    return {ok:true,status:data.status,membership:data.membership};
   }else if(action==="nickname-dashboard-read"){
    if(data.status!=="DASHBOARD_LOADED"||Object.keys(data).length!==6||!validProgressSnapshot(data)||!(data.membershipStatus==="ready"&&validMembershipSnapshot(data.membership)||data.membershipStatus==="unavailable"&&data.membership===null))return invalid();
    return {ok:true,status:data.status,student:data.student,courses:data.courses,membershipStatus:data.membershipStatus,...(data.membershipStatus==="ready"?{membership:data.membership}:{})};
   }else if(action==="progress-read"||action==="nickname-progress-read"){
    if(data.status!=="PROGRESS_LOADED"||!validProgressSnapshot(data))return invalid();
    return {ok:true,status:data.status,student:data.student,courses:data.courses};
   }else if(action==="progress-save"||action==="nickname-progress-save"){
    if(data.status!=="PROGRESS_SAVED")return invalid();
   }else if(action==="nickname-quiz-start"){
    if(data.status!=="QUIZ_STARTED"||data.attemptId!==body?.attemptId||!validQuizQuestions(data.questions)||data.questions.some(q=>Object.hasOwn(q,"correctIndex")||Object.hasOwn(q,"explanation")))return invalid();
    return {ok:true,status:data.status,attemptId:data.attemptId,questions:data.questions};
   }else if(action==="nickname-quiz-submit"){
    if(data.status!=="QUIZ_SAVED"||data.attemptId!==body?.attemptId||!validQuizResult(data.result,body?.answers))return invalid();
    return {ok:true,status:data.status,attemptId:data.attemptId,result:data.result};
   }else if(action==="nickname-course-select"){
    if(data.status!=="PROGRESS_READY"||data.course!==body?.course)return invalid();
   }else if(action==="status"||action==="nickname-status"){
    if(data.status==="NOT_VERIFIED"){if(current.student)save({...current,student:""},storageKey);}
    else if(data.status!=="VERIFIED"||!previous.student||typeof data.student?.id!=="string"||!data.student.id||typeof data.student?.name!=="string")return invalid();
   }else if(action==="list"&&(!Array.isArray(data.students)||data.students.some(s=>typeof s?.id!=="string"||typeof s?.name!=="string")))return invalid();
   // Do not expose the proof/session bearer tokens to React components.
   return {ok:true,status:data.status,...((action==="status"||action==="nickname-status")&&data.status==="VERIFIED"?{student:{id:data.student.id,name:data.student.name}}:{}),...(action==="list"?{students:data.students.map(s=>({id:s.id,name:s.name}))}:{})};
  }catch(error){return unavailable(error?.name==="TimeoutError"||error?.name==="AbortError"?"BOOKING_TIMEOUT":stage==="request"?"BOOKING_NETWORK_ERROR":stage==="response"?"BOOKING_INVALID_RESPONSE":stage==="receipt"?"BOOKING_INVALID_RECEIPT":"BOOKING_SESSION_CHANGED");}finally{releaseCritical?.();}
 };
}

// Capture the current student session once for a mounted activity. Old pages cannot save into a new account.
export function captureProgressWriter(options){
 try{
  const session=load(options.storage);if(!session.student||session.proof)return null;
  const auth=createDirectStudentAuth(options);
  return event=>auth("progress-save",{course:"robot",event},session.student);
 }catch{return null;}
}

const ids=v=>Array.isArray(v)&&v.every(x=>typeof x==="string"&&x.length>0&&x.length<=128)&&new Set(v).size===v.length;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const activityTime=v=>v===null||(Number.isSafeInteger(v)&&v>0);
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
function validProgressSnapshot(data){
 if(typeof data.student?.id!=="string"||!/^qa-j2-[a-f0-9]{64}$/.test(data.student.id)||typeof data.student.name!=="string"||!Array.isArray(data.courses)||data.courses.length!==2||new Set(data.courses.map(c=>c?.course)).size!==2)return false;
 return data.courses.every(c=>{
  if(!c||!["robot","drone"].includes(c.course)||c.available!==(c.course==="robot")||!count(c.totalLessons)||!count(c.totalProjects)||!ids(c.completedLessonIds)||!ids(c.completedProjectIds)||c.completedLessonIds.length>c.totalLessons||c.completedProjectIds.length>c.totalProjects||typeof c.currentLessonId!=="string"||c.currentLessonId.length>128||!activityTime(c.lastActivityAt)||!Array.isArray(c.quizResults)||c.quizResults.length>1000)return false;
  if(c.resumeActivity!=null){const v=c.resumeActivity;if(c.course!=="robot"||typeof v!=="object"||Array.isArray(v)||!(Object.keys(v).length===3&&["projectId","mode","kind"].every(k=>Object.hasOwn(v,k))||Object.keys(v).length===4&&["projectId","mode","kind","position"].every(k=>Object.hasOwn(v,k))&&v.kind==="visit"&&Number.isSafeInteger(v.position)&&v.position>=1&&v.position<=10000)||v.projectId!==c.currentLessonId||!["visit","finish"].includes(v.kind)||!["learning","building"].includes(v.mode))return false;}
  if(c.completionTimes!==undefined){const t=c.completionTimes,allowed=new Set([...c.completedLessonIds.map(id=>"learning:"+id),...c.completedProjectIds.map(id=>"building:"+id)]);if(!t||typeof t!=="object"||Array.isArray(t)||Object.entries(t).some(([k,v])=>!allowed.has(k)||!Number.isSafeInteger(v)||v<=0))return false;}
  if(!c.available)return c.totalLessons===0&&c.totalProjects===0&&c.quizResults.length===0&&c.currentLessonId===""&&c.completionPercent===null;
  const n=c.totalLessons+c.totalProjects;
  return n>0&&c.completionPercent===Math.round(100*(c.completedLessonIds.length+c.completedProjectIds.length)/n)&&new Set(c.quizResults.map(q=>q?.attemptId)).size===c.quizResults.length&&c.quizResults.every(q=>q&&uuid(q.attemptId)&&typeof q.projectId==="string"&&q.projectId.length>0&&q.projectId.length<=128&&Number.isInteger(q.score)&&q.score>=0&&q.score<=5&&q.total===5&&q.scorePercent===q.score*20&&((q.verification==="client-reported"&&q.status===(q.score>=4?"reported-pass":"reported-retry"))||(q.verification==="server-verified"&&q.status===(q.score>=4?"passed":"failed")))&&Number.isSafeInteger(q.submittedAt)&&q.submittedAt>0);
 });
}
export function captureProgressReader(options){
 try{const s=load(options.storage);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return ()=>auth("progress-read",{},s.student);}catch{return null;}
}

// S4 dashboard uses only the new nickname identity; never fall back to an older parent-OTP account.
export function captureNicknameProgressReader(options){
 try{
  const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;
  const started=epoch(options.storage),auth=createDirectStudentAuth(options);
  const isCurrent=()=>{try{const current=load(options.storage,nicknameKey);return epoch(options.storage)===started&&current.student===s.student&&!current.proof;}catch{return false;}};
  // The closure exposes no bearer token; it only confirms the captured local session still matches.
  return Object.assign(()=>isCurrent()?auth("nickname-progress-read",{},s.student):Promise.resolve({ok:false,status:"STUDENT_AUTH_REQUIRED"}),{isCurrent});
 }catch{return null;}
}

// PF7.2: a legacy route refusal may use the existing progress reader, never a legacy identity.
export function captureNicknameDashboardReader(options){
 try{
  const s=load(options.storage,nicknameKey),legacy=captureNicknameProgressReader(options);if(!legacy)return null;
  const auth=createDirectStudentAuth(options);
  return Object.assign(async()=>{
   if(!legacy.isCurrent())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   const result=await auth("nickname-dashboard-read",{},s.student);
   if(!legacy.isCurrent())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   return result.status==="DASHBOARD_ROUTE_UNAVAILABLE"?legacy():result;
  },{isCurrent:legacy.isCurrent});
 }catch{return null;}
}

// S5/S6: capture the authenticated nickname session, not a shared browser identity.
export function captureNicknameProgressWriter(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return event=>["visit","finish"].includes(event?.kind)?auth("nickname-progress-save",{course:"robot",event},s.student):Promise.resolve({ok:false,status:"QUIZ_NOT_AVAILABLE"});}catch{return null;}
}
export function captureNicknameCourseSelector(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return course=>course==="robot"?auth("nickname-course-select",{course},s.student):Promise.resolve({ok:false,status:"INVALID_INPUT"});}catch{return null;}
}

const choiceIndex=v=>Number.isInteger(v)&&v>=0&&v<=3;
const validQuizQuestions=questions=>Array.isArray(questions)&&questions.length===5&&new Set(questions.map(q=>q?.id)).size===5&&questions.every(q=>q&&typeof q.id==="string"&&q.id.length>0&&q.id.length<=128&&typeof q.topic==="string"&&typeof q.prompt==="string"&&typeof q.hint==="string"&&Array.isArray(q.choices)&&q.choices.length===4&&q.choices.every(c=>typeof c==="string")&&Number.isInteger(q.learningSlide)&&q.learningSlide>0&&(q.diagram===undefined||["large-to-small","small-to-large"].includes(q.diagram)));
function validQuizResult(r,answers){return r&&r.total===5&&Number.isInteger(r.correctCount)&&r.correctCount>=0&&r.correctCount<=5&&r.passed===(r.correctCount>=4)&&validQuizQuestions(r.review)&&r.review.every(q=>choiceIndex(q.correctIndex)&&choiceIndex(q.selectedIndex)&&answers?.[q.id]===q.selectedIndex&&typeof q.explanation==="string")&&r.review.filter(q=>q.selectedIndex===q.correctIndex).length===r.correctCount;}
export function captureNicknameQuiz(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return {start:(projectId,attemptId)=>auth("nickname-quiz-start",{projectId,attemptId},s.student),submit:(projectId,attemptId,answers)=>auth("nickname-quiz-submit",{projectId,attemptId,answers},s.student)};}catch{return null;}
}

// M3: no local membership cache or browser-clock eligibility calculation.
export function validMembershipSnapshot(m){
 if(!m||typeof m!=="object"||Array.isArray(m)||Object.keys(m).length!==7||m.course!=="robot"||m.environment!=="sandbox"||!Number.isSafeInteger(m.observedAt)||m.observedAt<=0||!Number.isSafeInteger(m.remainingDays)||m.remainingDays<0)return false;
 if(m.status==="not_enrolled")return m.activatedAt===null&&m.expiresAt===null&&m.remainingDays===0;
 if(!Number.isSafeInteger(m.activatedAt)||m.activatedAt<=0||m.activatedAt>m.observedAt||!Number.isSafeInteger(m.expiresAt)||m.expiresAt<=m.activatedAt)return false;
 return m.status===(m.observedAt<m.expiresAt?"active":"expired")&&m.remainingDays===Math.max(0,Math.ceil((m.expiresAt-m.observedAt)/86400000));
}
export function captureNicknameMembershipReader(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return ()=>auth("nickname-membership-status",{},s.student);}catch{return null;}
}

export function validMembershipHistory(h){
 if(!h||Object.keys(h).length!==2||!validMembershipSnapshot(h.membership)||!Array.isArray(h.entries)||h.entries.length>121)return false;
 const m=h.membership;
 if(m.status==="not_enrolled")return h.entries.length===0;
 if(!h.entries.length)return false;
 let last=0,expiry=0;
 for(const [i,e] of h.entries.entries()){
  if(!e||Object.keys(e).length!==6||e.kind!==(i===0?"initial":"renewal")||e.amountMinor!==36000||e.currency!=="MYR"||!Number.isSafeInteger(e.recordedAt)||e.recordedAt<=0||e.recordedAt<last||e.recordedAt>m.observedAt||e.startsAt!==(i===0?m.activatedAt:Math.max(expiry,e.recordedAt))||!Number.isSafeInteger(e.expiresAt)||e.expiresAt<=e.startsAt||(i===0&&e.recordedAt!==m.activatedAt))return false;
  last=e.recordedAt;expiry=e.expiresAt;
 }
 return expiry===m.expiresAt;
}
export function captureNicknameMembershipHistory(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return ()=>auth("nickname-membership-history",{},s.student);}catch{return null;}
}

export function validBookingAvailability(v){
 if(!v||!(Object.keys(v).length===7+Number(Object.hasOwn(v,"operatingWeek"))+Number(Object.hasOwn(v,"capacityWeek"))+Number(Object.hasOwn(v,"closures"))&&(!Object.hasOwn(v,"operatingWeek")||validOperatingWeek(v.operatingWeek))&&(!Object.hasOwn(v,"capacityWeek")||validCapacityWeek(v.capacityWeek)))||v.timeZone!=="Asia/Kuala_Lumpur"||v.activity!=="robotics"||v.capacity!==5||v.advanceDays!==7||!Number.isSafeInteger(v.serverNow)||v.serverNow<=0||v.serverNow>=8640000000000000-10*86400000||!["active","expired","not_enrolled"].includes(v.membershipStatus)||!Array.isArray(v.days)||v.days.length!==8)return false;
 if(Object.hasOwn(v,"closures")&&!validAvailabilityClosures(v.closures,v.days))return false;
 const hours=[10,11,13,14,15,16,17,19,20,21],today=new Date(v.serverNow+28800000).toISOString().slice(0,10),first=Date.parse(today+"T00:00:00+08:00");
 return v.days.every((d,i)=>{
  const start=first+i*86400000,day=new Date(start+28800000).toISOString().slice(0,10);
  if(!d||Object.keys(d).length!==2||d.day!==day||!Array.isArray(d.slots))return false;
  const expected=(v.operatingWeek?.[(new Date(start+28800000).getUTCDay()+6)%7]??hours).filter(h=>start+h*3600000>v.serverNow&&!v.closures?.find(e=>e.day===day)?.hours.includes(h));
  return d.slots.length===expected.length&&d.slots.every((s,j)=>s&&Object.keys(s).length===5&&s.hour===expected[j]&&s.startAt===start+s.hour*3600000&&s.endAt===s.startAt+3600000&&Number.isInteger(s.remaining)&&s.remaining>=0&&s.remaining<=(v.capacityWeek?.[(new Date(start+28800000).getUTCDay()+6)%7]?.[hours.indexOf(s.hour)]??5)&&typeof s.withinMembership==="boolean"&&(v.membershipStatus==="active"||!s.withinMembership));
 });
}
export function captureNicknameBookingAvailability(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return ()=>auth("nickname-booking-availability",{},s.student);}catch{return null;}
}

export function validUpcomingBookings(v){
 if(!v||Object.keys(v).length!==4||!Number.isSafeInteger(v.serverNow)||v.serverNow<=0||v.serverNow>=8640000000000000-10*86400000||v.maxUpcoming!==7||!Number.isInteger(v.usedUpcoming)||v.usedUpcoming<0||v.usedUpcoming>7||!Array.isArray(v.items)||v.items.length>v.usedUpcoming)return false;
 const ids=new Set();let end=0;
 return v.items.every(b=>{
  if(!b||Object.keys(b).length!==8||typeof b.bookingId!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(b.bookingId)||ids.has(b.bookingId)||typeof b.revision!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(b.revision)||typeof b.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.day)||b.activity!=="robotics"||!["booked","held-unpaid"].includes(b.bookingStatus)||!Number.isSafeInteger(b.startAt)||b.startAt<=v.serverNow||b.startAt<end||b.endAt!==b.startAt+3600000||b.endAt>=8640000000000000||b.canModify!==(b.bookingStatus==="booked"&&b.startAt-v.serverNow>=7200000))return false;
  const t=new Date(b.startAt+28800000);if(!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==b.day||t.getUTCMinutes()!==0||t.getUTCSeconds()!==0||t.getUTCMilliseconds()!==0||![10,11,13,14,15,16,17,19,20,21].includes(t.getUTCHours()))return false;
  ids.add(b.bookingId);end=b.endAt;return true;
 });
}
export function captureNicknameUpcomingBookings(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return ()=>auth("nickname-booking-upcoming",{},s.student);}catch{return null;}
}

export function validBookingHistory(v){
 const epoch=n=>Number.isSafeInteger(n)&&n>0&&n<8640000000000000-86400000;
 if(!v||!(Object.keys(v).length===4+Number(Object.hasOwn(v,"confirmations"))+Number(Object.hasOwn(v,"reminders"))&&["serverNow","total","items","notices"].every(k=>Object.hasOwn(v,k)))||!epoch(v.serverNow)||!Number.isInteger(v.total)||v.total<0||v.total>1000||!Array.isArray(v.items)||v.items.length!==Math.min(v.total,100)||!Array.isArray(v.notices)||v.notices.length>50)return false;
 const slot=(s,e)=>{if(!epoch(s)||e!==s+3600000)return false;const t=new Date(s+28800000);return t.getUTCMinutes()===0&&t.getUTCSeconds()===0&&t.getUTCMilliseconds()===0&&[10,11,13,14,15,16,17,19,20,21].includes(t.getUTCHours());};
 const ids=new Set();let last=Infinity;
 for(const b of v.items){
  if(!b||Object.keys(b).length!==6||typeof b.bookingId!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(b.bookingId)||ids.has(b.bookingId)||!slot(b.startAt,b.endAt)||b.day!==new Date(b.startAt+28800000).toISOString().slice(0,10)||b.startAt>last||!epoch(b.updatedAt)||b.updatedAt>v.serverNow||!["booked","cancelled","attended","checked-out","held-unpaid","no-show","excused"].includes(b.bookingStatus))return false;
  ids.add(b.bookingId);last=b.startAt;
 }
 const notices=new Set();last=Infinity;
 for(const n of v.notices){
  if(!n||Object.keys(n).length!==6||typeof n.id!=="string"||!/^[a-f0-9]{64}$/.test(n.id)||notices.has(n.id)||!["booking-confirmed","booking-cancelled","booking-rescheduled","waitlist-accepted","waitlist-offer","reminder"].includes(n.kind)||!epoch(n.at)||n.at>v.serverNow||n.at>last||!slot(n.startAt,n.endAt)||(n.kind==="waitlist-offer"?(!epoch(n.expiresAt)||n.expiresAt<=v.serverNow||n.expiresAt>n.startAt||n.expiresAt>n.at+1800000):n.expiresAt!==null))return false;
  if(n.kind==="reminder"&&n.startAt<=v.serverNow)return false;
  notices.add(n.id);last=n.at;
 }
 const matchesCurrentBooking=(n,at)=>{if(typeof n.bookingId!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(n.bookingId))return false;const b=v.items.find(b=>b.bookingId===n.bookingId);return b?b.bookingStatus==="booked"&&b.startAt===n.startAt&&b.endAt===n.endAt&&(at===null||b.updatedAt>=at):v.total>100&&n.startAt<=v.items.at(-1).startAt;};
 if(Object.hasOwn(v,"confirmations")){
  if(!Array.isArray(v.confirmations)||v.confirmations.length>100)return false;
  const seen=new Set(),bookingIds=new Set();let prev=0;
  for(const n of v.confirmations){
   if(!n||Object.keys(n).length!==6||!["id","bookingId","kind","at","startAt","endAt"].every(k=>Object.hasOwn(n,k))||typeof n.id!=="string"||!/^[a-f0-9]{64}$/.test(n.id)||seen.has(n.id)||bookingIds.has(n.bookingId)||!["booking-confirmed","booking-rescheduled","waitlist-accepted"].includes(n.kind)||!epoch(n.at)||n.at>v.serverNow||!slot(n.startAt,n.endAt)||n.startAt<=v.serverNow||n.startAt<prev||!matchesCurrentBooking(n,n.at))return false;
   seen.add(n.id);bookingIds.add(n.bookingId);prev=n.startAt;
  }
 }
 if(Object.hasOwn(v,"reminders")){
  if(!Array.isArray(v.reminders)||v.reminders.length>7)return false;
  const seen=new Set(),bookings=new Set();let prev=0;
  for(const n of v.reminders){
   if(!n||Object.keys(n).length!==5||!["id","bookingId","startAt","endAt","eligibleAt"].every(k=>Object.hasOwn(n,k))||typeof n.id!=="string"||!/^[a-f0-9]{64}$/.test(n.id)||seen.has(n.id)||bookings.has(n.bookingId)||!slot(n.startAt,n.endAt)||n.startAt<=v.serverNow||n.startAt-v.serverNow>86400000||n.startAt<prev||!epoch(n.eligibleAt)||n.eligibleAt<n.startAt-86400000||n.eligibleAt>v.serverNow||!matchesCurrentBooking(n,null))return false;
   const b=v.items.find(b=>b.bookingId===n.bookingId);if(b&&n.eligibleAt!==Math.max(b.updatedAt,n.startAt-86400000))return false;
   seen.add(n.id);bookings.add(n.bookingId);prev=n.startAt;
  }
 }
 return true;
}
export function captureNicknameBookingHistory(options){
 try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const auth=createDirectStudentAuth(options);return ()=>auth("nickname-booking-history",{},s.student);}catch{return null;}
}

export function captureNicknameCheckin(options){
 try{
  const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;
  const a=createDirectStudentAuth(options),started=epoch(options.storage);
  const current=()=>{try{const live=load(options.storage,nicknameKey);return epoch(options.storage)===started&&live.student===s.student&&!live.proof;}catch{return false;}};
  const status=async()=>{if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};const r=await a("nickname-checkin-status",{},s.student);return current()?r:{ok:false,status:"STUDENT_AUTH_REQUIRED"};};
  async function submit(action,bookingId,body){
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   const first=await a(action,{bookingId,...body},s.student);
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   if(first.ok||!["CHECKIN_REFUSED","AUTH_UNAVAILABLE","BOOKING_TIMEOUT","BOOKING_NETWORK_ERROR","BOOKING_INVALID_RESPONSE","BOOKING_INVALID_RECEIPT","CONFIGURATION_REQUIRED"].includes(first.status))return first;
   // Never replay a single-use code. Only a fresh, same-session, exact-booking
   // pass can reconcile a refused or uncertain write as successful.
   const fresh=await status();
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   if(fresh.ok&&fresh.status==="CHECKIN_STATUS"&&fresh.pass?.bookingId===bookingId)return {ok:true,status:"CHECKED_IN",validUntil:fresh.pass.validUntil};
   return first;
  }
  async function join(code,includeLab=false){
    if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
    if(typeof code!=="string"||!/^\d{6}$/.test(code))return {ok:false,status:"INVALID_INPUT"};
    const requestStarted=performance.now();
    labHandoffs.delete(options.storage);
     const grants=routeGrantsByStorage.get(options.storage);if(grants){grants.generation++;grants.entries.clear();}
    const first=await a("nickname-classroom-join",includeLab?{code,includeLab:true}:{code},s.student);
    if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
    if(first.ok&&includeLab&&validLabOverview(first.labOverview)){
     const received=performance.now(),deadline=requestStarted+first.labOverview.endsAt-first.labOverview.observedAt;
     if(deadline>received)labHandoffs.set(options.storage,{student:s.student,epoch:started,received,deadline,snapshot:first.labOverview});
    }
    if(first.ok||["CLASSROOM_CODE_REFUSED","CLASSROOM_NOT_OPEN","CLASSROOM_BOOKING_REQUIRED","CLASSROOM_ATTEMPT_LIMIT","MEMBERSHIP_REQUIRED","CLASSROOM_STAFF_REQUIRED","STUDENT_AUTH_REQUIRED","INVALID_INPUT","SIGN_IN_REFUSED","SLOT_FULL","OVERLAPPING_BOOKING","UPCOMING_LIMIT","DEPOSIT_REQUIRED"].includes(first.status))return first;
    // Unknown, interrupted or ambiguous responses may follow a committed write.
    // Read only; never automatically submit a classroom code a second time.
    const fresh=await status();
    if(!current()||fresh.status==="STUDENT_AUTH_REQUIRED")return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
    if(fresh.ok&&fresh.status==="CHECKIN_STATUS"&&fresh.pass)return {ok:true,status:"CHECKED_IN",validUntil:fresh.pass.validUntil};
    return {ok:false,status:"COMMIT_UNCONFIRMED"};
   }
   return {status,join,redeem:(bookingId,code)=>submit("nickname-checkin-redeem",bookingId,{code}),claimManual:bookingId=>submit("nickname-checkin-manual-claim",bookingId,{})};
 }catch{return null;}
}

export function captureNicknameLearning(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return {status:()=>a("nickname-learning-status",{},s.student),start:()=>a("nickname-learning-start",{},s.student)};}catch{return null;}}

export function captureNicknameLevelProgress(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return ()=>a("nickname-level-progress",{},s.student);}catch{return null;}}

// LS10.2: short-lived, exact-target presentation grants, never mutation authority.
const routeGrantsByStorage=new WeakMap();
function routeGrantCache(storage){
 let cache=routeGrantsByStorage.get(storage);
 if(!cache){
  cache={generation:0,entries:new Map()};routeGrantsByStorage.set(storage,cache);
  const invalidate=()=>{cache.generation++;cache.entries.clear();};
  for(const event of ["bsr-s2-session-changed","pagehide","offline","online"])window.addEventListener(event,invalidate,true);
  // LS10.4: a saved visit changes the resume position, not route eligibility.
  // Unknown events, explicit finishes, quiz and assessment submissions invalidate.
  window.addEventListener("bsr-m1-progress-saved",event=>{if(event.detail?.kind!=="visit")invalidate();},true);
  document.addEventListener("visibilitychange",invalidate,true);
 }
 return cache;
}
export function captureNicknameProjectAccess(options){
 try{
  const {storage}=options,s=load(storage,nicknameKey);if(!s.student||s.proof)return null;
  const a=createDirectStudentAuth(options),started=epoch(storage);
  const cache=options.reuseRouteGrant&&!options.request&&!options.url&&typeof window!=="undefined"&&window.sessionStorage===storage?routeGrantCache(storage):null;
  const current=()=>{try{const live=load(storage,nicknameKey);return epoch(storage)===started&&live.student===s.student&&!live.proof;}catch{return false;}};
  const visible=()=>navigator.onLine&&document.visibilityState==="visible";
  return async(target,includeDeadline=false,force=false)=>{
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   if(!cache||!includeDeadline)return a("nickname-project-access",includeDeadline?{target,includeDeadline:true}:{target},s.student);
   if(!visible())return {ok:false,status:"LAB_NETWORK_ERROR"};
   const key=JSON.stringify(target),now=performance.now(),generation=cache.generation,entry=cache.entries.get(key);
   // Adjust the server observation by ALL time since the original request started.
   // A cached receipt can shorten, but can never restart, the Wix session clock.
   if(!force&&entry&&entry.student===s.student&&entry.epoch===started&&now>=entry.started&&now<entry.freshUntil&&now<entry.deadline){
    return {...entry.reply,observedAt:entry.reply.observedAt+Math.ceil(now-entry.started)};
   }
   cache.entries.delete(key);
   const reply=await a("nickname-project-access",{target,includeDeadline:true},s.student);
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   if(generation!==cache.generation||!visible())return {ok:false,status:"AUTH_UNAVAILABLE"};
   if(!reply.ok||reply.status!=="PROJECT_ACCESS_GRANTED"){
    cache.generation++;cache.entries.clear();return reply;
   }
   const deadline=now+reply.endsAt-reply.observedAt,freshUntil=Math.min(deadline,now+10000);
   if(performance.now()<freshUntil){
    if(cache.entries.size>=32)cache.entries.delete(cache.entries.keys().next().value);
    cache.entries.set(key,{student:s.student,epoch:started,started:now,deadline,freshUntil,reply:{...reply}});
   }
   return reply;
  };
 }catch{return null;}
}

export function captureNicknameFinal(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return {status:level=>a("nickname-final-status",{level},s.student),start:level=>a("nickname-final-start",{level},s.student),submit:(level,attemptId)=>a("nickname-final-submit",{level,attemptId},s.student)};}catch{return null;}}

export function captureNicknamePractical(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return {status:projectId=>a("nickname-practical-status",{projectId},s.student),submit:projectId=>a("nickname-practical-submit",{projectId},s.student)};}catch{return null;}}

// Browser-document-only cache, opt-in for non-authoritative dashboard summaries.
const displayCacheByStorage=new WeakMap();
function displayCache(options){
 if(!options.displayCache||options.request||typeof window==="undefined"||window.sessionStorage!==options.storage)return null;
 let cache=displayCacheByStorage.get(options.storage);
 if(!cache){
  cache=createDisplayReadCache();displayCacheByStorage.set(options.storage,cache);
  // Capture phase invalidation precedes the mounted panels' refresh listeners.
  for(const event of ["bsr-s2-session-changed","pagehide"])window.addEventListener(event,cache.invalidate,true);
  for(const event of ["focus","online"])window.addEventListener(event,cache.expirePassive,true);
  window.addEventListener("bsr-m1-progress-saved",event=>cache.invalidateActions(affectedDisplayActions(event)),true);
 }
 return cache;
}
function captureDisplaySummary(options,action){
 try{
  const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;
  const started=epoch(options.storage),auth=createDirectStudentAuth(options),cache=displayCache(options);
  const current=()=>{try{const next=load(options.storage,nicknameKey);return epoch(options.storage)===started&&next.student===s.student&&!next.proof;}catch{return false;}};
  return async(force=false)=>{
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   if(!cache)return auth(action,{},s.student);
   const target=endpoint(options.url??STUDENT_AUTH_URL);
   // Only browser opt-in display readers share the four-projection snapshot.
   // A definitive unsupported route falls back to the original scoped read.
   const summary=await cache.read("nickname-academic-summary|"+target,{current,load:()=>auth("nickname-academic-summary",{},s.student),force});
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   if(summary.status==="ACADEMIC_SUMMARY_ROUTE_UNAVAILABLE")return cache.read(action+"|"+target,{current,load:()=>auth(action,{},s.student),force});
   if(!summary.ok)return summary;
   const [field,status]=({"nickname-xp":["xp","STUDENT_XP"],"nickname-badges":["badges","STUDENT_BADGES"],"nickname-performance":["analytics","STUDENT_PERFORMANCE"],"nickname-recommendations":["recommendations","STUDENT_RECOMMENDATIONS"]})[action];
   return {ok:true,status,[field]:summary[field]};
  };
 }catch{return null;}
}
export function captureNicknamePerformance(options){return captureDisplaySummary(options,"nickname-performance");}

export function captureNicknameRecommendations(options){return captureDisplaySummary(options,"nickname-recommendations");}

export function captureNicknameXP(options){return captureDisplaySummary(options,"nickname-xp");}

export function captureNicknameBadges(options){return captureDisplaySummary(options,"nickname-badges");}

export function captureNicknameRanking(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return {status:()=>a("nickname-ranking-status",{},s.student),optIn:enabled=>a("nickname-ranking-opt-in",{enabled},s.student),board:()=>a("nickname-rankings",{},s.student)};}catch{return null;}}

// Browser-tab-local coalescing only for three display-only reads. Never share
// across a session boundary or a progress mutation; no completed values persist.
const displayFlightsByStorage=new WeakMap();
function captureDisplayFlight(options,action){
 try{
  const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;
  const auth=createDirectStudentAuth(options),started=epoch(options.storage);
  const current=()=>{try{const next=load(options.storage,nicknameKey);return epoch(options.storage)===started&&next.student===s.student&&!next.proof;}catch{return false;}};
  if(options.request||typeof window==="undefined"||window.sessionStorage!==options.storage)return async()=>{if(options.signal?.aborted||!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};const r=await auth(action,{},s.student,()=>!options.signal?.aborted&&current());return options.signal?.aborted||!current()?{ok:false,status:"STUDENT_AUTH_REQUIRED"}:r;};
  let flight=displayFlightsByStorage.get(options.storage);
  if(!flight){
   flight={...createDisplaySingleFlight(),queue:secondaryQueue(options.storage)};displayFlightsByStorage.set(options.storage,flight);
   for(const event of ["bsr-s2-session-changed","pagehide"])window.addEventListener(event,flight.invalidate,true);
   window.addEventListener("bsr-m1-progress-saved",event=>flight.invalidateActions(affectedFlightActions(event)),true);
  }
  const target=endpoint(options.url??STUDENT_AUTH_URL);
  return ()=>flight.read(action+"|"+target,{current,signal:options.signal,load:stillCurrent=>flight.queue.read({current:stillCurrent,load:()=>auth(action,{},s.student,stillCurrent)})});
 }catch{return null;}
}
export function captureNicknameStreak(options){return captureDisplayFlight(options,"nickname-streak");}

export function captureNicknameChallenges(options){return captureDisplayFlight(options,"nickname-challenges");}

export function captureNicknameLevelRewards(options){return captureDisplayFlight(options,"nickname-level-rewards");}

export function captureNicknameCertificates(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return ()=>a("nickname-certificates",{},s.student);}catch{return null;}}

export function captureNicknameAcademicNotices(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return ()=>a("nickname-academic-notices",{},s.student);}catch{return null;}}

export function captureNicknameNotificationCentre(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return {view:()=>a("nickname-notification-centre",{},s.student),read:id=>a("nickname-notification-read",{id},s.student),readAll:()=>a("nickname-notification-read-all",{},s.student),preference:(category,enabled)=>a("nickname-notification-preference",{category,enabled},s.student)};}catch{return null;}}

export function validWaitlist(v){
 if(!v||Object.keys(v).length!==2||!Number.isSafeInteger(v.serverNow)||v.serverNow<=0||v.serverNow>=8640000000000000-10*86400000||!Array.isArray(v.entries)||v.entries.length>100)return false;
 const ids=new Set();
 return v.entries.every(w=>{
  if(!w||Object.keys(w).length!==6||typeof w.id!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(w.id)||ids.has(w.id)||typeof w.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(w.day)||!Number.isSafeInteger(w.startAt)||w.startAt<=0||w.endAt!==w.startAt+3600000||w.endAt>=8640000000000000||!["queued","offered","accepted","declined","expired","ineligible"].includes(w.status))return false;
  if(w.expiresAt!==null&&(!Number.isSafeInteger(w.expiresAt)||w.expiresAt<=0||w.expiresAt>w.startAt))return false;
  if(w.status==="offered"&&(w.expiresAt===null||w.expiresAt>v.serverNow+1800000))return false;
  const t=new Date(w.startAt+28800000);if(!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==w.day||t.getUTCMinutes()||t.getUTCSeconds()||t.getUTCMilliseconds()||![10,11,13,14,15,16,17,19,20,21].includes(t.getUTCHours()))return false;
  ids.add(w.id);return true;
 });
}

// Stable browser-only callback identities; no response or authorization is cached.
const bookingActionsByStorage=new WeakMap();
export function captureNicknameBookingActions(options){
 try{
  const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;
  const auth=createDirectStudentAuth(options),call=(action,body)=>auth(action,body,s.student),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{16,128}$/.test(x),slot=(day,hour)=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&[10,11,13,14,15,16,17,19,20,21].includes(hour),bad=()=>Promise.resolve({ok:false,status:"INVALID_INPUT"});
  const started=epoch(options.storage);
  const current=()=>{try{const live=load(options.storage,nicknameKey);return epoch(options.storage)===started&&live.student===s.student&&!live.proof;}catch{return false;}};
  const cacheable=!options.request&&typeof window!=="undefined"&&window.sessionStorage===options.storage;
  const target=endpoint(options.url??STUDENT_AUTH_URL),cached=cacheable?bookingActionsByStorage.get(options.storage):null;
  if(cached?.current()&&cached.target===target&&cached.reconcile===Boolean(options.reconcileUnconfirmed))return cached.actions;
  const recoverable=new Set(["AUTH_UNAVAILABLE","BOOKING_TIMEOUT","BOOKING_NETWORK_ERROR","BOOKING_INVALID_RESPONSE","BOOKING_INVALID_RECEIPT","SCHEDULING_UNAVAILABLE","COMMIT_UNCONFIRMED","BOOKING_BUSY"]);
  // Exactly one automatic replay, only with the same command and same captured session.
  // A subsequent rejection does not prove the earlier uncertain write did not commit.
  async function mutation(action,body){
   if(!current())return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   const first=await call(action,body);
   if(!options.reconcileUnconfirmed||first.ok||!recoverable.has(first.status)||!current())return first;
   const second=await call(action,body);
   return current()&&second.ok&&(action.startsWith("nickname-waitlist-")?second.waitlist:second.booking)?second:first;
  }
  const actions={
   book:(day,hour,requestId)=>slot(day,hour)&&id(requestId)?mutation("nickname-booking-create",{day,hour,requestId}):bad(),
   cancelBooking:(bookingId,revision,requestId)=>[bookingId,revision,requestId].every(id)?mutation("nickname-booking-cancel",{bookingId,revision,requestId}):bad(),
   rescheduleBooking:(bookingId,revision,day,hour,requestId)=>[bookingId,revision,requestId].every(id)&&slot(day,hour)?mutation("nickname-booking-reschedule",{bookingId,revision,day,hour,requestId}):bad(),
   waitlist:(command={action:"parent-waitlist-view"})=>{
    const a=command?.action;
    if(a==="parent-waitlist-view"&&Object.keys(command).length===1)return current()?call("nickname-waitlist-view",{}):Promise.resolve({ok:false,status:"STUDENT_AUTH_REQUIRED"});
    if(a==="parent-waitlist-join"&&Object.keys(command).length===4&&slot(command.day,command.hour)&&id(command.requestId))return mutation("nickname-waitlist-join",{day:command.day,hour:command.hour,requestId:command.requestId});
    if(["parent-waitlist-accept","parent-waitlist-decline"].includes(a)&&Object.keys(command).length===2&&id(command.offerId))return mutation(a.replace("parent-","nickname-"),{offerId:command.offerId});
    return bad();
   }
  };
  if(cacheable)bookingActionsByStorage.set(options.storage,{target,reconcile:Boolean(options.reconcileUnconfirmed),current,actions});
  return actions;
 }catch{return null;}
}

export function captureNicknameLabOverview(options){try{const s=load(options.storage,nicknameKey);if(!s.student||s.proof)return null;const a=createDirectStudentAuth(options);return ()=>a("nickname-lab-overview",{},s.student);}catch{return null;}}
