import {validRecoveryView} from "./pin-recovery.mjs";
import {validBookingHistory} from "./student-auth-wix.mjs";
import {STUDENT_AUTH_URL,validMembershipHistory,validBookingAvailability,validUpcomingBookings} from "./student-auth-wix.mjs";
// P1 has no session authority. Never attach student/parent tokens or persist an email.
async function submit(action,expected,email,request){
 const fail=status=>({ok:false,status});
 if(typeof email!=="string"||!email.trim()||email.length>254)return fail("INVALID_INPUT");
 try{
  const r=await request(STUDENT_AUTH_URL,{method:"POST",mode:"cors",credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(action==="parent-otp-request"?30000:15000),headers:{"Content-Type":"application/json"},body:JSON.stringify({action,email:email.trim().toLowerCase()})});
  const data=await r.json();
  if(data?.ok===true&&r.ok&&data.status===expected&&Object.keys(data).length===2)return {ok:true,status:data.status};
  if(data?.ok===false&&!r.ok&&typeof data.status==="string")return fail(data.status);
  return fail("AUTH_UNAVAILABLE");
 }catch{return fail("AUTH_UNAVAILABLE");}
}

export function submitParentEmail(email,request=fetch){return submit("parent-email-submit","PARENT_EMAIL_ACCEPTED",email,request);}
export function sendParentOtp(email,request=fetch){return submit("parent-otp-request","CODE_SENT",email,request);}

// The parent bearer is held only in the closure for this page; never return it to React or persist it.
export function createParentConsentSession(request=fetch){
 let token="",version="",generation=0;
 const fail=status=>({ok:false,status});
 const validToken=t=>typeof t==="string"&&/^[A-Za-z0-9_-]{43}$/.test(t);
 const notice=v=>typeof v==="string"&&/^preview-fictional-v[1-9][0-9]{0,5}$/.test(v);
 async function call(input,bearer=""){
  const details=["parent-student-details","parent-student-recover"].includes(input.action);
  const signal=AbortSignal.timeout(30000);
  let r;
  try{r=await request(STUDENT_AUTH_URL,{method:"POST",mode:"cors",credentials:"omit",cache:"no-store",redirect:"error",signal,headers:{"Content-Type":"application/json",...(bearer?{Authorization:"Bearer "+bearer}:{})},body:JSON.stringify(input)});}
  catch{return fail(details?(signal.aborted?"STUDENT_DETAILS_TIMEOUT":"STUDENT_DETAILS_CONNECTION_FAILED"):"AUTH_UNAVAILABLE");}
  let data;
  try{data=await r.json();}catch{return fail(details?(signal.aborted?"STUDENT_DETAILS_TIMEOUT":"STUDENT_DETAILS_RESPONSE_INVALID"):"AUTH_UNAVAILABLE");}
  return data&&typeof data.status==="string"&&typeof data.ok==="boolean"&&data.ok===r.ok?data:fail(details?"STUDENT_DETAILS_RESPONSE_INVALID":"AUTH_UNAVAILABLE");
 }
 async function verify(email,code){
  if(token||typeof email!=="string"||!email.trim()||email.length>254||typeof code!=="string"||!/^\d{6}$/.test(code))return fail("INVALID_INPUT");
  const started=++generation;
  const r=await call({action:"parent-otp-verify",email:email.trim().toLowerCase(),code});
  if(started!==generation){if(r.ok&&validToken(r.parentToken))await call({action:"parent-onboarding-logout"},r.parentToken);return fail("NOT_AUTHORIZED");}
  if(!r.ok)return fail(r.status);
  if(r.status!=="PARENT_EMAIL_VERIFIED"||!validToken(r.parentToken)||!notice(r.noticeVersion)||Object.keys(r).length!==4)return fail("AUTH_UNAVAILABLE");
  token=r.parentToken;version=r.noticeVersion;
  return {ok:true,status:r.status,noticeVersion:version};
 }
 async function consent(accepted,noticeVersion){
  if(!token)return fail("NOT_AUTHORIZED");
  if(accepted!==true||noticeVersion!==version)return fail("CONSENT_REQUIRED");
  const started=generation,bearer=token;
  const r=await call({action:"parent-consent",accepted:true,noticeVersion},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok){if(r.status==="NOT_AUTHORIZED"){token="";version="";generation++;}return fail(r.status);}
  return r.status==="CONSENT_RECORDED"&&r.noticeVersion===version&&Object.keys(r).length===3?{ok:true,status:r.status,noticeVersion:version}:fail("AUTH_UNAVAILABLE");
 }
 async function logout(){generation++;const bearer=token;token="";version="";if(!bearer)return {ok:true,status:"SIGNED_OUT"};const r=await call({action:"parent-onboarding-logout"},bearer);return r.ok&&r.status==="SIGNED_OUT"?{ok:true,status:"SIGNED_OUT"}:fail("LOGOUT_UNCONFIRMED");}
 async function registrationStatus(resume=false){
  if(!token)return fail("NOT_AUTHORIZED");
  const started=generation,bearer=token,r=await call({action:resume?"parent-registration-resume":"parent-registration-status"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  const v=r.registration;
  if(r.status!==(resume?"REGISTRATION_RESUME":"REGISTRATION_STATUS")||Object.keys(r).length!==(resume?4:3)||!(v===null||v&&Object.keys(v).length===6&&typeof v.name==="string"&&v.name.trim()===v.name&&v.name.length>0&&v.name.length<=48&&validRegistrationDate(v.birthDate)&&v.guardianConsent===true&&v.amountMinor===36000&&v.currency==="MYR"&&v.membership==="robotics-monthly"))return fail("AUTH_UNAVAILABLE");
  if(resume&&(!["new","combined","legacy"].includes(r.mode)||(r.mode==="combined")!==(v!==null)))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,registration:v,...(resume?{mode:r.mode}:{})};
 }
 async function registrationCheckout(name,birthDate,guardianConsent){
  if(!token)return fail("NOT_AUTHORIZED");
  if(typeof name!=="string"||!name.trim()||name.trim().length>48||!validRegistrationDate(birthDate)||guardianConsent!==true)return fail("INVALID_INPUT");
  const started=generation,bearer=token;
  const r=await call({action:"parent-registration-checkout",name:name.trim().replace(/ +/g," "),birthDate,guardianConsent:true,noticeVersion:version,termsVersion:"preview-initial-membership-v1"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.amountMinor===36000&&r.currency==="MYR"&&r.status==="PAYMENT_PENDING"&&Object.keys(r).length===5&&allowedSandboxCheckoutUrl(r.checkoutUrl))return {ok:true,status:r.status,checkoutUrl:r.checkoutUrl};
  return fail("AUTH_UNAVAILABLE");
 }
 async function checkout(create=false,verify=false){
  if(!token)return fail("NOT_AUTHORIZED");
  const started=generation,bearer=token;
  const r=await call(create?{action:"parent-checkout-create",accepted:true,termsVersion:"preview-initial-membership-v1"}:{action:verify?"parent-payment-verify":"parent-checkout-status"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.amountMinor!==36000||r.currency!=="MYR")return fail("AUTH_UNAVAILABLE");
  if(r.status==="CHECKOUT_AVAILABLE"&&r.termsVersion==="preview-initial-membership-v1"&&Object.keys(r).length===5)return {ok:true,status:r.status};
  if(r.status==="PAYMENT_VERIFIED"&&Object.keys(r).length===4&&!Object.hasOwn(r,"checkoutUrl"))return {ok:true,status:r.status};
  if(r.status==="PAYMENT_PENDING"&&Object.keys(r).length===5&&allowedSandboxCheckoutUrl(r.checkoutUrl))return {ok:true,status:r.status,checkoutUrl:r.checkoutUrl};
  return fail("AUTH_UNAVAILABLE");
 }
 async function studentDetails(name,birthYear){
  if(!token)return fail("NOT_AUTHORIZED");
  if(typeof name!=="string"||!name.trim()||name.trim().length>48||!Number.isInteger(birthYear)||birthYear<1900||birthYear>new Date().getUTCFullYear())return fail("INVALID_INPUT");
  const started=generation,bearer=token;
  const r=await call({action:"parent-student-details",name:name.trim(),birthYear},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  const s=r.student;
  if(r.status!=="STUDENT_DETAILS_SAVED"||Object.keys(r).length!==3||!s||Object.keys(s).length!==3||!/^qa-j2-[a-f0-9]{64}$/.test(s.id)||typeof s.name!=="string"||s.name.toLowerCase()!==name.trim().replace(/ +/g," ").toLowerCase()||s.birthYear!==birthYear)return fail("STUDENT_DETAILS_RESPONSE_INVALID");
  return {ok:true,status:r.status,student:{id:s.id,name:s.name,birthYear:s.birthYear}};
 }
 async function recoverStudent(){
  if(!token)return fail("NOT_AUTHORIZED");
  const started=generation,bearer=token;
  const r=await call({action:"parent-student-recover"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  const s=r.student;
  if(r.status!=="STUDENT_DETAILS_RECOVERED"||Object.keys(r).length!==3||!s||Object.keys(s).length!==3||!/^qa-j2-[a-f0-9]{64}$/.test(s.id)||typeof s.name!=="string"||!s.name.trim()||s.name.length>48||!Number.isInteger(s.birthYear)||s.birthYear<1900||s.birthYear>new Date().getUTCFullYear())return fail("STUDENT_DETAILS_RESPONSE_INVALID");
  return {ok:true,status:r.status,student:{id:s.id,name:s.name,birthYear:s.birthYear}};
 }
 async function checkNickname(nickname){
  if(!token)return fail("NOT_AUTHORIZED");
  if(typeof nickname!=="string"||!/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(nickname.trim()))return fail("INVALID_INPUT");
  const started=generation,bearer=token,r=await call({action:"parent-nickname-check",nickname:nickname.trim()},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  return ["NICKNAME_AVAILABLE","NICKNAME_RESUMABLE"].includes(r.status)&&Object.keys(r).length===2?{ok:true,status:r.status}:fail("NICKNAME_CHECK_UNAVAILABLE");
 }
 async function enroll(nickname,pin,confirmPin,expectedId){
  if(!token)return fail("NOT_AUTHORIZED");
  if(typeof nickname!=="string"||!/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(nickname.trim())||typeof pin!=="string"||!/^\d{6}$/.test(pin)||pin!==confirmPin||!/^qa-j2-[a-f0-9]{64}$/.test(expectedId??""))return fail("INVALID_INPUT");
  const started=generation,bearer=token;
  const r=await call({action:"parent-student-enroll",nickname:nickname.trim(),pin,confirmPin},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.status!=="STUDENT_ENROLLED"||Object.keys(r).length!==3||!r.student||Object.keys(r.student).length!==2||r.student.id!==expectedId||typeof r.student.nickname!=="string"||r.student.nickname.toLowerCase()!==nickname.trim().toLowerCase())return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,student:{id:r.student.id,nickname:r.student.nickname}};
 }
 async function renewal(action="status",expectedExpiresAt){
  if(!token)return fail("NOT_AUTHORIZED");
  if(!["status","create","verify"].includes(action)||action==="create"&&(!Number.isSafeInteger(expectedExpiresAt)||expectedExpiresAt<=0))return fail("INVALID_INPUT");
  const started=generation,bearer=token;
  const r=await call(action==="create"?{action:"parent-renewal-create",accepted:true,expectedExpiresAt}:{action:"parent-renewal-"+action},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.amountMinor!==36000||r.currency!=="MYR"||!Number.isSafeInteger(r.expiresAt)||r.expiresAt<=0)return fail("AUTH_UNAVAILABLE");
  if(r.status==="RENEWAL_PENDING"&&Object.keys(r).length===6&&allowedSandboxCheckoutUrl(r.checkoutUrl))return {ok:true,status:r.status,expiresAt:r.expiresAt,checkoutUrl:r.checkoutUrl};
  if(["RENEWAL_AVAILABLE","RENEWAL_VERIFIED"].includes(r.status)&&Object.keys(r).length===5)return {ok:true,status:r.status,expiresAt:r.expiresAt};
  return fail("AUTH_UNAVAILABLE");
 }
 async function history(){
  if(!token)return fail("NOT_AUTHORIZED");
  const started=generation,bearer=token;
  const r=await call({action:"parent-membership-history"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.status!=="MEMBERSHIP_HISTORY"||Object.keys(r).length!==3||!validMembershipHistory(r.history))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,history:r.history};
 }
 async function availability(){
  if(!token)return fail("NOT_AUTHORIZED");
  const started=generation,bearer=token,r=await call({action:"parent-booking-availability"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.status!=="BOOKING_AVAILABILITY"||Object.keys(r).length!==3||!validBookingAvailability(r.availability))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,availability:r.availability};
 }
 async function book(day,hour,requestId){
  if(!token)return fail("NOT_AUTHORIZED");
  if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day)||![10,11,13,14,15,16,17,19,20,21].includes(hour)||typeof requestId!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(requestId))return fail("INVALID_INPUT");
  const started=generation,bearer=token;
  const r=await call({action:"parent-booking-create",day,hour,requestId},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  const b=r.booking,start=Date.parse(day+"T00:00:00+08:00")+hour*3600000;
  if(!["BOOKING_CREATED","ALREADY_COMMITTED"].includes(r.status)||Object.keys(r).length!==3||!b||Object.keys(b).length!==6||typeof b.bookingId!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(b.bookingId)||b.day!==day||b.startAt!==start||b.endAt!==start+3600000||b.activity!=="robotics"||!["booked","cancelled","attended","no-show","excused","checked-out","held-unpaid"].includes(b.bookingStatus))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,booking:b};
 }
 async function upcoming(){
  if(!token)return fail("NOT_AUTHORIZED");
  const started=generation,bearer=token,r=await call({action:"parent-booking-upcoming"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.status!=="UPCOMING_BOOKINGS"||Object.keys(r).length!==3||!validUpcomingBookings(r.bookings))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,bookings:r.bookings};
 }
 async function cancelBooking(bookingId,revision,requestId){
  if(!token)return fail("NOT_AUTHORIZED");
  if(![bookingId,revision,requestId].every(x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(x)))return fail("INVALID_INPUT");
  const started=generation,bearer=token,r=await call({action:"parent-booking-cancel",bookingId,revision,requestId},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  const b=r.booking;
  if(!["BOOKING_CANCELLED","ALREADY_COMMITTED"].includes(r.status)||Object.keys(r).length!==3||!b||Object.keys(b).length!==6||b.bookingId!==bookingId||b.activity!=="robotics"||b.bookingStatus!=="cancelled"||typeof b.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.day)||!Number.isSafeInteger(b.startAt)||b.startAt<=0||b.endAt!==b.startAt+3600000||b.endAt>=8640000000000000)return fail("AUTH_UNAVAILABLE");
  const t=new Date(b.startAt+28800000);
  if(!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==b.day||t.getUTCMinutes()!==0||t.getUTCSeconds()!==0||t.getUTCMilliseconds()!==0||![10,11,13,14,15,16,17,19,20,21].includes(t.getUTCHours()))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,booking:b};
 }
 async function rescheduleBooking(bookingId,revision,day,hour,requestId){
  if(!token)return fail("NOT_AUTHORIZED");
  if(![bookingId,revision,requestId].every(x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(x))||typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day)||![10,11,13,14,15,16,17,19,20,21].includes(hour))return fail("INVALID_INPUT");
  const started=generation,bearer=token,r=await call({action:"parent-booking-reschedule",bookingId,revision,day,hour,requestId},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  const b=r.booking,start=Date.parse(day+"T00:00:00+08:00")+hour*3600000;
  if(!["BOOKING_RESCHEDULED","ALREADY_COMMITTED"].includes(r.status)||Object.keys(r).length!==3||!b||Object.keys(b).length!==6||typeof b.bookingId!=="string"||!/^[a-zA-Z0-9_-]{16,128}$/.test(b.bookingId)||b.bookingId===bookingId||b.day!==day||b.startAt!==start||b.endAt!==start+3600000||b.activity!=="robotics"||!["booked","cancelled","attended","no-show","excused","checked-out","held-unpaid"].includes(b.bookingStatus))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,booking:b};
 }
 async function waitlist(command={action:"parent-waitlist-view"}){
  if(!token)return fail("NOT_AUTHORIZED");
  const a=command?.action,validId=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(x);
  if(a==="parent-waitlist-view"?Object.keys(command).length!==1:a==="parent-waitlist-join"?Object.keys(command).length!==4||typeof command.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(command.day)||![10,11,13,14,15,16,17,19,20,21].includes(command.hour)||!validId(command.requestId):!["parent-waitlist-accept","parent-waitlist-decline"].includes(a)||Object.keys(command).length!==2||!validId(command.offerId))return fail("INVALID_INPUT");
  const started=generation,bearer=token,r=await call(command,bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(!["WAITLIST_READY","JOINED","ALREADY_JOINED","ALREADY_COMMITTED","ACCEPTED","DECLINED"].includes(r.status)||Object.keys(r).length!==3||!validWaitlist(r.waitlist))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,waitlist:r.waitlist};
 }
 async function bookingHistory(){
  if(!token)return fail("NOT_AUTHORIZED");
  const started=generation,bearer=token,r=await call({action:"parent-booking-history"},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");
  if(!r.ok)return fail(r.status);
  if(r.status!=="BOOKING_HISTORY"||Object.keys(r).length!==3||!validBookingHistory(r.history))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,bookingHistory:r.history};
 }
 async function deposit(action="status"){
  if(!token)return fail("NOT_AUTHORIZED");if(!["status","create","verify"].includes(action))return fail("INVALID_INPUT");
  const started=generation,bearer=token,r=await call({action:"parent-deposit-"+action},bearer);
  if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");if(!r.ok)return fail(r.status);
  const d=r.deposit;
  if(r.status!=="DEPOSIT_STATUS"||Object.keys(r).length!==3||!d||Object.keys(d).length!==8||!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.month)||typeof d.required!=="boolean"||![0,5000].includes(d.held)||![0,5000].includes(d.due)||d.amountMinor!==5000||d.currency!=="MYR"||!["pending","reconciliation-required","held","required","clear"].includes(d.status)||!(d.status==="pending"?allowedSandboxCheckoutUrl(d.checkoutUrl):d.checkoutUrl===null))return fail("AUTH_UNAVAILABLE");
  return {ok:true,status:r.status,deposit:d};
 }
 async function pinRecovery(reset){
 if(!token)return fail("NOT_AUTHORIZED");
 if(reset!==undefined&&(!reset||Object.keys(reset).length!==3||!/^[a-f0-9]{32}$/.test(reset.requestId??"")||typeof reset.pin!=="string"||!/^\d{6}$/.test(reset.pin)||reset.confirmPin!==reset.pin))return fail("INVALID_INPUT");
 const started=generation,bearer=token,r=await call(reset?{action:"parent-pin-recovery-reset",requestId:reset.requestId,pin:reset.pin,confirmPin:reset.confirmPin}:{action:"parent-pin-recovery-status"},bearer);
 if(started!==generation||token!==bearer)return fail("NOT_AUTHORIZED");if(!r.ok)return fail(r.status);
 if(reset)return r.status==="PIN_RESET"&&Object.keys(r).length===3&&typeof r.nickname==="string"&&/^[A-Za-z][A-Za-z0-9_-]{2,23}$/.test(r.nickname)?{ok:true,status:r.status}:fail("AUTH_UNAVAILABLE");
 return r.status==="PIN_RECOVERY"&&Object.keys(r).length===3&&validRecoveryView(r.recovery)?{ok:true,status:r.status,recovery:r.recovery}:fail("AUTH_UNAVAILABLE");
 }
 return {verify,consent,logout,checkout,registrationStatus,registrationCheckout,studentDetails,recoverStudent,checkNickname,enroll,renewal,history,availability,book,upcoming,cancelBooking,rescheduleBooking,waitlist,bookingHistory,deposit,pinRecovery};
}

export function allowedSandboxCheckoutUrl(value){return typeof value==="string"&&value.length<=2048&&/^https:\/\/(?:secure)?checkout\.sandbox\.hit-pay\.com\/payment-request\/(?:@?[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\/?(?:\?[A-Za-z0-9_~.%=&+-]+)?$/.test(value);}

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

export function validRegistrationDate(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<"1900-01-01")return false;
 const d=new Date(value+"T00:00:00Z");
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value&&value<=new Date(Date.now()+28800000).toISOString().slice(0,10);
}
