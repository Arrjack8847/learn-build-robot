import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareAcademicEnrollment} from '../scripts/v2/backend/academic-enrollment.mjs';
import {openDevAuthority} from '../scripts/v2/backend/dev-authority.mjs';
function fixture(){const generated={ledger:{studentId:'s1',version:'initial-v1',progress:[],quizzes:[],builds:[],completedLevels:[],commands:[],audit:[]},catalog:{levels:Array.from({length:6},(_,i)=>({level:i+1,approved:true,version:'fictional-catalog-v1',activities:['learning','building','quiz'].map(mode=>({id:mode+i,mode}))}))}};return {state:{},studentId:'s1',now:1000,initializeAcademic:()=>generated,generated};}
test('server factory provisions an empty owner-bound ledger and immutable six-level assignment',()=>{const f=fixture(),r=prepareAcademicEnrollment(f);assert.deepEqual(r.ledger,f.generated.ledger);assert.deepEqual(r.assignment,{studentId:'s1',catalog:f.generated.catalog});f.generated.catalog.levels[0].approved=false;assert.equal(r.assignment.catalog.levels[0].approved,true);});
test('missing factory, pre-completed ledger, cross-student identity, duplicate assignments and unapproved requirements are denied',()=>{const f=fixture();assert.equal(prepareAcademicEnrollment({...f,initializeAcademic:null}),null);assert.equal(prepareAcademicEnrollment({...f,studentId:'s2'}),null);assert.equal(prepareAcademicEnrollment({...f,state:{catalogAssignments:[{studentId:'s1'}]}}),null);f.generated.ledger.completedLevels.push(1);assert.equal(prepareAcademicEnrollment(f),null);f.generated.ledger.completedLevels=[];f.generated.catalog.levels[0].approved=false;assert.equal(prepareAcademicEnrollment(f),null);f.generated.catalog.levels[0].approved=true;f.generated.catalog.levels[0].activities.pop();assert.equal(prepareAcademicEnrollment(f),null);});
test('existing SQLite authority persists student and academic initialization in the same CAS without partial writes',async()=>{const f=fixture(),dir=mkdtempSync(join(tmpdir(),'bes-enrollment-'));let a,b;try{a=openDevAuthority({file:join(dir,'db.sqlite'),scope:'isolated-local-test'});b=openDevAuthority({file:join(dir,'db.sqlite'),scope:'isolated-local-test'});const snap=await a.read(),r=prepareAcademicEnrollment({...f,state:snap.state});snap.state.students.push({id:'s1',normalizedNickname:'robot'});snap.state.learningLedgers=[r.ledger];snap.state.catalogAssignments=[r.assignment];const other=await b.read();assert.equal((await b.compareAndSet(other.version,other.state,'concurrent')).status,'committed');assert.equal((await a.compareAndSet(snap.version,snap.state,'stale')).status,'conflict');const fresh=await a.read();assert.equal(fresh.state.students.length,0);assert.equal(fresh.state.learningLedgers,undefined);const plan=prepareAcademicEnrollment({...f,state:fresh.state});fresh.state.students.push({id:'s1',normalizedNickname:'robot'});fresh.state.learningLedgers=[plan.ledger];fresh.state.catalogAssignments=[plan.assignment];assert.equal((await a.compareAndSet(fresh.version,fresh.state,'registered')).status,'committed');const after=await b.read();assert.equal(after.state.students.length,1);assert.equal(after.state.learningLedgers.length,1);assert.equal(after.state.catalogAssignments.length,1);assert.equal(prepareAcademicEnrollment({...f,state:after.state}),null);}finally{a?.close();b?.close();rmSync(dir,{recursive:true,force:true});}});

test('existing six-level curriculum binding satisfies the canonical first-enrollment contract',async()=>{
 const {bindExistingCurriculum}=await import('../scripts/j12345/v2-curriculum-binding.mjs');
 const {createLearningLedger}=await import('../scripts/j12345/v2-learning-ledger.mjs');
 const assignment={approved:true,version:'approved-catalog-v1',levels:Array.from({length:6},(_,i)=>({level:i+1,title:'Level '+(i+1),version:'content-v1',activities:['learning','building','quiz'].map(mode=>({id:mode+'-'+(i+1),mode,projectId:'robot-'+(i+1),maxPosition:10}))}))};
 const bank=Array.from({length:5},(_,i)=>({id:'q'+i,prompt:'Question '+i,choices:['a','b','c','d'],correctIndex:0,explanation:'Explanation'}));
 const catalog=bindExistingCurriculum(assignment,{
  getProject:id=>({level:Number(id.split('-')[1])}),
  resolveQuiz:()=>bank,
  resolveCandidates:level=>[{projectId:'robot-'+level,variantId:'robot-'+level+':optimized',title:'Robot',sourceUrl:'private-source',page:1,crop:{x:0,y:0,width:1,height:1}}],
  resolvePrivatePdf:()=>'/api/dev/j5/pdf/pdf-0001'
 });
 assert.ok(catalog);
 const prepared=prepareAcademicEnrollment({state:{},studentId:'student-1',now:1000,initializeAcademic:({studentId})=>({ledger:createLearningLedger(studentId,'ledger-v1'),catalog})});
 assert.ok(prepared);
 assert.equal(prepared.assignment.catalog.levels.length,6);
 assert.deepEqual(prepared.assignment.catalog.levels.map(level=>level.level),[1,2,3,4,5,6]);
 assert.ok(prepared.assignment.catalog.levels.every(level=>level.approved===true&&['learning','building','quiz'].every(mode=>level.activities.some(activity=>activity.mode===mode))));
});
