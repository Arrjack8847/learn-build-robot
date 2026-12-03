// Transport-only local development relay. Never mounted in a production build.
import {validAdminOverview} from "../../src/lib/admin-overview.mjs";
const PATH="/api/dev/m1-admin/overview",URL="https://designerbestemread.wixstudio.com/my-site-1/_functions/bsrAdminOverview?rc=test-site";
const loopback=x=>["127.0.0.1","::1","::ffff:127.0.0.1"].includes(x);
export function localAdminRequestAllowed(req,host){
 const p=req.socket?.localPort,h=req.headers??{},hosts=["127.0.0.1:"+p,"localhost:"+p];
 return (host===undefined||host==="localhost"||host==="127.0.0.1")&&req.url===PATH&&req.method==="POST"&&loopback(req.socket?.remoteAddress)&&loopback(req.socket?.localAddress)&&Number.isInteger(p)&&hosts.includes(h.host)&&h.origin==="http://"+h.host&&h["sec-fetch-site"]==="same-origin"&&!h.authorization&&!h.cookie&&!h["x-stem-combined-staff"]&&!Object.keys(h).some(k=>k==="forwarded"||k.startsWith("x-forwarded-")||k==="x-real-ip"||k==="cf-connecting-ip");
}
export function localAdminOverviewPlugin(key,request=fetch){
 return {name:"m1-local-admin-overview",apply:"serve",configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   if(req.url?.split("?")[0]!==PATH)return next();
   const send=(status,body)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");res.end(JSON.stringify(body));};
   if(!localAdminRequestAllowed(req,server.config.server.host))return send(403,{ok:false,status:"ADMIN_ACCESS_REQUIRED"});
   if(typeof key!=="string"||!(/^[a-f0-9]{64}$/.test(key))||new Set(Buffer.from(key,"hex")).size<16)return send(503,{ok:false,status:"ADMIN_CONNECTION_REQUIRED"});
   try{
    const r=await request(URL,{method:"POST",headers:{"Content-Type":"application/json","x-stem-combined-staff":key},body:"{}",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
    if(!r.ok)return send(r.status===403?403:503,{ok:false,status:r.status===403?"ADMIN_ACCESS_REQUIRED":"ADMIN_OVERVIEW_UNAVAILABLE"});
    const raw=await r.text();if(raw.length>16384)throw Error("INVALID_RESPONSE");const data=JSON.parse(raw);if(!validAdminOverview(data))throw Error("INVALID_RESPONSE");
    return send(200,data);
   }catch{return send(503,{ok:false,status:"ADMIN_OVERVIEW_UNAVAILABLE"});}
  });
 }};
}
