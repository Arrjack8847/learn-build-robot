import test from "node:test";
import assert from "node:assert/strict";
import {bindExistingCurriculum,REGISTERED_VARIANT_COUNTS} from "../scripts/j12345/v2-curriculum-binding.mjs";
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
