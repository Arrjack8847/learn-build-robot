import {createServer} from 'node:http';
import {readFile,stat,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {spawn} from 'node:child_process';
import {isLocalHost,localCloudApi} from './local-cloud-transport.mjs';
const root=fileURLToPath(new URL('../../dist/cloud-review-local/',import.meta.url));
const configFile=fileURLToPath(new URL('./cloud-review-vite.config.mjs',import.meta.url));
const pages=new Set(['/','/v2/student','/v2/parent','/v2/admin','/parent/payment-return']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.glb':'model/gltf-binary','.stl':'application/octet-stream','.wasm':'application/wasm','.json':'application/json'};
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','Content-Security-Policy':"frame-ancestors 'none'; base-uri 'self'; object-src 'none'"};
const json=(res,r)=>{res.writeHead(r.status,{...headers,'Content-Type':'application/json; charset=utf-8',...(r.setCookie?{'Set-Cookie':r.setCookie}:{})});res.end(JSON.stringify(r.body));};
async function verifyOutput(dir){for(const e of await readdir(dir,{withFileTypes:true})){if(e.isSymbolicLink()||/\.pdf$/i.test(e.name))throw Error('LOCAL_OUTPUT_REJECTED');if(e.isDirectory())await verifyOutput(resolve(dir,e.name));}}
async function buildReview(){
 // The browser build receives only operating-system basics; no bridge/provider
 // credentials, VITE_ variables, npm tokens or hosted deployment metadata.
 const allowed=new Set(['path','systemroot','windir','comspec','pathext','temp','tmp','tmpdir','home','userprofile','appdata','localappdata','lang','lc_all','tz','number_of_processors','os']);
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>allowed.has(k.toLowerCase())));
 const vite=fileURLToPath(new URL('../../node_modules/vite/bin/vite.js',import.meta.url));
 await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[vite,'build','--config',configFile,'--mode','v2-cloud-review'],{env,stdio:'inherit'});
  child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error('LOCAL_BUILD_FAILED')));
 });
}
async function main(){
 await buildReview();
 await verifyOutput(root);await stat(resolve(root,'index.html'));
 const server=createServer({maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
  try{
   if(!isLocalHost(req)){json(res,{status:403,body:{ok:false,code:'FORBIDDEN'}});return;}
   if(req.url?.startsWith('/api/')){json(res,await localCloudApi({req,env:process.env}));return;}
   if(!['GET','HEAD'].includes(req.method)||!req.url||req.url.length>2048){res.writeHead(405,headers);res.end();return;}
   const u=new URL(req.url,'http://localhost:8000');
   const path=pages.has(u.pathname)?'index.html':/^\/assets\/[A-Za-z0-9_.-]+$/.test(u.pathname)?u.pathname.slice(1):null;
   if(!path||!types[extname(path)]){res.writeHead(404,headers);res.end();return;}
   const data=await readFile(resolve(root,path));res.writeHead(200,{...headers,'Content-Type':types[extname(path)],'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);
  }catch{if(!res.headersSent)json(res,{status:503,body:{ok:false,code:'LIVE_AUTHORITY_NOT_ACCEPTED'}});else res.destroy();}
 });
 server.maxConnections=32;server.setTimeout(20000,s=>s.destroy());
 server.on('error',()=>{console.error('LOCAL_REVIEW_START_FAILED');process.exitCode=1;});
 server.listen(8000,'127.0.0.1',()=>console.log('BE STEM READY V2 review: http://localhost:8000'));
}
main().catch(()=>{console.error('LOCAL_REVIEW_START_FAILED');process.exitCode=1;});
