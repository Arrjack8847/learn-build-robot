// Operator-only metadata check. Never GET, follow redirects or read PDF bodies.
import {request as httpsRequest} from 'node:https';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const wix=/^https:\/\/fe3fa828-9f74-45e8-97f7-8d00cbb7fba0\.usrfiles\.com\/ugd\/[A-Za-z0-9_]+\.pdf$/;
const id=/^pdf-\d{4}$/;
export function probeWixHead(url,{request=httpsRequest,timeoutMs=8000}={}){
 if(typeof url!=='string'||url!==url.trim()||!wix.test(url)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw Error('INVALID_WIX_HEAD_INPUT');
 return new Promise(resolve=>{
  let req,timer,done=false;
  const finish=result=>{if(done)return;done=true;clearTimeout(timer);resolve(result);};
  try{
   req=request(url,{method:'HEAD',headers:{Accept:'application/pdf'},agent:false},res=>{
    const status=res.statusCode??0,type=String(res.headers?.['content-type']??'').split(';')[0].trim().toLowerCase();
    // Never attach a body reader. Terminate even if the remote server misbehaves.
    res.destroy();
    finish({status,classification:status===200&&type==='application/pdf'?'available':status===404||status===410?'missing':'unconfirmed'});
   });
   req.on('error',()=>finish({status:null,classification:'unconfirmed'}));
   timer=setTimeout(()=>{finish({status:null,classification:'unconfirmed'});req.destroy();},timeoutMs);
   req.end();
  }catch{finish({status:null,classification:'unconfirmed'});}
 });
}
export async function checkAcceptedWixReferences(audit,inventory,{probe=probeWixHead,concurrency=4}={}){
 if(audit?.schema!==1||audit.rows?.length!==298||inventory?.schema!==1||!Array.isArray(inventory.documents)||!Number.isInteger(concurrency)||concurrency<1||concurrency>4)throw Error('INVALID_ACCEPTED_AUDIT');
 const docs=new Map(inventory.documents.map(d=>[d.id,d]));
 const ids=[...new Set(audit.rows.map(r=>r[3]))].sort();
 if(ids.length!==295||docs.size!==inventory.documents.length)throw Error('INVALID_ACCEPTED_AUDIT');
 const urls=new Set();for(const key of ids){const d=docs.get(key);if(!id.test(key)||d?.kind!=='course'||typeof d.legacyUrl!=='string'||d.legacyUrl!==d.legacyUrl.trim()||!wix.test(d.legacyUrl)||urls.has(d.legacyUrl))throw Error('INVALID_ACCEPTED_REFERENCE');urls.add(d.legacyUrl);}
 const results=[];let cursor=0;
 await Promise.all(Array.from({length:concurrency},async()=>{while(cursor<ids.length){const i=cursor++,key=ids[i];results[i]={documentId:key,...await probe(docs.get(key).legacyUrl)};}}));
 return {method:'HEAD',checked:results.length,available:results.filter(r=>r.classification==='available').length,missing:results.filter(r=>r.classification==='missing').length,unconfirmed:results.filter(r=>r.classification==='unconfirmed').length,results};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==3||process.argv[2]!=='--head-only')throw Error('EXPLICIT_HEAD_ONLY_REQUIRED');
 const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
 const result=await checkAcceptedWixReferences(read('../../docs/student-first-v2/AGENT-5-WIX-VARIANT-AUDIT-20261130.json'),read('../j5/pdf-migration-inventory.json'));
 console.log(JSON.stringify(result,null,2));if(result.available!==result.checked)process.exitCode=1;
}
