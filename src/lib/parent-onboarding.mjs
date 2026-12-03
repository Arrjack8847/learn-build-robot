import {STUDENT_AUTH_URL} from "./student-auth-wix.mjs";
// P1 has no session authority. Never attach student/parent tokens or persist an email.
export async function submitParentEmail(email,request=fetch){
 const fail=status=>({ok:false,status});
 if(typeof email!=="string"||!email.trim()||email.length>254)return fail("INVALID_INPUT");
 try{
  const r=await request(STUDENT_AUTH_URL,{method:"POST",mode:"cors",credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000),headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"parent-email-submit",email:email.trim().toLowerCase()})});
  const data=await r.json();
  if(data?.ok===true&&r.ok&&data.status==="PARENT_EMAIL_ACCEPTED"&&Object.keys(data).length===2)return {ok:true,status:data.status};
  if(data?.ok===false&&!r.ok&&typeof data.status==="string")return fail(data.status);
  return fail("AUTH_UNAVAILABLE");
 }catch{return fail("AUTH_UNAVAILABLE");}
}
