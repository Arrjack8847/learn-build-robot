// Canonical notification preference transport; no policy or delivery authority.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const path='/api/v2/student/notification-preferences';
export function preferenceView(r,source){
 if(r?.ok!==true||!['verified','fixture'].includes(source)||r.source!==source||!token(r.version)||!stamp(r.serverNow)||!exact(r.value,['policyVersion','preferences'])||!token(r.value.policyVersion))return null;
 const p=r.value.preferences;if(!Array.isArray(p)||p.length>30||p.some(x=>!exact(x,['kind','enabled'])||!token(x.kind)||typeof x.enabled!=='boolean')||new Set(p.map(x=>x.kind)).size!==p.length)return null;
 return {source,version:r.version,serverNow:r.serverNow,policyVersion:r.value.policyVersion,preferences:p.map(({kind,enabled})=>({kind,enabled}))};
}
export function createNotificationClient(fetcher=globalThis.fetch,mode='verified'){
 if(typeof fetcher!=='function'||(mode!=='verified'&&(mode!=='isolated-fixture'||fetcher===globalThis.fetch)))throw Error('INVALID_SCOPE');
 const source=mode==='isolated-fixture'?'fixture':'verified';let updating=false;
 async function request(method,body,signal){
  if(signal?.aborted)throw Error('FORBIDDEN');
  const r=await fetcher(path,{method,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json','X-STEM-Student-Auth':'1',...(method==='POST'?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal});
  if(signal?.aborted||!r.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('UNAVAILABLE');
  const v=await r.json();if(signal?.aborted||!v||typeof v.ok!=='boolean'||!token(v.requestId)||!stamp(v.serverNow))throw Error('UNAVAILABLE');
  if(!v.ok){if(!r.ok&&['UNAUTHENTICATED','FORBIDDEN','INVALID_INPUT','CONFLICT','POLICY_PENDING'].includes(v.code))throw Error(v.code);throw Error('RECONCILIATION_REQUIRED');}
  if(!r.ok||v.source!==source||!token(v.version))throw Error('UNAVAILABLE');return v;
 }
 async function read(signal){const r=await request('GET',null,signal),view=preferenceView(r,source);if(!view)throw Error('UNAVAILABLE');return view;}
 async function update(view,kind,enabled,signal){
  if(updating)throw Error('RECONCILIATION_REQUIRED');
  if(signal?.aborted||view?.source!==source||!token(view?.version)||!token(view?.policyVersion)||!Array.isArray(view?.preferences)||!token(kind)||typeof enabled!=='boolean'||view.preferences.filter(p=>p.kind===kind).length!==1||view.preferences.find(p=>p.kind===kind).enabled===enabled)throw Error('INVALID_INPUT');
  updating=true;
  try{const r=await request('POST',{expectedVersion:view.version,policyVersion:view.policyVersion,kind,enabled},signal);if(r.version===view.version||!exact(r.value,['kind','enabled','policyVersion'])||r.value.kind!==kind||r.value.enabled!==enabled||r.value.policyVersion!==view.policyVersion)throw Error('RECONCILIATION_REQUIRED');return {version:r.version,policyVersion:r.value.policyVersion,kind,enabled};}
  catch(e){if(['UNAUTHENTICATED','FORBIDDEN','INVALID_INPUT','CONFLICT','POLICY_PENDING'].includes(e?.message))throw e;throw Error('RECONCILIATION_REQUIRED');}finally{updating=false;}
 }
 return {read,update};
}
