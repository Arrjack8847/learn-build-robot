import {reviewHold} from '../scripts/v2/protected-cloud-review-policy.mjs';
import {checkWixRuntime} from '../scripts/v2/wix-runtime-probe-client.mjs';
export default async function handler(req,res){
 const r=reviewHold({method:req.method,headers:req.headers,env:process.env});
 for(const [name,value] of Object.entries(r.headers))res.setHeader(name,value);
 if(r.status!==503)return res.status(r.status).json(r.body);
 if(req.method!=='GET')return res.status(405).json({ok:false,code:'INVALID_INPUT'});
 return res.status(503).json(await checkWixRuntime({env:process.env}));
}
