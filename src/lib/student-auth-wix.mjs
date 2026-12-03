// M1.1: direct Wix transport, not a same-origin business proxy.
export const STUDENT_AUTH_URL="https://designerbestemread.wixstudio.com/my-site-1/_functions/bsrStudentAuth?siteRevision=9e800b692dcd512ecc3f69a09d10c3dde48d8f8f&branchId=main";
const key="bsr.m1.student-session.v1";
const actions=new Set(["request","verify","list","sign-in","status","logout","progress-save"]);
const token=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{43}$/.test(v);
const invalid=()=>({ok:false,status:"AUTH_UNAVAILABLE"});
function endpoint(raw){
 const url=new URL(raw);
 if(url.origin!=="https://designerbestemread.wixstudio.com"||!["/my-site-1/_functions/bsrStudentAuth","/my-site-1/_functions-dev/bsrStudentAuth"].includes(url.pathname)||url.username||url.password||url.hash)throw Error("INVALID_ENDPOINT");
 if([...url.searchParams.keys()].some(k=>!["siteRevision","branchId"].includes(k))||url.searchParams.getAll("siteRevision").length>1||url.searchParams.getAll("branchId").length>1||(url.searchParams.has("branchId")&&url.searchParams.get("branchId")!=="main")||(url.searchParams.has("siteRevision")&&!/^[a-f0-9]{40}$/.test(url.searchParams.get("siteRevision"))))throw Error("INVALID_ENDPOINT");
 return url.href;
}
const empty=()=>({student:"",proof:""});
function load(storage){
 const raw=storage.getItem(key);
 if(!raw)return empty();
 try{const s=JSON.parse(raw);return {student:token(s?.student)?s.student:"",proof:token(s?.proof)?s.proof:""};}catch{return empty();}
}
export function createDirectStudentAuth({storage,request=fetch,url=STUDENT_AUTH_URL}){
 const target=endpoint(url);
 // Only opaque, short-lived tokens in the current browser tab; never PINs, OTPs, or localStorage.
 function save(s){if(s.student||s.proof)storage.setItem(key,JSON.stringify(s));else storage.removeItem(key);}
 return async function auth(action,body,expectedStudent){
  if(!actions.has(action))return invalid();
  try{
   const previous=load(storage);
   if(action==="progress-save"&&(!previous.student||previous.student!==expectedStudent||previous.proof))return {ok:false,status:"STUDENT_AUTH_REQUIRED"};
   const result=await request(target,{method:"POST",mode:"cors",credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000),headers:{"Content-Type":"application/json",...(previous.student?{Authorization:"Bearer "+previous.student}:{}),...(previous.proof?{"X-BSR-Student-Proof":previous.proof}:{})},body:JSON.stringify({...body,action})});
   const data=await result.json();
   if(typeof data?.ok!=="boolean"||typeof data.status!=="string"||result.ok!==data.ok)return invalid();
   if(!data.ok)return {ok:false,status:data.status};
   const current=load(storage);
   if(current.student!==previous.student||current.proof!==previous.proof)return invalid();
   if(action==="verify"){
    if(data.status!=="EMAIL_VERIFIED"||!token(data.proofToken))return invalid();
    save({proof:data.proofToken,student:""});
   }else if(action==="sign-in"){
    if(data.status!=="VERIFIED"||!token(data.studentToken))return invalid();
    save({student:data.studentToken,proof:""});
   }else if(action==="logout"){
    if(data.status!=="SIGNED_OUT")return invalid();
    save(empty());
   }else if(action==="progress-save"){
    if(data.status!=="PROGRESS_SAVED")return invalid();
   }else if(action==="status"){
    if(data.status==="NOT_VERIFIED"){if(current.student)save({...current,student:""});}
    else if(data.status!=="VERIFIED"||!previous.student||typeof data.student?.id!=="string"||!data.student.id||typeof data.student?.name!=="string")return invalid();
   }else if(action==="list"&&(!Array.isArray(data.students)||data.students.some(s=>typeof s?.id!=="string"||typeof s?.name!=="string")))return invalid();
   // Do not expose the proof/session bearer tokens to React components.
   return {ok:true,status:data.status,...(action==="status"&&data.status==="VERIFIED"?{student:{id:data.student.id,name:data.student.name}}:{}),...(action==="list"?{students:data.students.map(s=>({id:s.id,name:s.name}))}:{})};
  }catch{return invalid();}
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
