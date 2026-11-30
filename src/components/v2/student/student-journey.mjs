import {studentSourceMatches} from "./student-state.mjs";
export function previewAllowed(dev, mode){return dev===true&&mode==="fixture";}

export function slotList(view,day,activity,principal){
 if(!view||view.studentId!==principal||!principal||!["robotics","drone"].includes(activity)||!Array.isArray(view.slots))return [];
 return view.slots.filter(s=>s.day===day&&s.activity===activity&&Number.isFinite(s.startAt)&&s.startAt>view.serverNow&&Number.isInteger(s.remaining)&&s.remaining>=0&&s.remaining<=s.capacity&&typeof s.id==="string"&&!!s.version).sort((a,b)=>a.startAt-b.startAt);
}

export function slotCommand(view,slot,principal,mode="verified"){
 if(!view||!studentSourceMatches(view.source,mode)||view.membership!=="active"||view.bookingPolicy!=="ready"||!slot)return null;
 const current=slotList(view,slot.day,slot.activity,principal).find(s=>s.id===slot.id&&s.version===slot.version);
 if(!current)return null;
 return {kind:current.remaining===0?"join-waitlist":"book",slotId:current.id,version:current.version};
}

export function grantDisplay(view,grant,principal,elapsed,mode="verified"){
 if(!view||view.studentId!==principal||!principal||view.membership!=="active"||!studentSourceMatches(view.source,mode)||(grant&&grant.studentId!==principal))return {state:"locked",seconds:0};
 // Safe negative status may be projected without a private grant locator.
 if(view.grant!=="active")return {state:view.grant==="other-device"?"other-device":view.grant==="policy-pending"?"pending":view.grant==="expired"?"expired":"locked",seconds:0};
 if(!grant||grant.state!=="active")return {state:"locked",seconds:0};
 if(!Number.isFinite(grant.endsAt)||!Number.isFinite(view.serverNow)||!Number.isFinite(elapsed)||elapsed<0)return {state:"locked",seconds:0};
 const seconds=Math.max(0,Math.ceil((grant.endsAt-view.serverNow-elapsed)/1000));
 return {state:seconds>0?"active":"expired",seconds};
}

export function completionPayload(attempt,expected,input){
 if(!attempt||attempt.id!==expected||!expected||attempt.source!=="verified"||attempt.state!=="open"||attempt.consent!=="verified"||attempt.payment!=="verified")return null;
 if(typeof input.name!=="string"||!input.name.trim()||typeof input.nickname!=="string"||!input.nickname.trim()||typeof input.pin!=="string"||!/^[0-9]{6}$/.test(input.pin)||typeof input.dob!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(input.dob))return null;
 const d=new Date(input.dob+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==input.dob)return null;
 return {attemptId:expected,name:input.name.trim(),dob:input.dob,nickname:input.nickname.trim(),pin:input.pin};
}

export function visibleAwards(view,principal){
 if(!view||view.studentId!==principal||!principal)return [];
 return Array.isArray(view.awards)?view.awards.filter(a=>a.studentId===principal).map(a=>({id:a.id,title:a.title,kind:a.kind})): [];
}
