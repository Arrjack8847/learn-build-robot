import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {fileURLToPath} from 'node:url';
import {reviewTarget,reviewApiPath,approveLocalApi} from './cloud-review-routing.mjs';
const root=fileURLToPath(new URL('./cloud-review-ui/',import.meta.url));
const repoRoot=fileURLToPath(new URL('../../',import.meta.url));
// This dev server serves React assets and forwards requests unchanged in authority.
// The cloud endpoint must authenticate each request and independently accept its origin.
export default defineConfig(({command,mode})=>{
 if(command!=='serve'||mode!=='v2-cloud-review')throw Error('LOCAL_FRONTEND_REVIEW_ONLY');
 const target=reviewTarget(process.env);
 return {root,publicDir:false,envDir:false,resolve:{tsconfigPaths:true},
  plugins:[{name:'v2-review-loopback-boundary',configureServer(server){
   server.middlewares.use((req,res,next)=>{
    if(req.headers.host!=='localhost:8000'||(req.url?.startsWith('/api/')&&!approveLocalApi(req))){
     res.writeHead(403,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({ok:false,code:'FORBIDDEN'}));return;
    }
    next();
   });
  }},tailwindcss(),react()],
  server:{host:'localhost',port:8000,strictPort:true,cors:false,fs:{allow:[repoRoot]},proxy:{
   '^/api/v2/':{target:target.origin,changeOrigin:true,secure:true,followRedirects:false,rewrite:path=>{const mapped=reviewApiPath(path);if(!mapped)throw Error('INVALID_REVIEW_ROUTE');return mapped;}}
  }}
 };
});
