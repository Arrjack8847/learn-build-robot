import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
const root=fileURLToPath(new URL('./private-qa-ui/',import.meta.url));
const outDir=fileURLToPath(new URL('../../.v2-private-qa-dist/',import.meta.url));
export default defineConfig(({command})=>{
 if(command!=='build'||process.env.BSR_PRIVATE_QA_BUILD!=='1'||process.env.VERCEL_ENV==='production'||process.env.VERCEL_TARGET_ENV==='production'||existsSync(outDir))throw Error('EXPLICIT_FRESH_LOCAL_QA_BUILD_REQUIRED');
 return {root,base:'/qa-assets/',publicDir:false,envDir:false,plugins:[tailwindcss(),react()],build:{outDir,emptyOutDir:false,sourcemap:false,assetsInlineLimit:0}};
});
