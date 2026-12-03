import {reviewHold} from '../scripts/v2/protected-cloud-review-policy.mjs';
// Deliberately no business authority, database access, credential transfer, or provider request.
export default function handler(req,res){
 const r=reviewHold({method:req.method,headers:req.headers,env:process.env});
 for(const [name,value] of Object.entries(r.headers))res.setHeader(name,value);
 return res.status(r.status).json(r.body);
}
