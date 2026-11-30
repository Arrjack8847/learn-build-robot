// Loads only exact private frontend build outputs; never serves a repository directory.
import {lstatSync,readFileSync,readdirSync,realpathSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
function checked(path,kind){const s=lstatSync(path);if(s.isSymbolicLink()||realpathSync(path)!==resolve(path)||!(kind==='directory'?s.isDirectory():s.isFile()))throw Error('UNSAFE_QA_BUNDLE');return s;}
export function loadPrivateQaBundle({directory,logoFile}){
 const root=resolve(directory);checked(root,'directory');const assets=join(root,'assets');checked(assets,'directory');
 const htmlPath=join(root,'index.html'),htmlStat=checked(htmlPath,'file');if(htmlStat.size>65536)throw Error('QA_HTML_LIMIT');
 const html=readFileSync(htmlPath,'utf8');if(!html.includes('id="qa-root"')||!html.includes('/qa-assets/assets/'))throw Error('QA_ENTRY_REQUIRED');
 const map=new Map(),names=readdirSync(assets);if(names.length<1||names.length>100)throw Error('QA_ASSET_LIMIT');let total=0;
 for(const name of names){const m=/^[A-Za-z0-9_-]+(\.[a-z0-9]+)$/.exec(name);if(!m||!types[m[1]])throw Error('UNSAFE_QA_ASSET');const p=join(assets,name),s=checked(p,'file');total+=s.size;if(s.size>8*1024*1024||total>32*1024*1024||!p.startsWith(assets+sep))throw Error('QA_ASSET_LIMIT');map.set('/qa-assets/assets/'+name,{body:readFileSync(p),type:types[m[1]]});}
 if(logoFile){const p=resolve(logoFile),s=checked(p,'file');if(s.size>256*1024)throw Error('QA_LOGO_LIMIT');map.set('/home/be-stem-ready-logo.svg',{body:readFileSync(p),type:types['.svg']});}
 return {renderStudent:()=>html,renderAdmin:()=>html,readAsset:path=>{const a=map.get(path);return a?new Response(a.body,{headers:{'Content-Type':a.type,'Cache-Control':'private, no-store'}}):null;}};
}
