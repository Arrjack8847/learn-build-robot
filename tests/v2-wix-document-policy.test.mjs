import test from 'node:test';
import assert from 'node:assert/strict';
import {isWixPdfUrl,isWixRobotImage,wixReference,safeWixReference,createWixLinkReader} from '../scripts/j12345/v2-wix-document-policy.mjs';
import {bindExistingCurriculum,REGISTERED_VARIANT_COUNTS} from '../scripts/j12345/v2-curriculum-binding.mjs';
const base='https://fe3fa828-9f74-45e8-97f7-8d00cbb7fba0.usrfiles.com/ugd/';
const url=base+'78042f_a.pdf',image='https://static.wixstatic.com/media/78042f_a~mv2.webp';
const candidate={projectId:'robot-1',variantId:'robot:basic',sourceUrl:url,imageUrl:image,title:'Robot',page:2,crop:{x:0,y:0,width:1,height:1},sourceLimited:false};
test('exact Wix-only PDF and robot image URL policy rejects local paths, foreign hosts, queries and substitution',()=>{
 assert.equal(isWixPdfUrl(url),true);assert.equal(isWixRobotImage(image),true);
 for(const bad of ['/manual.pdf','/api/dev/j5/pdf/pdf-0001','https://example.org/a.pdf',url+'?x=1',url+'#page=1',base+'../a.pdf',url.replace('.com/','.com.evil/')])assert.equal(isWixPdfUrl(bad),false);
 assert.equal(wixReference(candidate,()=>base+'different.pdf'),null);assert.equal(wixReference(candidate,()=>null),null);
 assert.equal(wixReference({...candidate,imageUrl:'https://outside.invalid/a.webp'},()=>url),null);
 const r=wixReference(candidate,()=>url);assert.deepEqual(safeWixReference(r),r);assert.equal(r.imageUrl,image);assert.equal(r.page,2);
 assert.equal(safeWixReference({...r,crop:{x:0.9,y:0,width:0.2,height:1}}),null);
});
const counts=REGISTERED_VARIANT_COUNTS;
const assignment={approved:true,version:'approved',levels:Array.from({length:6},(_,i)=>({level:i+1,title:'Level '+(i+1),version:'v'+i,activities:['learning','building','quiz'].map(mode=>({id:mode,projectId:'robot-'+(i+1),mode,maxPosition:10}))}))};
const deps={getProject:id=>({level:Number(id.split('-')[1])}),resolveQuiz:()=>Array.from({length:5},(_,i)=>({id:'q'+i,prompt:'Q',choices:['a','b','c','d'],correctIndex:0,explanation:'E'})),resolveCandidates:l=>Array.from({length:counts[l-1]},(_,i)=>({...candidate,projectId:'robot-'+l,variantId:'variant:'+i,sourceUrl:base+'robot_'+l+'_'+i+'.pdf',imageUrl:i===0?image:null})),resolveWixPdf:source=>source,requireRegisteredInventory:true};
test('Wix-only binding preserves exact six-level inventory and 298 unique variant identities',()=>{
 const c=bindExistingCurriculum(assignment,deps);assert.ok(c);assert.deepEqual(c.levels.map(l=>l.variants.length),[60,60,42,50,45,41]);const variants=c.levels.flatMap(l=>l.variants);
 assert.equal(new Set(variants.map(v=>v.id)).size,298);assert.ok(variants.every(v=>v.reference.mode==='wix-link'&&isWixPdfUrl(v.reference.url)));assert.equal(variants.filter(v=>v.reference.imageUrl===image).length,6);
 assert.equal(bindExistingCurriculum(assignment,{...deps,resolveCandidates:l=>l===6?deps.resolveCandidates(l).slice(1):deps.resolveCandidates(l)}),null);
 assert.equal(bindExistingCurriculum(assignment,{...deps,resolveWixPdf:()=>null}),null);
 assert.equal(bindExistingCurriculum({...assignment,approved:false},deps),null);
});
test('Wix link disclosure requires exact assigned document and fresh course authorization',async()=>{
 let active=true,now=1000,calls=0;const read=createWixLinkReader({scope:'isolated-local-test',lookupDocument:id=>id==='pdf-0001'?{id,url,coursePaths:['/projects/robot-1']}:null,learning:{authorizeCourse:async(actor,path,resolver)=>{calls++;return active&&actor==='student'&&resolver(path)?{ok:true,version:'fence-v1',serverNow:1000,value:{validUntil:2000,serverNow:1000}}:{ok:false,code:'FORBIDDEN'};}},resolveCourseResource:path=>path==='/projects/robot-1'?{level:1}:null,clock:()=>now});
 assert.equal((await read('student','pdf-0001','/projects/robot-2')).ok,false);assert.equal(calls,0);
 assert.equal((await read('sibling','pdf-0001','/projects/robot-1')).code,'FORBIDDEN');
 assert.deepEqual(await read('student','pdf-0001','/projects/robot-1'),{ok:true,version:'fence-v1',serverNow:1000,value:{url,validUntil:2000,serverNow:1000}});
 now=2000;assert.equal((await read('student','pdf-0001','/projects/robot-1')).code,'GRANT_EXPIRED');active=false;assert.equal((await read('student','pdf-0001','/projects/robot-1')).code,'FORBIDDEN');
});

test('Wix disclosure fails closed when fenced version or snapshot clock is missing or inconsistent',async()=>{
 for(const envelope of [{ok:true,value:{validUntil:2000,serverNow:1000}},{ok:true,version:'fence-v1',serverNow:999,value:{validUntil:2000,serverNow:1000}},{ok:true,version:'absent',serverNow:1000,value:{validUntil:2000,serverNow:1000}}]){
  const read=createWixLinkReader({scope:'isolated-local-test',lookupDocument:id=>({id,url,coursePaths:['/projects/robot-1']}),learning:{authorizeCourse:()=>envelope},resolveCourseResource:()=>({level:1}),clock:()=>1000});
  assert.equal((await read('student','pdf-0001','/projects/robot-1')).ok,false);
 }
});
