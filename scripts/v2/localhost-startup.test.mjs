// Executes the real local startup with synthetic invalid credentials; never contacts Wix.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {request} from 'node:http';
import {readdir,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
const script=fileURLToPath(new URL('./start-local-cloud-review.mjs',import.meta.url));
const sentinel='BSR_SYNTHETIC_BUILD_SECRET_NOT_FOR_BROWSER_7821';
const host='localhost:8000';
function get(path,headers={}){
 return new Promise((resolve,reject)=>{
  const r=request({hostname:'127.0.0.1',port:8000,path,headers:{Host:host,...headers},timeout:5000},res=>{
   let raw='';res.setEncoding('utf8');res.on('data',x=>raw+=x);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,raw}));
  });r.on('timeout',()=>r.destroy(Error('REQUEST_TIMEOUT')));r.on('error',reject);r.end();
 });
}
async function inspect(dir){
 for(const e of await readdir(dir,{withFileTypes:true})){
  assert.equal(e.isSymbolicLink(),false);assert.doesNotMatch(e.name,/\.pdf$/i);
  const p=join(dir,e.name);if(e.isDirectory())await inspect(p);
  else if(/\.(?:js|css|html|json|map)$/i.test(e.name))assert.equal((await readFile(p,'utf8')).includes(sentinel),false);
 }
}
test('real startup serves compiled review only and keeps the build secret-free', {timeout:240000},async()=>{
 const env={...process.env,V2_REVIEW_BRIDGE_KEY:sentinel,V2_WIX_RELEASE_REVISION:'a'.repeat(40),VITE_TEST_SECRET:sentinel,RESEND_API_KEY:sentinel,HITPAY_SANDBOX_API_KEY:sentinel};
 const child=spawn(process.execPath,[script],{cwd:root,env,stdio:['ignore','pipe','pipe']});
 let log='',timer;
 const ready=new Promise((resolve,reject)=>{
  const receive=b=>{log=(log+b.toString()).slice(-65536);if(log.includes('BE STEM READY V2 review: http://localhost:8000'))resolve();};
  child.stdout.on('data',receive);child.stderr.on('data',receive);child.once('error',reject);child.once('exit',code=>reject(Error('STARTUP_EXIT_'+code)));
  timer=setTimeout(()=>reject(Error('STARTUP_TIMEOUT')),210000);
 });
 try{
  await ready;
  for(const p of ['/','/v2/student','/v2/parent','/v2/admin','/parent/payment-return?status=paid']){
   const r=await get(p);assert.equal(r.status,200);assert.match(r.headers['content-type'],/text\/html/);assert.match(r.raw,/review-root/);assert.match(r.headers['cache-control'],/no-store/);assert.equal(r.raw.includes(sentinel),false);
  }
  assert.equal((await get('/',{Host:'evil.example'})).status,403);
  for(const p of ['/.env','/package.json','/scripts/v2/start-local-cloud-review.mjs','/unknown'])assert.equal((await get(p)).status,404);
  assert.equal((await get('/api/v2/runtime/status',{'Sec-Fetch-Site':'cross-site'})).status,403);
  const held=await get('/api/v2/runtime/status',{'Sec-Fetch-Site':'same-origin'});
  assert.equal(held.status,503);assert.deepEqual(JSON.parse(held.raw),{ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED'});
  await inspect(join(root,'dist','cloud-review-local'));assert.equal(log.includes(sentinel),false);
 }finally{
  clearTimeout(timer);if(child.exitCode===null){child.kill();await new Promise(resolve=>{child.once('exit',resolve);setTimeout(resolve,2000).unref();});}
 }
});
