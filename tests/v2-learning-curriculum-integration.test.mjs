import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {classifyV2CourseLocation,classifyCoursePath} from "../src/lib/j5-course-path.mjs";
import {bindExistingCurriculum,REGISTERED_VARIANT_COUNTS,createRegisteredPdfResolver,createRegisteredWixResolver} from "../scripts/j12345/v2-curriculum-binding.mjs";
import {createV2PrivatePdfHttp} from "../scripts/j5/pdf-http.mjs";
const assignment={approved:true,version:"approved-fixture",levels:Array.from({length:6},(_,i)=>({level:i+1,title:"Level "+(i+1),version:"content-"+(i+1),activities:["learning","building","quiz"].map(mode=>({id:mode+"-"+(i+1),mode,projectId:"robot-"+(i+1),maxPosition:10}))}))};
const bank=Array.from({length:5},(_,i)=>({id:"q"+i,prompt:"Question "+i,choices:["a","b","c","d"],correctIndex:0,explanation:"Explanation",diagram:"large-to-small",learningSlide:2}));
const deps={documentMode:"legacy-private",getProject:id=>({level:Number(id.split("-")[1])}),resolveQuiz:()=>bank,resolveCandidates:l=>[{projectId:"robot-"+l,variantId:"robot-"+l+":optimized",title:"Robot",sourceUrl:"private-source",page:1,crop:{x:0,y:0,width:1,height:1}}],resolvePrivatePdf:()=>"/api/dev/j5/pdf/pdf-0001"};
test("six approved levels bind original quiz and registered variant IDs without public URLs",()=>{const c=bindExistingCurriculum(assignment,deps);assert.equal(c.levels.length,6);assert.equal(c.levels[5].activities[2].questions[0].diagram,"large-to-small");assert.equal(c.levels[5].variants[0].sourceVariantId,"robot-6:optimized");assert.match(c.levels[5].variants[0].id,/^variant-[a-f0-9]{64}$/);assert.equal(c.levels[5].variants[0].reference.url,"/api/dev/j5/pdf/pdf-0001");assert.equal(JSON.stringify(c).includes("private-source"),false);});
test("missing approval, incomplete requirements, incorrect level, unbound source and duplicate variants fail closed",()=>{assert.equal(bindExistingCurriculum({...assignment,approved:false},deps),null);assert.equal(bindExistingCurriculum({...assignment,levels:assignment.levels.slice(1)},deps),null);assert.equal(bindExistingCurriculum(assignment,{...deps,getProject:()=>({level:6})}),null);assert.equal(bindExistingCurriculum(assignment,{...deps,resolvePrivatePdf:()=> "https://example.invalid/public.pdf"}),null);assert.equal(bindExistingCurriculum(assignment,{...deps,resolveCandidates:l=>[...deps.resolveCandidates(l),...deps.resolveCandidates(l)]}),null);});
function pdfFixture(){
 const bytes=new Uint8Array(300000);bytes.set(new TextEncoder().encode("%PDF-"));let active=true,reads=0,actor="student",now=1000,expiry=2000,afterRead=()=>{};
 const h=createV2PrivatePdfHttp({lookupDocument:id=>id==="pdf-0001"?{id,coursePaths:["/projects/robot-1"]}:null,resolveActor:()=>actor,resolveCourseResource:path=>path==="/projects/robot-1"?{level:1}:null,learning:{authorizeCourse:async(a,p,resolve)=>active&&a==="student"&&resolve(p)&&now<expiry?{ok:true,value:{validUntil:expiry}}:{ok:false,code:"FORBIDDEN"}},getStorage:()=>({describe:({documentId})=>({documentId,private:true,verified:true,version:"v1",sha256:"a".repeat(64),size:bytes.length}),readChunk:({start,end,version})=>{reads++;afterRead();return {version,bytes:bytes.slice(start,end+1)};}}),now:()=>now});
 const env={VERCEL_ENV:"preview",J5_PRIVATE_ENABLED:"true"};
 return {run:(headers={},e=env)=>h(new Request("https://fixture.invalid/api/dev/j5/pdf/pdf-0001",{headers}),e),revoke:()=>{active=false;},expire:()=>{now=expiry;},switchActor:()=>{actor="sibling";},after:f=>{afterRead=f;},reads:()=>reads};
}
test("existing protected range transport receives only authorized bytes and no cache",async()=>{const f=pdfFixture();const r=await f.run({range:"bytes=0-4"});assert.equal(r.status,206);assert.equal(await r.text(),"%PDF-");assert.match(r.headers.get("cache-control"),/no-store/);assert.equal(f.reads(),1);});
test("wrong device principal, expired grant and production are denied before bytes",async()=>{const f=pdfFixture();f.switchActor();assert.equal((await f.run()).status,403);const g=pdfFixture();g.expire();assert.equal((await g.run()).status,403);assert.equal((await g.run({}, {VERCEL_ENV:"production",J5_PRIVATE_ENABLED:"true"})).status,404);assert.equal(g.reads(),0);});
test("revocation during storage read discards the chunk",async()=>{const f=pdfFixture();const r=await f.run();f.after(f.revoke);await assert.rejects(r.arrayBuffer());assert.equal(f.reads(),1);});
test("revocation between chunks prevents further private reads",async()=>{const f=pdfFixture();const r=await f.run();const reader=r.body.getReader();assert.equal((await reader.read()).value.byteLength,256*1024);f.revoke();await assert.rejects(reader.read());assert.equal(f.reads(),1);});

test("canonical enrollment refuses incomplete registered pool and preserves all 298 distinct variant references",()=>{
 const counts=[60,60,42,50,45,41];assert.deepEqual(REGISTERED_VARIANT_COUNTS,counts);
 const full={...deps,requireRegisteredInventory:true,resolveCandidates:l=>Array.from({length:counts[l-1]},(_,i)=>({projectId:"robot-"+l,variantId:"robot-"+l+":"+i,title:"Robot "+i,sourceUrl:"private-source",page:1,crop:{x:0,y:0,width:1,height:1}}))};
 const bound=bindExistingCurriculum(assignment,full);assert.deepEqual(bound.levels.map(x=>x.variants.length),counts);
 const ids=bound.levels.flatMap(x=>x.variants.map(v=>v.id));assert.equal(ids.length,298);assert.equal(new Set(ids).size,298);
 assert.equal(bindExistingCurriculum(assignment,{...full,resolveCandidates:l=>l===6?full.resolveCandidates(l).slice(1):full.resolveCandidates(l)}),null);
 assert.equal(bindExistingCurriculum(assignment,{...full,resolveCandidates:l=>l===1?[...full.resolveCandidates(l).slice(1),full.resolveCandidates(l)[1]]:full.resolveCandidates(l)}),null);
});

test("protected V2 viewer accepts only bounded canonical location parameters; legacy classification unchanged",()=>{
 const r=classifyV2CourseLocation("/practical/robot-one?mode=learning&slide=2");
 assert.equal(r.kind,"activity");assert.equal(r.projectId,"robot-one");assert.equal(r.mode,"learning");assert.equal(r.slide,2);
 assert.equal(classifyV2CourseLocation("/practical/robot-one?variant=optimized&mode=building").variant,"optimized");
 assert.equal(classifyV2CourseLocation("/practical/level-6/final-build").level,6);
 for(const path of ["https://other.invalid/practical/robot-one","/practical/robot-one?mode=learning&mode=building","/practical/robot-one?mode=learning&variant=optimized","/practical/robot-one?slide=0","/practical/robot-one?slide=999999999999999999","/practical/robot-one?mode=learning#x","/quiz/robot-one?mode=building","/practical/robot-one?review=1","/practical/%72obot-one","/practical/robot-one?mode=%6cearning","/practical/robot-one?"])assert.equal(classifyV2CourseLocation(path),null,path);
 assert.equal(classifyCoursePath("/practical/robot-one?mode=learning").scope,"invalid");
});
test("all 238 advanced registered references map to one pinned private inventory ID; grouped variant aliases are exact",()=>{
 const read=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
 const inventory=read("scripts/j5/pdf-migration-inventory.json"),resolve=createRegisteredPdfResolver(inventory),wix=createRegisteredWixResolver(inventory),base="src/data/finalBuild/";
 const l2=read(base+"level-2-references.json"),l2f=read(base+"level-2-owner-approved-pdf-fallbacks.json");
 const pools=[
  [...l2.references,...l2f.records].map(x=>({id:x.variantId,p:x.projectId,url:x.sourceUrl??x.reference.url})),
  read(base+"level-3-owner-authorized.json").records.map(x=>({id:x.variantId,p:x.projectId,url:x.source.url})),
  read(base+"level-4-references.json").records.map(x=>({id:x.variantId,p:x.projectId,url:x.source.wixUrl})),
  read(base+"level-5-references.json").items.map(x=>({id:x.variantId,p:x.projectId,url:x.sourceUrl})),
  read(base+"level-6-references.json").entries.map(x=>({id:x.variantId,p:x.projectId,url:x.sourceUrl}))
 ];
 assert.deepEqual(pools.map(x=>x.length),REGISTERED_VARIANT_COUNTS.slice(1));
 for(const pool of pools){assert.equal(new Set(pool.map(x=>x.id)).size,pool.length);for(const x of pool){assert.match(resolve(x.url,x.p,x.id),/^\/api\/dev\/j5\/pdf\/pdf-\d{4}$/,x.id);assert.equal(resolve(x.url,"unassigned-project","unassigned-variant"),null);assert.equal(wix(x.url,x.p,x.id),x.url);assert.equal(wix(x.url,"unassigned-project","unassigned-variant"),null);}}
 const grouped=pools[0].find(x=>x.id==="level-2-see-saw-v2");assert.equal(resolve(grouped.url,grouped.p,grouped.id),"/api/dev/j5/pdf/pdf-0045");
 assert.equal(resolve(grouped.url,grouped.p,grouped.p),null);
 assert.equal(resolve("https://other.invalid/ugd/a.pdf",grouped.p,grouped.id),null);
 const duplicate=inventory.documents.find(d=>d.id==="pdf-0045");assert.equal(createRegisteredPdfResolver({...inventory,documents:[...inventory.documents,{...duplicate,id:"pdf-9999"}]})(grouped.url,grouped.p,grouped.id),null);
 assert.equal(createRegisteredPdfResolver({...inventory,documents:[{...duplicate,kind:"exam"}]})(grouped.url,grouped.p,grouped.id),null);
});


test("canonical academic read adapter forwards original Request and rejects ambiguous inputs without calling authority",async()=>{
 const {createAcademicReadBinding}=await import("../scripts/j12345/v2-learning-bindings.mjs");
 const calls=[],result={ok:true,value:{private:true},version:"snapshot-v1",serverNow:42};
 const spy=name=>(...args)=>{calls.push([name,...args]);return result;};
 const read=createAcademicReadBinding({learning:{history:spy("history"),resume:spy("resume"),quizReview:spy("review")},authorizeCourse:spy("course")});
 const base="https://fixture.invalid/api/v2/";
 for(const [op,q,expected] of [["learning/history","","history"],["learning/resume","?level=1","resume"],["learning/quiz-review","?attemptId=attempt-a","review"],["learning/course-access","?path="+encodeURIComponent("/practical/robot-one?mode=learning"),"course"]]){
  const req=new Request(base+op+q);assert.equal(await read(req,op),result);assert.equal(calls.at(-1)[0],expected);assert.equal(calls.at(-1)[1],req);
 }
 assert.equal(calls[1][2],1);assert.equal(calls[2][2],"attempt-a");assert.equal(calls[3][2],"/practical/robot-one?mode=learning");
 const n=calls.length;
 for(const [op,q] of [["learning/history","?studentId=sibling"],["learning/resume","?level=1&level=2"],["learning/resume","?level=0"],["learning/quiz-review","?attemptId=a&attemptId=b"],["learning/course-access","?path="+encodeURIComponent("//other.invalid/a")],["learning/course-access","?path="+encodeURIComponent("https://other.invalid/a")]])assert.equal((await read(new Request(base+op+q),op)).code,"INVALID_INPUT");
 assert.equal((await read(new Request(base+"learning/history",{method:"POST"}),"learning/history")).code,"INVALID_INPUT");
 assert.equal((await read(new Request(base+"learning/history"),"learning/resume")).code,"INVALID_INPUT");
 assert.equal(calls.length,n);
});

test("Wix document disclosure extends only canonical course-access with exact document and project selectors",async()=>{
 const {createAcademicReadBinding}=await import("../scripts/j12345/v2-learning-bindings.mjs");
 const calls=[],deny=()=>{throw Error("unexpected service")},result={ok:true,version:"v1",serverNow:10,value:{url:"https://fe3fa828-9f74-45e8-97f7-8d00cbb7fba0.usrfiles.com/ugd/robot_a.pdf",validUntil:100,serverNow:10}};
 const read=createAcademicReadBinding({learning:{history:deny,resume:deny,quizReview:deny},authorizeCourse:deny,wixLink:(...args)=>{calls.push(args);return result;}});
 const op="learning/course-access",base="https://fixture.invalid/api/v2/"+op,req=new Request(base+"?documentId=pdf-0001&path=%2Fprojects%2Frobot-one");
 assert.equal(await read(req,op),result);assert.deepEqual(calls[0],[req,"pdf-0001","/projects/robot-one"]);
 for(const q of ["?documentId=pdf-0001&path=%2Fprojects%2Frobot-one&studentId=other","?documentId=pdf-0001&documentId=pdf-0002&path=%2Fprojects%2Frobot-one","?documentId=pdf-0001&path=%2Fpractical%2Frobot-one","?documentId=bad&path=%2Fprojects%2Frobot-one"])assert.equal((await read(new Request(base+q),op)).code,"INVALID_INPUT");
 assert.equal(calls.length,1);
});
