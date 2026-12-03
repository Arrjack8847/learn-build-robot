import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {fileURLToPath} from 'node:url';
import {assertReviewBuild} from './protected-cloud-review-policy.mjs';
const root=fileURLToPath(new URL('./cloud-review-ui/',import.meta.url));
const outDir=fileURLToPath(new URL('../../dist/cloud-review/',import.meta.url));
export default defineConfig(({command,mode})=>{
 assertReviewBuild({command,mode,env:process.env});
 return {root,publicDir:false,envDir:false,envPrefix:[],resolve:{tsconfigPaths:true},plugins:[tailwindcss(),react()],build:{outDir,emptyOutDir:true,sourcemap:false}};
});
