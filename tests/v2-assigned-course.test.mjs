import test from 'node:test';
import assert from 'node:assert/strict';
import {projectAssignedCourse} from '../scripts/j12345/v2-assigned-course.mjs';
const catalog={level:1,approved:true,version:'content-v1',activities:[{id:'learn-a',projectId:'robot-a',mode:'learning',maxPosition:10},{id:'build-b',projectId:'robot-b',mode:'building',maxPosition:8},{id:'quiz-a',projectId:'robot-a',mode:'quiz',questions:[{correctIndex:2}]}]};
const route=(kind,fields={})=>({kind,level:1,location:{kind,scope:'protected',...fields}});
const read=(r,extra={})=>projectAssignedCourse({route:r,catalog,listDocuments:()=>[{id:'pdf-0001',label:'Official reference.pdf',url:'private-url',sourcePath:'private-path'}],...extra});
test('assigned project and mode checked, not only unlocked level',()=>{
 assert.deepEqual(read(route('activity',{projectId:'robot-a',mode:'learning'})).activities,[{activityId:'learn-a',mode:'learning'}]);
 for(const r of [route('activity',{projectId:'robot-a',mode:'building'}),route('activity',{projectId:'robot-c',mode:'learning'}),route('project',{projectId:'robot-c'}),route('quiz',{projectId:'robot-b'}),route('activity',{projectId:'robot-a',mode:'learning',slide:11})])assert.equal(read(r),null);
 assert.ok(read(route('activity',{projectId:'robot-a',mode:'learning',slide:10})));
 assert.ok(read(route('project',{projectId:'robot-b'})));
});
test('reference selector projection excludes URLs, source paths and grading material',()=>{
 const r=read(route('activity',{projectId:'robot-a',mode:'learning'}));assert.deepEqual(r.documents,[{id:'pdf-0001',label:'Official reference.pdf'}]);assert.doesNotMatch(JSON.stringify(r),/private-url|private-path|correctIndex/);
 const q=read(route('quiz',{projectId:'robot-a'}),{listDocuments:()=>assert.fail('quiz document lookup')});assert.deepEqual(q.documents,[]);assert.doesNotMatch(JSON.stringify(q),/questions|correctIndex/);
});
test('challenge is unavailable before prerequisites; shell routes reveal no documents',()=>{
 assert.equal(read(route('challenge')),null);assert.ok(read(route('challenge'),{canEnterFinalBuild:true}));for(const kind of ['level','category'])assert.deepEqual(read(route(kind),{listDocuments:()=>assert.fail('shell document lookup')}).documents,[]);
});
test('invalid snapshots and ambiguous document selectors fail closed',()=>{
 const r=route('project',{projectId:'robot-a'});assert.equal(read(r,{catalog:{...catalog,approved:false}}),null);assert.equal(read({...r,level:2}),null);assert.equal(read({...r,location:undefined}),null);
 for(const docs of [[{id:'bad',label:'x'}],[{id:'pdf-0001',label:'x\n'}],[{id:'pdf-0001',label:'x'},{id:'pdf-0001',label:'y'}]])assert.equal(read(r,{listDocuments:()=>docs}),null);
});

import {courseSnapshotActive,openAuthorizedCourseDocument} from '../scripts/j12345/v2-assigned-course.mjs';
test('presentation expiry is exclusive and rejects clock reversal',()=>{
 const s={serverNow:100,validUntil:200,receivedAtMonotonic:50};assert.equal(courseSnapshotActive(s,50),true);assert.equal(courseSnapshotActive(s,149),true);for(const now of [49,150,151,NaN])assert.equal(courseSnapshotActive(s,now),false);assert.equal(courseSnapshotActive({...s,validUntil:100},50),false);
});
test('document open uses a fresh selector read; bad URLs, cancellation and changed view close the blank tab',async()=>{
 const view=read(route('project',{projectId:'robot-a'})),url='https://fe3fa828-9f74-45e8-97f7-8d00cbb7fba0.usrfiles.com/ugd/a.pdf';
 let current=true,opened=0,closed=0,calls=0,navigated=[];const c=new AbortController();
 const args={view,documentId:'pdf-0001',signal:c.signal,isCurrent:()=>current,requestDocument:async(id,signal)=>{calls++;assert.equal(id,'pdf-0001');assert.equal(signal,c.signal);return url;},openWindow:()=>{opened++;return {navigate:u=>navigated.push(u),close:()=>closed++};}};
 assert.equal(await openAuthorizedCourseDocument({...args,documentId:'pdf-9999'}),false);assert.equal(opened,0);assert.equal(await openAuthorizedCourseDocument(args),true);assert.deepEqual(navigated,[url]);assert.equal(calls,1);
 assert.equal(await openAuthorizedCourseDocument({...args,requestDocument:async()=>url+'?x=1'}),false);
 assert.equal(await openAuthorizedCourseDocument({...args,requestDocument:async()=>{current=false;return url;}}),false);current=true;
 assert.equal(await openAuthorizedCourseDocument({...args,requestDocument:async()=>{c.abort();return url;}}),false);assert.equal(closed,3);assert.deepEqual(navigated,[url]);assert.equal(await openAuthorizedCourseDocument(args),false);assert.equal(opened,4);
});
