// Verify the actual loaded application catalog against the accepted audit, not a second metadata audit.
import {existsSync,readFileSync} from 'node:fs';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
import {resolve,dirname,relative,isAbsolute} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const counts=[60,60,42,50,45,41];
export function assertRuntimeCatalog(levels,audit,inventory){
 const check=(ok,message)=>{if(!ok)throw Error(message);};
 check(Array.isArray(levels)&&levels.length===6&&levels.every((rows,i)=>Array.isArray(rows)&&rows.length===counts[i]),'RUNTIME_LEVEL_COUNTS_MISMATCH');
 check(audit?.schema===1&&audit.rows?.length===298&&inventory?.schema===1,'ACCEPTED_AUDIT_REQUIRED');
 const key=(l,p,v)=>JSON.stringify([l,p,v]);
 const expected=new Map(audit.rows.map(([l,p,v,d,image])=>[key(l,p,v),{d,image}]));
 const docs=new Map(inventory.documents.map(d=>[d.id,d.legacyUrl]));
 check(expected.size===298,'ACCEPTED_AUDIT_IDENTITY_MISMATCH');
 const seen=new Set();let imageCount=0;
 levels.forEach((rows,i)=>rows.forEach(row=>{
  const k=key(i+1,row.projectId,row.variantId),e=expected.get(k);
  check(e&&!seen.has(k),'RUNTIME_VARIANT_MISMATCH: '+k);seen.add(k);
  check(row.registered===true&&typeof row.sourceUrl==='string'&&row.sourceUrl===docs.get(e.d),'RUNTIME_WIX_DOCUMENT_MISMATCH: '+k);
  check(Boolean(row.imageUrl)===e.image,'RUNTIME_IMAGE_MISMATCH: '+k);
  if(row.imageUrl){check(/^https:\/\/static\.wixstatic\.com\/media\/[a-z0-9_]+~mv2\.(webp|png|jpe?g)$/i.test(row.imageUrl),'RUNTIME_IMAGE_ORIGIN_MISMATCH: '+k);imageCount++;}
  const c=row.crop;check(Number.isSafeInteger(row.page)&&row.page>0&&c&&['x','y','width','height'].every(p=>Number.isFinite(c[p])&&c[p]>=0&&c[p]<=1)&&c.width>0&&c.height>0&&c.x+c.width<=1.000001&&c.y+c.height<=1.000001,'RUNTIME_REFERENCE_GEOMETRY_MISMATCH: '+k);
 }));
 check(seen.size===298&&imageCount===231,'RUNTIME_COVERAGE_MISMATCH');
 return {levelCounts:levels.map(x=>x.length),variants:seen.size,hostedImages:imageCount};
}
// Node 22.16+ native TS transformation for source-only QA; no Vite server, no alias stubs.
export function installCatalogSourceHooks(root){
 const base=resolve(root),inside=p=>{const r=relative(base,p);return !isAbsolute(r)&&r!=='..'&&!r.startsWith('../')&&!r.startsWith('..\\');};
 return registerHooks({
  resolve(specifier,context,next){
   const parent=context.parentURL?.startsWith('file:')?fileURLToPath(context.parentURL):null;
   if(parent&&inside(parent)&&(specifier.startsWith('@/')||specifier.startsWith('./')||specifier.startsWith('../'))){
    const p=specifier.startsWith('@/')?resolve(base,'src',specifier.slice(2)):resolve(dirname(parent),specifier);
    if(inside(p)){for(const f of [p,p+'.ts',p+'.mjs',p+'.json',resolve(p,'index.ts')]){if(inside(f)&&/\.(ts|mjs|json)$/.test(f)&&existsSync(f))return next(pathToFileURL(f).href,context);}}
   }
   return next(specifier,context);
  },
  load(url,context,next){
   if(url.startsWith('file:')){const p=fileURLToPath(url);if(inside(p)){
    if(p.endsWith('.ts'))return {format:'module',shortCircuit:true,source:stripTypeScriptTypes(readFileSync(p,'utf8'),{mode:'transform'})};
    if(p.endsWith('.json')&&!context.importAttributes?.type)return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(JSON.parse(readFileSync(p,'utf8')))+';'};
   }}
   return next(url,context);
  }
 });
}
