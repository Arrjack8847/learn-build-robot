// Safe projection of an already authorized, immutable assigned course snapshot.
// No URL disclosure, answer keys, completion claims or independent authority.
const token=x=>typeof x==='string'&&x===x.trim()&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=='absent';
const mode=x=>['learning','building','quiz'].includes(x);
const project=x=>typeof x==='string'&&x===x.trim()&&/^[a-z0-9_-]{1,128}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
export function projectAssignedCourse({route,catalog,canEnterFinalBuild,listDocuments=()=>[]}){
 const l=route?.location;
 if(!l||route.kind!==l.kind||l.scope!=='protected'||!Number.isInteger(route.level)||route.level<1||route.level>6||catalog?.level!==route.level||catalog.approved!==true||!token(catalog.version)||!Array.isArray(catalog.activities))return null;
 const base={kind:l.kind,level:route.level,contentVersion:catalog.version};
 if(l.kind==='challenge')return canEnterFinalBuild===true?{...base,activities:[],documents:[]}:null;
 if(l.kind==='level'||l.kind==='category')return {...base,activities:[],documents:[]};
 if(!['activity','project','quiz'].includes(l.kind)||!project(l.projectId))return null;
 if(l.kind==='activity'&&!['learning','building'].includes(l.mode))return null;
 const wanted=l.kind==='quiz'?'quiz':l.kind==='activity'?l.mode:null;
 const assigned=catalog.activities.filter(a=>a.projectId===l.projectId&&token(a.id)&&mode(a.mode)&&(wanted?a.mode===wanted:a.mode!=='quiz'));
 if(!assigned.length||new Set(assigned.map(a=>a.id)).size!==assigned.length)return null;
 if(l.slide!==undefined&&(!positive(l.slide)||!assigned.some(a=>positive(a.maxPosition)&&l.slide<=a.maxPosition)))return null;
 const docs=l.kind==='quiz'?[]:listDocuments(l.projectId);
 if(!Array.isArray(docs)||docs.length>100||new Set(docs.map(d=>d?.id)).size!==docs.length||docs.some(d=>typeof d?.id!=='string'||!/^pdf-\d{4}$/.test(d.id)||typeof d.label!=='string'||!d.label.trim()||d.label.length>200||/[\u0000-\u001f\u007f]/.test(d.label)))return null;
 return {...base,projectId:l.projectId,...(wanted?{mode:wanted}:{}),activities:assigned.map(a=>({activityId:a.id,mode:a.mode})),documents:docs.map(d=>({id:d.id,label:d.label}))};
}

// Local deadline is presentation-only; requestDocument must always perform fresh server authorization.
export function courseSnapshotActive(snapshot,monotonicNow){
 return Number.isSafeInteger(snapshot?.serverNow)&&snapshot.serverNow>=0&&Number.isSafeInteger(snapshot.validUntil)&&snapshot.validUntil>snapshot.serverNow&&Number.isFinite(snapshot.receivedAtMonotonic)&&snapshot.receivedAtMonotonic>=0&&Number.isFinite(monotonicNow)&&monotonicNow>=snapshot.receivedAtMonotonic&&snapshot.serverNow+monotonicNow-snapshot.receivedAtMonotonic<snapshot.validUntil;
}
const wixUrl=x=>typeof x==='string'&&x===x.trim()&&/^https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[a-z0-9_]+\.pdf$/i.test(x);
// Open a blank, isolated tab synchronously, never expose an external href until a fresh read succeeds.
export async function openAuthorizedCourseDocument({view,documentId,signal,isCurrent,requestDocument,openWindow}){
 let tab;
 try{
  if(signal?.aborted||!isCurrent()||!/^pdf-\d{4}$/.test(documentId)||!view?.documents?.some(d=>d.id===documentId))return false;
  tab=openWindow();if(!tab)return false;
  const url=await requestDocument(documentId,signal);
  if(signal?.aborted||!isCurrent()||!wixUrl(url))throw Error('REFERENCE_UNAVAILABLE');
  tab.navigate(url);return true;
 }catch{try{tab?.close();}catch{}return false;}
}
