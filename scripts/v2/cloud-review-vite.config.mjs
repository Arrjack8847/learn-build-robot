import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('./cloud-review-ui/',import.meta.url));
const outDir=fileURLToPath(new URL('../../dist/cloud-review-local/',import.meta.url));
export default defineConfig(({command,mode})=>{
 if(command!=='build'||mode!=='v2-cloud-review')throw Error('LOCAL_FRONTEND_REVIEW_ONLY');
 return {root,publicDir:false,envDir:false,envPrefix:[],resolve:{tsconfigPaths:true},
 plugins:[tailwindcss(),react()],build:{outDir,emptyOutDir:true,sourcemap:false}};
});
