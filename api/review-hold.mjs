import {checkBusinessRoute,routeFromRequest} from '../scripts/v2/wix-business-route-client.mjs';
export default async function handler(req,res){
 const r=await checkBusinessRoute({env:process.env,method:req.method,headers:req.headers,operation:routeFromRequest(req)});
 for(const [name,value] of Object.entries(r.headers))res.setHeader(name,value);
 return res.status(r.status).json(r.body);
}
