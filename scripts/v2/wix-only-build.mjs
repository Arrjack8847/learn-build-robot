// Separate opt-in V2 local build, NOT an existing Terminal queue permission.
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {assertDocumentFreeTree} from './wix-only-build-guard.mjs';
if(process.env.BSR_V2_WIX_EXECUTION!=='1'||process.env.VERCEL_ENV||process.env.VERCEL_TARGET_ENV)throw Error('REVIEWED_LOCAL_WIX_EXECUTION_REQUIRED');
const root=fileURLToPath(new URL('../../',import.meta.url)),outputs=['.output','dist','build','.vercel/output'];
if(outputs.some(p=>existsSync(join(root,p))))throw Error('FRESH_BUILD_OUTPUT_REQUIRED');
assertDocumentFreeTree(join(root,'public'));
const run=spawnSync(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'build','--mode','v2-wix'],{cwd:root,stdio:'inherit',shell:false});
if(run.error||run.status!==0)throw Error('V2_WIX_BUILD_FAILED');
const generated=outputs.filter(p=>existsSync(join(root,p)));if(!generated.length)throw Error('NO_BUILD_OUTPUT');
const files=generated.reduce((n,p)=>n+assertDocumentFreeTree(join(root,p)),0);
if(!files)throw Error('EMPTY_BUILD_OUTPUT');
console.log('V2_WIX_BUILD_DOCUMENT_FREE files='+files);
