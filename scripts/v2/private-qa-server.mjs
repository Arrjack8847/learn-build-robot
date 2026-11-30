// Transport for the reviewed private QA mount. Explicit TLS and no default app or providers.
import {createServer} from 'node:https';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
export async function startPrivateQaServer({scope,port,tls,handle}) {
 if(scope!=='isolated-local-test'||!Number.isInteger(port)||port<1024||port>65535||!tls?.key||!tls?.cert||typeof handle!=='function')throw Error('PRIVATE_QA_CONFIGURATION_REQUIRED');
 const host='127.0.0.1:'+port,origin='https://'+host;
 const server=createServer({key:tls.key,cert:tls.cert,minVersion:'TLSv1.2',maxHeaderSize:8192},async(req,res)=>{
  const reject=status=>{if(!res.headersSent)res.writeHead(status,{'Cache-Control':'private, no-store','Connection':'close'});res.end();};
  try {
   if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==host||!['GET','POST'].includes(req.method)||typeof req.url!=='string'||!req.url.startsWith('/')||req.url.startsWith('//'))return reject(403);
   const url=new URL(req.url,origin);if(url.origin!==origin||url.hash)return reject(403);
   const chunks=[];let bytes=0;
   for await(const part of req){bytes+=part.length;if(bytes>16384){reject(413);return;}chunks.push(part);}
   if(req.method==='GET'&&bytes)return reject(400);
   const request=new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
   const reply=await handle(request);if(!(reply instanceof Response))return reject(503);
   const h=Object.fromEntries(reply.headers);delete h['set-cookie'];delete h['transfer-encoding'];delete h['connection'];h['Cache-Control']='private, no-store';h['Connection']='close';
   const cookies=reply.headers.getSetCookie();if(cookies.length)h['Set-Cookie']=cookies;
   res.writeHead(reply.status,h);if(reply.body)await pipeline(Readable.fromWeb(reply.body),res);else res.end();
  }catch{if(!res.headersSent)reject(503);else res.destroy();}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=1000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen({host:'127.0.0.1',port,exclusive:true},()=>{server.off('error',reject);resolve();});});
 return {origin,close:()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))};
}
