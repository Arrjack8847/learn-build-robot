// Historical Git tree metadata is distinct from bytes materialized in an execution workspace.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
export const reducedWixMode=()=>process.env.BSR_V2_WIX_EXECUTION==='1';
let cached;
function reviewedInventory(){
 if(cached)return cached;
 const path=process.env.BSR_V2_SOURCE_MANIFEST,sha=process.env.BSR_V2_SOURCE_MANIFEST_SHA256,commit=process.env.BSR_V2_SOURCE_COMMIT;
 if(!path||!/^[a-f0-9]{64}$/.test(sha??'')||!/^[a-f0-9]{40}$/.test(commit??''))throw Error('REVIEWED_SOURCE_MANIFEST_REQUIRED');
 const data=readFileSync(path);if(createHash('sha256').update(data).digest('hex')!==sha)throw Error('SOURCE_MANIFEST_HASH_MISMATCH');
 const m=JSON.parse(data);if(m.schema!==1||m.sourceCommit!==commit||!Array.isArray(m.included)||!Array.isArray(m.excluded))throw Error('INVALID_SOURCE_MANIFEST');
 const rows=[...m.included,...m.excluded],paths=rows.map(x=>x.path);
 if(rows.some(x=>typeof x.path!=='string'||!x.path||x.path.startsWith('/')||x.path.split('/').some(p=>!p||p==='.'||p==='..')||!/^[a-f0-9]{40}$/.test(x.sha)||!Number.isSafeInteger(x.bytes)||x.bytes<0)||new Set(paths).size!==rows.length)throw Error('INVALID_SOURCE_INVENTORY');
 if(m.included.some(x=>/\.(pdf|pptx?|docx?)$/i.test(x.path))||m.excluded.some(x=>/\.pdf$/i.test(x.path)&&x.reason!=='document-binary'))throw Error('UNSAFE_DOCUMENT_INVENTORY');
 cached={paths,excluded:new Map(m.excluded.map(x=>[x.path,x]))};
 console.log('WIX_ONLY_INVENTORY: historical tree metadata verified; no original document bytes checked.');
 return cached;
}
export function trackedSourcePaths(prefix=''){
 const paths=reducedWixMode()?reviewedInventory().paths:execFileSync('git',['-c','core.quotePath=false','ls-tree','-r','--name-only','HEAD'],{encoding:'utf8'}).trim().split(/\r?\n/);
 return prefix?paths.filter(x=>x===prefix||x.startsWith(prefix+'/')):[...paths];
}
export function checkHistoricalPdf(root,path){
 if(reducedWixMode()){
  const entry=reviewedInventory().excluded.get(path);
  if(entry?.reason!=='document-binary'||!path.toLowerCase().endsWith('.pdf'))throw Error('MISSING_HISTORICAL_PDF_MAPPING');
  return true;
 }
 return readFileSync(resolve(root,path)).subarray(0,5).toString('ascii')==='%PDF-';
}
