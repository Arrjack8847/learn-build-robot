import {requestNativeBootstrap} from '../scripts/v2/wix-native-bootstrap-client.mjs';
export default async function handler(req,res){
 const r=await requestNativeBootstrap({env:process.env,method:req.method,headers:req.headers});
 for(const [name,value] of Object.entries(r.headers))res.setHeader(name,value);
 return res.status(r.status).json(r.body);
}
