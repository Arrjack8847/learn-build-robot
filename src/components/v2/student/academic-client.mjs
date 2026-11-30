// Canonical read-only student transport. No authority, mutation or PDF byte transport.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const level=x=>Number.isInteger(x)&&x>=1&&x<=6;
const wix=x=>typeof x==='string'&&x===x.trim()&&/^https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[a-z0-9_]+\.pdf$/i.test(x);
const pathOK=x=>typeof x==='string'&&(/^\/(?:projects|quiz)\/[a-z0-9_-]{1,128}$/.test(x)||/^\/practical\/[a-z0-9_-]{1,128}\?mode=(?:learning|building)$/.test(x)||/^\/practical\/level-[1-6]\/final-build$/.test(x));
export function createAcademicClient(fetcher=globalThis.fetch,mode='verified'){
 if(typeof fetcher!=='function'||(mode!=='verified'&&(mode!=='isolated-fixture'||fetcher===globalThis.fetch)))throw Error('INVALID_SCOPE');
 const source=mode==='isolated-fixture'?'fixture':'verified';
 async function get(operation,params,signal){
  if(signal?.aborted)throw Error('FORBIDDEN');
  const query=new URLSearchParams(params).toString();
  const response=await fetcher('/api/v2/learning/'+operation+(query?'?'+query:''),{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'},signal});
  if(signal?.aborted||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('UNAVAILABLE');
  const r=await response.json();if(signal?.aborted||!r||typeof r.ok!=='boolean'||!token(r.requestId)||!stamp(r.serverNow))throw Error('UNAVAILABLE');
  if(!r.ok)throw Error(typeof r.code==='string'?r.code:'UNAVAILABLE');
  if(!response.ok||r.source!==source||!token(r.version)||!r.value||typeof r.value!=='object'||Array.isArray(r.value))throw Error('UNAVAILABLE');
  return r;
 }
 return {history:signal=>get('history',{},signal),resume:(l,signal)=>{if(!level(l))throw Error('INVALID_INPUT');return get('resume',{level:String(l)},signal);},quizReview:(id,signal)=>{if(!token(id))throw Error('INVALID_INPUT');return get('quiz-review',{attemptId:id},signal);},courseAccess:(path,signal)=>{if(!pathOK(path))throw Error('INVALID_INPUT');return get('course-access',{path},signal);},documentAccess:(path,id,signal)=>{if(!/^\/projects\/[a-z0-9_-]{1,128}$/.test(path)||typeof id!=='string'||!/^pdf-\d{4}$/.test(id))throw Error('INVALID_INPUT');return get('course-access',{path,documentId:id},signal);}};
}
export function courseFence(r,source,version,earliest,latest,deadline,elapsed=0){
 if(r?.ok!==true||r.source!==source||!token(version)||r.version!==version||!stamp(earliest)||!stamp(latest)||!stamp(deadline)||!stamp(r.serverNow)||r.serverNow<earliest||r.serverNow>latest||r.value?.serverNow!==r.serverNow||!stamp(r.value.validUntil)||r.value.validUntil>deadline||!Number.isFinite(elapsed)||elapsed<0||latest+elapsed>=r.value.validUntil)return null;
 return {validUntil:r.value.validUntil,serverNow:r.serverNow};
}
export function documentFence(r,source,version,earliest,latest,deadline,elapsed=0){
 const f=courseFence(r,source,version,earliest,latest,deadline,elapsed);return f&&wix(r.value.url)?{...f,url:r.value.url}:null;
}
// Historical review is server-graded and only for a previously listed submitted attempt.
export function projectQuizReview(r,source,listed,earliest,latest){
 if(!listed||!token(listed.attemptId)||r?.ok!==true||r.source!==source||!token(r.version)||!stamp(r.serverNow)||!stamp(earliest)||!stamp(latest)||r.serverNow<earliest||r.serverNow>latest)return null;
 const v=r.value,g=v?.result;if(v?.id!==listed.attemptId||v.activityId!==listed.activityId||v.level!==listed.level||v.state!=='submitted'||g?.ok!==true||g.correctCount!==listed.score||g.passed!==listed.passed||!Array.isArray(g.review)||g.review.length!==5)return null;
 const rows=g.review;if(new Set(rows.map(q=>q?.id)).size!==5||rows.some(q=>!q||!token(q.id)||typeof q.prompt!=='string'||!q.prompt.trim()||!Array.isArray(q.choices)||q.choices.length!==4||q.choices.some(c=>typeof c!=='string'||!c.trim())||![q.selectedIndex,q.correctIndex].every(i=>Number.isInteger(i)&&i>=0&&i<4)||typeof q.explanation!=='string'||!q.explanation.trim()))return null;
 const score=rows.filter(q=>q.selectedIndex===q.correctIndex).length;if(score!==g.correctCount||g.passed!==(score>=4))return null;
 return {attemptId:v.id,level:v.level,score,passed:g.passed,questions:rows.map(({id,prompt,choices,selectedIndex,correctIndex,explanation})=>({id,prompt,choices:[...choices],selectedIndex,correctIndex,explanation}))};
}
