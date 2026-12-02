// Isolated same-authority preference service and protected HTTP adapter; no route or provider activation.
import {randomUUID} from 'node:crypto';
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const fail=code=>({ok:false,code});
const principal=x=>x?.principal?.role==='student'&&token(x.principal.studentId)&&token(x.principal.version)&&token(x.deviceId)?x:null;
const same=(a,b)=>a&&b&&a.principal.studentId===b.principal.studentId&&a.principal.version===b.principal.version&&a.deviceId===b.deviceId;
const policyValid=x=>exact(x,['version','optionalKinds'])&&token(x.version)&&Array.isArray(x.optionalKinds)&&x.optionalKinds.length<=30&&x.optionalKinds.every(token)&&new Set(x.optionalKinds).size===x.optionalKinds.length;
const records=(s,id)=>{const rows=(s.notificationPreferences??[]).filter(q=>q.studentId===id);if(rows.some(q=>!token(q.kind)||typeof q.enabled!=='boolean')||new Set(rows.map(q=>q.kind)).size!==rows.length)throw Error('INVALID_PREFERENCES');return rows;};
export function createStudentNotificationPreferences({store,auth,clock=Date.now,resolvePolicy,newId=randomUUID}){
 const ctx=(r,s,t)=>principal(auth.resolveSnapshot(r,s,t));
 const policy=(p,s,t)=>typeof resolvePolicy==='function'?resolvePolicy(structuredClone({principal:p.principal,state:s,now:t})):null;
 async function read(request){try{const snap=await store.read(),p=ctx(request,snap.state,clock());if(!p)return fail('UNAUTHENTICATED');const live=await store.read(),now=clock(),fresh=ctx(request,live.state,now);if(!same(p,fresh))return fail('FORBIDDEN');if(live.version!==snap.version)return fail('CONFLICT');const approved=policy(fresh,live.state,now);if(!policyValid(approved))return fail('POLICY_PENDING');const rs=records(live.state,p.principal.studentId);return {ok:true,version:live.version,value:{policyVersion:approved.version,preferences:approved.optionalKinds.map(kind=>({kind,enabled:rs.some(q=>q.kind===kind&&q.enabled&&q.policyVersion===approved.version)}))}};}catch{return fail('UNAVAILABLE');}}
 async function update(request,cmd){
  if(!exact(cmd,['expectedVersion','policyVersion','kind','enabled'])||![cmd.expectedVersion,cmd.policyVersion,cmd.kind].every(token)||typeof cmd.enabled!=='boolean')return fail('INVALID_INPUT');
  try{const snap=await store.read(),s=snap.state,now=clock(),p=ctx(request,s,now);if(!p)return fail('UNAUTHENTICATED');if(snap.version!==cmd.expectedVersion)return fail('CONFLICT');const approved=policy(p,s,now);if(!policyValid(approved)||approved.version!==cmd.policyVersion||!approved.optionalKinds.includes(cmd.kind))return fail('POLICY_PENDING');
   const id=p.principal.studentId;records(s,id);s.notificationPreferences??=[];s.notificationPreferences=s.notificationPreferences.filter(q=>q.studentId!==id||q.kind!==cmd.kind);s.notificationPreferences.push({studentId:id,kind:cmd.kind,enabled:cmd.enabled,policyVersion:approved.version});
   const version=newId();if(!token(version)||version===snap.version)return fail('UNAVAILABLE');const saved=await store.compareAndSet(snap.version,s,version,current=>{const at=clock(),fresh=ctx(request,current,at);if(!same(p,fresh))return false;const v=policy(fresh,current,at);return policyValid(v)&&v.version===approved.version&&v.optionalKinds.includes(cmd.kind);});
   return saved?.status==='committed'&&saved.version===version?{ok:true,version,value:{kind:cmd.kind,enabled:cmd.enabled,policyVersion:approved.version}}:fail(saved?.status==='conflict'?'CONFLICT':'RECONCILIATION_REQUIRED');
  }catch{return fail('RECONCILIATION_REQUIRED');}
 }
 return {read,update};
}
// Wrap existing notification policy and due selector. Mandatory classification is never inferred from kind names.
export function createNotificationPreferenceGate({classify,selectDue,notifications}){
 function allowed(row,state,now){try{const rule=typeof classify==='function'?classify(structuredClone({row,state,now})):null;if(!rule||!token(rule.policyVersion))return false;if(rule.mode==='required')return true;if(rule.mode!=='optional'||!token(row.studentId)||!token(row.kind))return false;return records(state,row.studentId).some(q=>q.kind===row.kind&&q.enabled&&q.policyVersion===rule.policyVersion);}catch{return false;}}
 return {selectDue:input=>typeof selectDue==='function'&&selectDue(input)===true&&(input.action==='reconcile'||allowed(input.row,input.state,input.now)),notifications:{...notifications,isDue:(row,state,now)=>allowed(row,state,now)&&(typeof notifications?.isDue==='function'&&notifications.isDue(row,state,now)===true)}};
}
export function createStudentNotificationHttp({scope,origin,service,clock=Date.now,newId=randomUUID}){
 if(scope!=='isolated-local-test'||new URL(origin).origin!==origin||!origin.startsWith('https://'))throw Error('LOCAL_SCOPE_REQUIRED');
 return async function handle(request){
  const reply=(status,body)=>new Response(JSON.stringify({...body,requestId:newId(),serverNow:clock()}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  try{const url=new URL(request.url),post=request.method==='POST';if(url.origin!==origin||url.pathname!=='/api/v2/student/notification-preferences'||url.search||!['GET','POST'].includes(request.method)||request.headers.get('sec-fetch-site')!=='same-origin'||request.headers.get('x-stem-student-auth')!=='1'||(post&&request.headers.get('origin')!==origin)||(request.headers.has('origin')&&request.headers.get('origin')!==origin))return reply(403,fail('FORBIDDEN'));
   let result;if(post){if(!request.headers.get('content-type')?.startsWith('application/json')||!request.body)return reply(400,fail('INVALID_INPUT'));const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',n=0;try{for(;;){const r=await reader.read();if(r.done)break;n+=r.value.byteLength;if(n>1024){await reader.cancel();return reply(400,fail('INVALID_INPUT'));}raw+=decoder.decode(r.value,{stream:true});}raw+=decoder.decode();result=await service.update(request,JSON.parse(raw));}catch{return reply(400,fail('INVALID_INPUT'));}finally{reader.releaseLock();}}else result=await service.read(request);
   if(result.ok)return reply(200,{...result,source:'fixture'});return reply(({UNAUTHENTICATED:401,FORBIDDEN:403,INVALID_INPUT:400,CONFLICT:409})[result.code]??503,result);
  }catch{return reply(503,fail('UNAVAILABLE'));}
 };
}
