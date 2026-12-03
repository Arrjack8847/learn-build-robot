// Browser acceptance for the exact signed parent-cookie attributes. Synthetic token only,
// no application business route, no Wix traffic, no credentials or provider calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parentProofCookie,clearParentProofCookie} from './native-business-response.mjs';

test('real Chromium localhost accepts, hides, sends and clears the exact __Host- proof cookie', {timeout:60000},async()=>{
 const name='__Host-bsr-v2-parent-proof',value='c'.repeat(43),origin='http://localhost:8000';
 const profile=await mkdtemp(join(tmpdir(),'bsr-cookie-review-'));
 let browser,finish,fail;
 const result=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
 // Attach a handler immediately so browser launch errors cannot be unhandled.
 result.catch(()=>{});
 const received=[];
 const server=createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  const reply=(body,kind='application/json')=>{res.setHeader('Content-Type',kind);res.end(body);};
  if(req.headers.host!=='localhost:8000'){res.writeHead(403);res.end();return;}
  if(req.url==='/'&&req.method==='GET'){
   reply('<!doctype html><script>(async()=>{try{await fetch("/set",{method:"POST",credentials:"same-origin"});const a=await(await fetch("/check")).json();const hidden=!document.cookie.includes("__Host-bsr-v2-parent-proof");await fetch("/clear",{method:"POST",credentials:"same-origin"});const b=await(await fetch("/check")).json();await fetch("/done",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({set:a.present,httpOnly:hidden,clear:!b.present})});}catch{await fetch("/failed",{method:"POST"});}})()</script>','text/html');return;
  }
  if(req.method==='POST'&&(req.headers.origin!==origin||req.headers['sec-fetch-site']!=='same-origin')){res.writeHead(403);res.end();fail(Error('BROWSER_ORIGIN_MISMATCH'));return;}
  if(req.url==='/set'&&req.method==='POST'){res.setHeader('Set-Cookie',parentProofCookie(value));reply('{}');return;}
  if(req.url==='/clear'&&req.method==='POST'){res.setHeader('Set-Cookie',clearParentProofCookie());reply('{}');return;}
  if(req.url==='/check'&&req.method==='GET'){const present=req.headers.cookie===name+'='+value;received.push(present);reply(JSON.stringify({present}));return;}
  if(req.url==='/done'&&req.method==='POST'){let raw='';req.on('data',b=>{raw+=b;if(raw.length>256)req.destroy();});req.on('end',()=>{reply('{}');try{finish(JSON.parse(raw));}catch(e){fail(e);}});return;}
  if(req.url==='/failed'){reply('{}');fail(Error('BROWSER_COOKIE_FLOW_FAILED'));return;}
  res.writeHead(404);res.end();
 });
 let timer;
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(8000,'localhost',resolve);});
  browser=spawn(process.env.BSR_TEST_CHROME||'google-chrome',['--headless=new','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--no-default-browser-check','--user-data-dir='+profile,origin+'/'],{stdio:'ignore'});
  browser.once('error',fail);browser.once('exit',code=>fail(Error('BROWSER_EXIT_'+code)));
  timer=setTimeout(()=>fail(Error('BROWSER_COOKIE_TIMEOUT')),35000);
  assert.deepEqual(await result,{set:true,httpOnly:true,clear:true});
  assert.deepEqual(received,[true,false]);
 }finally{
  clearTimeout(timer);if(browser&&browser.exitCode===null){browser.kill();await new Promise(resolve=>{browser.once('exit',resolve);setTimeout(resolve,2000).unref();});}
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100});
 }
});
